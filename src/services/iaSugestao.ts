import { ItemTemplate, obterPerfisDisponiveis } from "../core/templatesPerfis";
import { expoDb } from "../db/client";
import { Veiculo } from "../db/schema";

// Tabela local simples para configurações do app (ex.: chave da API Gemini)
expoDb.execSync(`
  CREATE TABLE IF NOT EXISTS app_config (
    chave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
  );
`);

export function obterChaveGemini(): string {
  try {
    const row = expoDb.getFirstSync<{ valor: string }>(
      "SELECT valor FROM app_config WHERE chave = 'GEMINI_API_KEY'"
    );
    return row?.valor ?? "";
  } catch {
    return "";
  }
}

export function salvarChaveGemini(chave: string): void {
  const limpa = chave.trim();
  if (!limpa) {
    expoDb.runSync("DELETE FROM app_config WHERE chave = 'GEMINI_API_KEY'");
    return;
  }
  expoDb.runSync(
    "INSERT OR REPLACE INTO app_config (chave, valor) VALUES ('GEMINI_API_KEY', ?)",
    [limpa]
  );
}

export interface ResultadoSugestaoIA {
  itens: ItemTemplate[];
  fonte: "GEMINI_API" | "ESTIMATIVA_LOCAL";
  aviso?: string;
}

function gerarEstimativaLocalCalibrada(veiculo: Veiculo): ItemTemplate[] {
  const perfis = obterPerfisDisponiveis(veiculo.valorFipeAtual);
  let baseId = "POPULAR";

  if (veiculo.tipo === "MOTO") {
    baseId = veiculo.valorFipeAtual >= 25000 ? "MOTO_ALTA" : "MOTO_BAIXA";
  } else if (veiculo.perfilCusto === "ALTO_CUSTO" || veiculo.valorFipeAtual >= 130000) {
    baseId = "ALTO_CUSTO";
  } else if (veiculo.perfilCusto === "MEDIO" || veiculo.valorFipeAtual >= 65000) {
    baseId = "MEDIO";
  } else if (veiculo.perfilCusto === "UTILITARIO" || veiculo.tipo === "CAMINHAO") {
    baseId = "UTILITARIO";
  }

  const perfil = perfis.find((p) => p.id === baseId) ?? perfis[0];
  return perfil.itens.map((item) => ({
    ...item,
    nome: `${item.nome}`,
  }));
}

export async function gerarSugestoesCustosIA(
  veiculo: Veiculo
): Promise<ResultadoSugestaoIA> {
  const apiKey = obterChaveGemini();

  if (!apiKey) {
    return {
      itens: gerarEstimativaLocalCalibrada(veiculo),
      fonte: "ESTIMATIVA_LOCAL",
      aviso:
        "Usando estimativa offline calibrada pelo valor FIPE e categoria. Adicione sua chave Gemini acima para consulta personalizada por modelo exato.",
    };
  }

  const prompt = `Você é um especialista automotivo brasileiro. Gere uma lista realista de 10 a 12 custos essenciais (combustível, peças de desgaste preventivo, documentação e seguro) para o seguinte veículo no Brasil:
- Tipo: ${veiculo.tipo}
- Marca: ${veiculo.marca}
- Modelo: ${veiculo.modelo}
- Ano/Combustível: ${veiculo.ano}
- Valor FIPE: R$ ${veiculo.valorFipeAtual}

Retorne APENAS um JSON válido (array de objetos) seguindo exatamente esta estrutura:
[
  {
    "nome": "string",
    "categoria": "MANUTENCAO" | "COMBUSTIVEL" | "DOCUMENTACAO" | "CUSTOS_FIXOS" | "OUTROS",
    "valorAtual": number,
    "durabilidadeKm": number | null,
    "periodicidadeTipo": "DIARIO" | "SEMANAL" | "MENSAL" | "TRIMESTRAL" | "SEMESTRAL" | "ANUAL" | "PERSONALIZADO_DIAS" | null,
    "durabilidadeDias": number | null
  }
]
Regras:
1. Para combustível, use valorAtual de 1 tanque cheio e durabilidadeKm equivalente à autonomia média de 1 tanque do modelo.
2. Peças como óleo/filtros podem ter durabilidadeKm E durabilidadeDias (365) simultaneamente.
3. IPVA, licenciamento e seguro devem ter durabilidadeKm null e periodicidadeTipo "ANUAL" com durabilidadeDias 365.`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.3,
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const texto = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
    const parsed = JSON.parse(texto) as ItemTemplate[];

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error("Resposta vazia da IA");
    }

    const itensValidados: ItemTemplate[] = parsed
      .filter((i) => i && typeof i.nome === "string" && Number(i.valorAtual) > 0)
      .map((i) => ({
        nome: i.nome.trim(),
        categoria: i.categoria || "MANUTENCAO",
        valorAtual: Number(i.valorAtual),
        durabilidadeKm:
          i.durabilidadeKm && Number(i.durabilidadeKm) > 0
            ? Math.round(Number(i.durabilidadeKm))
            : null,
        periodicidadeTipo: i.periodicidadeTipo ?? null,
        durabilidadeDias:
          i.durabilidadeDias && Number(i.durabilidadeDias) > 0
            ? Math.round(Number(i.durabilidadeDias))
            : null,
      }));

    return {
      itens: itensValidados,
      fonte: "GEMINI_API",
    };
  } catch (err) {
    console.warn("Falha na consulta Gemini, usando fallback local:", err);
    return {
      itens: gerarEstimativaLocalCalibrada(veiculo),
      fonte: "ESTIMATIVA_LOCAL",
      aviso:
        "Não foi possível conectar à API Gemini agora (sem internet ou chave inválida). Carregamos a estimativa local calibrada.",
    };
  }
}