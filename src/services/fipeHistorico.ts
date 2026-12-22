import { desc, eq } from "drizzle-orm";
import * as Crypto from "expo-crypto";
import { db, expoDb } from "../db/client";
import { historicoFipe, HistoricoFipe, Veiculo, veiculos } from "../db/schema";
import {
    FipeHttpError,
    FipePrecoHistoricoItem,
    FonteHistoricoFipe,
    getHistoricoParallelumV2,
    getPrecoFipePorTabela,
    getTabelasReferenciaPorFonte,
    getValorFipe,
    getValorFipeOficialPorTabela,
    getValorParallelumV2PorTabela,
    parseFipeValor,
    TipoVeiculoApp,
} from "./fipe";

const MAX_MESES_HISTORICO = 24; // Até 24 meses (2 anos) na sincronização inicial
const CONCORRENCIA_BATCH = 2; // Evita bloqueio (HTTP 429) nos servidores FIPE
const DELAY_ENTRE_LOTES_MS = 180;

const MAPA_MESES: Record<string, { num: string; nome: string }> = {
  janeiro: { num: "01", nome: "Janeiro" },
  fevereiro: { num: "02", nome: "Fevereiro" },
  marco: { num: "03", nome: "Março" },
  abril: { num: "04", nome: "Abril" },
  maio: { num: "05", nome: "Maio" },
  junho: { num: "06", nome: "Junho" },
  julho: { num: "07", nome: "Julho" },
  agosto: { num: "08", nome: "Agosto" },
  setembro: { num: "09", nome: "Setembro" },
  outubro: { num: "10", nome: "Outubro" },
  novembro: { num: "11", nome: "Novembro" },
  dezembro: { num: "12", nome: "Dezembro" },
};

const MAPA_COMBUSTIVEL_CODIGO: Record<string, string[]> = {
  "1": ["gasolina", "flex"],
  "2": ["alcool", "etanol"],
  "3": ["diesel"],
  "5": ["flex", "gasolina"],
  "6": ["hibrido", "eletrico"],
};

export interface VeiculoParaHistoricoFipe {
  id: string;
  codigoFipe: string;
  tipo?: TipoVeiculoApp | null;
  fipeMarcaCodigo?: string | null;
  fipeModeloCodigo?: string | null;
  fipeAnoCodigo?: string | null;
  ano?: string | null;
}

export interface ResultadoSyncHistoricoFipe {
  salvos: number;
  fonteUsada: string | null;
  erro: string | null;
}

export function normalizarMesReferencia(bruto?: string | null): {
  mesChave: string;
  mesFormatado: string;
} {
  if (bruto) {
    const limpo = bruto
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const match = limpo.match(/([a-z]+)\s*(?:de\s*|\/\s*)?(\d{4})/);
    if (match) {
      const info = MAPA_MESES[match[1]];
      if (info) {
        return {
          mesChave: `${match[2]}-${info.num}`,
          mesFormatado: `${info.nome}/${match[2]}`,
        };
      }
    }
  }

  const hoje = new Date();
  const ano = hoje.getFullYear();
  const mesNum = String(hoje.getMonth() + 1).padStart(2, "0");
  const entry = Object.values(MAPA_MESES).find((m) => m.num === mesNum);
  return {
    mesChave: `${ano}-${mesNum}`,
    mesFormatado: `${entry?.nome ?? mesNum}/${ano}`,
  };
}

export function registrarSnapshotFipe(params: {
  veiculoId: string;
  codigoFipe: string;
  valor: number;
  mesReferenciaBruto?: string | null;
  origem: "API" | "MANUAL";
}) {
  const { mesChave, mesFormatado } = normalizarMesReferencia(
    params.mesReferenciaBruto
  );
  const agora = Date.now();
  const id = Crypto.randomUUID();

  expoDb.runSync(
    `INSERT INTO historico_fipe
      (id, veiculo_id, codigo_fipe, mes_referencia, mes_chave, valor, origem, consultado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(veiculo_id, mes_chave) DO UPDATE SET
       codigo_fipe = excluded.codigo_fipe,
       mes_referencia = excluded.mes_referencia,
       valor = excluded.valor,
       origem = excluded.origem,
       consultado_em = excluded.consultado_em`,
    [
      id,
      params.veiculoId,
      params.codigoFipe || "FIPE",
      mesFormatado,
      mesChave,
      params.valor,
      params.origem,
      agora,
    ]
  );

  return { mesChave, mesFormatado, consultadoEm: agora };
}

function extrairAnoECombustivel(
  fipeAnoCodigo?: string | null,
  anoTexto?: string | null
): { anoModelo: number | null; codigoCombustivel: string | null } {
  if (fipeAnoCodigo) {
    const partes = fipeAnoCodigo.trim().split("-");
    const anoNum = parseInt(partes[0], 10);
    if (Number.isFinite(anoNum) && anoNum > 0) {
      return {
        anoModelo: anoNum,
        codigoCombustivel: partes[1] ?? null,
      };
    }
  }

  if (anoTexto) {
    const limpo = anoTexto.toLowerCase();
    if (limpo.includes("zero")) {
      return { anoModelo: 32000, codigoCombustivel: null };
    }
    const matchAno = limpo.match(/\b(19\d{2}|20\d{2})\b/);
    if (matchAno) {
      return {
        anoModelo: parseInt(matchAno[1], 10),
        codigoCombustivel: null,
      };
    }
  }

  return { anoModelo: null, codigoCombustivel: null };
}

function selecionarItemCompativel(
  itens: FipePrecoHistoricoItem[],
  fipeAnoCodigo?: string | null,
  anoTexto?: string | null
): FipePrecoHistoricoItem | null {
  if (!itens || itens.length === 0) return null;

  const { anoModelo, codigoCombustivel } = extrairAnoECombustivel(
    fipeAnoCodigo,
    anoTexto
  );

  const candidatosAno = anoModelo
    ? itens.filter((i) => Number(i.anoModelo) === anoModelo)
    : itens;

  if (candidatosAno.length === 0) return null;
  if (candidatosAno.length === 1) return candidatosAno[0];

  const termosComb: string[] = [];
  if (codigoCombustivel && MAPA_COMBUSTIVEL_CODIGO[codigoCombustivel]) {
    termosComb.push(...MAPA_COMBUSTIVEL_CODIGO[codigoCombustivel]);
  }
  if (anoTexto) {
    const norm = anoTexto
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    for (const palavra of [
      "gasolina",
      "alcool",
      "etanol",
      "diesel",
      "flex",
      "hibrido",
      "eletrico",
    ]) {
      if (norm.includes(palavra)) termosComb.push(palavra);
    }
  }

  if (termosComb.length > 0) {
    const matchComb = candidatosAno.find((item) => {
      const combItem = (item.combustivel || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return termosComb.some((t) => combItem.includes(t));
    });
    if (matchComb) return matchComb;
  }

  return candidatosAno[0];
}

function esperar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function rotuloFonte(fonte: FonteHistoricoFipe): string {
  if (fonte === "FIPE_OFICIAL") return "FIPE Oficial";
  if (fonte === "PARALLELUM_V2") return "Parallelum v2";
  return "BrasilAPI";
}

function mensagemErro(err: unknown): string {
  if (err instanceof FipeHttpError) {
    return err.status > 0 ? `HTTP ${err.status}` : err.message;
  }
  if (err instanceof Error) return err.message;
  return "Falha de rede";
}

async function consultarValorNaFonte(params: {
  fonte: FonteHistoricoFipe;
  tabelaCodigo: number;
  tabelaMes: string;
  veiculo: VeiculoParaHistoricoFipe;
  anoModelo: number | null;
  codigoCombustivel: string | null;
}): Promise<{ valor: number; codigoFipe: string; mesReferencia: string } | null> {
  const { fonte, tabelaCodigo, tabelaMes, veiculo, anoModelo, codigoCombustivel } =
    params;
  const tipo: TipoVeiculoApp = veiculo.tipo ?? "CARRO";
  const codFipe = veiculo.codigoFipe.trim();

  if (fonte === "FIPE_OFICIAL") {
    if (!anoModelo || !codigoCombustivel) {
      throw new Error("Ano/combustível FIPE ausente para consulta oficial");
    }
    const item = await getValorFipeOficialPorTabela({
      tabelaReferencia: tabelaCodigo,
      tipo,
      anoModelo,
      codigoTipoCombustivel: Number(codigoCombustivel),
      marcaCodigo: veiculo.fipeMarcaCodigo,
      modeloCodigo: veiculo.fipeModeloCodigo,
      codigoFipe: codFipe,
    });
    if (!item) return null;
    const valor = parseFipeValor(item.valor);
    if (!valor || valor <= 0) return null;
    return {
      valor,
      codigoFipe: item.codigoFipe || codFipe,
      mesReferencia: item.mesReferencia || tabelaMes,
    };
  }

  if (fonte === "PARALLELUM_V2") {
    if (!veiculo.fipeAnoCodigo) {
      throw new Error("Código de ano FIPE ausente para Parallelum v2");
    }
    const item = await getValorParallelumV2PorTabela({
      tabelaReferencia: tabelaCodigo,
      tipo,
      anoCodigo: veiculo.fipeAnoCodigo,
      marcaCodigo: veiculo.fipeMarcaCodigo,
      modeloCodigo: veiculo.fipeModeloCodigo,
      codigoFipe: codFipe,
    });
    if (!item) return null;
    const valor = parseFipeValor(item.valor);
    if (!valor || valor <= 0) return null;
    return {
      valor,
      codigoFipe: item.codigoFipe || codFipe,
      mesReferencia: item.mesReferencia || tabelaMes,
    };
  }

  // BRASILAPI
  const itens = await getPrecoFipePorTabela(codFipe, tabelaCodigo);
  const match = selecionarItemCompativel(itens, veiculo.fipeAnoCodigo, veiculo.ano);
  if (!match) return null;
  const valor = parseFipeValor(match.valor);
  if (!valor || valor <= 0) return null;
  return {
    valor,
    codigoFipe: match.codigoFipe || codFipe,
    mesReferencia: match.mesReferencia || tabelaMes,
  };
}

/**
 * Puxa automaticamente o histórico mensal da Tabela FIPE com fallback:
 * Parallelum v2 (/history rápido) -> FIPE Oficial -> Parallelum v2 (por tabela) -> BrasilAPI.
 */
export async function sincronizarHistoricoCompletoFipe(
  veiculo: VeiculoParaHistoricoFipe,
  opcoes?: {
    forcar?: boolean;
    maxMeses?: number;
    onProgress?: (feito: number, total: number) => void;
  }
): Promise<ResultadoSyncHistoricoFipe> {
  const codFipe = veiculo.codigoFipe?.trim();
  const temCodigoFipe =
    Boolean(codFipe) && codFipe !== "MANUAL" && codFipe !== "FIPE";
  const temCodigoTradicional =
    Boolean(veiculo.fipeMarcaCodigo) &&
    Boolean(veiculo.fipeModeloCodigo) &&
    Boolean(veiculo.fipeAnoCodigo);

  if (!temCodigoFipe && !temCodigoTradicional) {
    return {
      salvos: 0,
      fonteUsada: null,
      erro: "Veículo sem códigos FIPE suficientes para buscar histórico.",
    };
  }

  const { anoModelo, codigoCombustivel } = extrairAnoECombustivel(
    veiculo.fipeAnoCodigo,
    veiculo.ano
  );
  const maxMeses = opcoes?.maxMeses ?? MAX_MESES_HISTORICO;

  const rowsExistentes = expoDb.getAllSync<{ mes_chave: string }>(
    "SELECT mes_chave FROM historico_fipe WHERE veiculo_id = ?",
    [veiculo.id]
  );
  const mesesSalvos = new Set(rowsExistentes.map((r) => r.mes_chave));

  let salvos = 0;
  let fonteUsada: string | null = null;
  const errosPorFonte: string[] = [];

  // Passo rápido: tenta pegar o histórico direto da Parallelum v2 em 1 requisição
  if (temCodigoFipe && veiculo.fipeAnoCodigo && veiculo.tipo) {
    try {
      const historicoRapido = await getHistoricoParallelumV2({
        tipo: veiculo.tipo,
        codigoFipe: codFipe,
        anoCodigo: veiculo.fipeAnoCodigo,
      });

      for (const item of historicoRapido) {
        const valor = parseFipeValor(item.valor);
        if (!valor || valor <= 0) continue;
        const { mesChave } = normalizarMesReferencia(item.mesReferencia);
        if (!opcoes?.forcar && mesesSalvos.has(mesChave)) continue;

        registrarSnapshotFipe({
          veiculoId: veiculo.id,
          codigoFipe: item.codigoFipe || codFipe,
          valor,
          mesReferenciaBruto: item.mesReferencia,
          origem: "API",
        });
        mesesSalvos.add(mesChave);
        salvos += 1;
        fonteUsada = "Parallelum v2";
      }
    } catch {
      // Silencioso: segue para a busca por tabelas de referência
    }
  }

  const fontes: FonteHistoricoFipe[] = [
    "FIPE_OFICIAL",
    "PARALLELUM_V2",
    "BRASILAPI",
  ];

  for (const fonte of fontes) {
    let tabelas;
    try {
      tabelas = await getTabelasReferenciaPorFonte(fonte);
    } catch (err) {
      errosPorFonte.push(`${rotuloFonte(fonte)}: ${mensagemErro(err)}`);
      continue;
    }

    const tabelasElegiveis = tabelas
      .filter((t) => {
        const { mesChave } = normalizarMesReferencia(t.mes);
        if (!opcoes?.forcar && mesesSalvos.has(mesChave)) {
          return false;
        }
        if (anoModelo && anoModelo < 32000) {
          const anoTabela = parseInt(mesChave.slice(0, 4), 10);
          if (Number.isFinite(anoTabela) && anoTabela < anoModelo - 1) {
            return false;
          }
        }
        return true;
      })
      .slice(0, maxMeses);

    if (tabelasElegiveis.length === 0) {
      return { salvos, fonteUsada: fonteUsada ?? rotuloFonte(fonte), erro: null };
    }

    // Sonda o primeiro mês para confirmar que este provedor aceita a consulta de preço
    const primeira = tabelasElegiveis[0];
    let encontrouAlgum = false;
    let vaziosConsecutivos = 0;

    try {
      const probe = await consultarValorNaFonte({
        fonte,
        tabelaCodigo: primeira.codigo,
        tabelaMes: primeira.mes,
        veiculo,
        anoModelo,
        codigoCombustivel,
      });

      opcoes?.onProgress?.(1, tabelasElegiveis.length);

      if (probe) {
        const { mesChave } = registrarSnapshotFipe({
          veiculoId: veiculo.id,
          codigoFipe: probe.codigoFipe,
          valor: probe.valor,
          mesReferenciaBruto: probe.mesReferencia,
          origem: "API",
        });
        mesesSalvos.add(mesChave);
        salvos += 1;
        encontrouAlgum = true;
      } else {
        vaziosConsecutivos = 1;
      }
    } catch (err) {
      errosPorFonte.push(`${rotuloFonte(fonte)}: ${mensagemErro(err)}`);
      continue;
    }

    // Provedor confirmado — busca o restante dos meses em pequenos lotes
    fonteUsada = rotuloFonte(fonte);
    let errosConsecutivos = 0;
    let ultimoErroLote: string | null = null;

    for (let i = 1; i < tabelasElegiveis.length; i += CONCORRENCIA_BATCH) {
      const lote = tabelasElegiveis.slice(i, i + CONCORRENCIA_BATCH);

      const resultados = await Promise.all(
        lote.map(async (tab) => {
          try {
            const dado = await consultarValorNaFonte({
              fonte,
              tabelaCodigo: tab.codigo,
              tabelaMes: tab.mes,
              veiculo,
              anoModelo,
              codigoCombustivel,
            });
            return { ok: true as const, dado };
          } catch (err) {
            return { ok: false as const, erro: mensagemErro(err) };
          }
        })
      );

      for (const r of resultados) {
        if (!r.ok) {
          errosConsecutivos += 1;
          ultimoErroLote = r.erro;
          continue;
        }
        errosConsecutivos = 0;

        if (!r.dado) {
          vaziosConsecutivos += 1;
          continue;
        }

        vaziosConsecutivos = 0;
        encontrouAlgum = true;
        const { mesChave } = registrarSnapshotFipe({
          veiculoId: veiculo.id,
          codigoFipe: r.dado.codigoFipe,
          valor: r.dado.valor,
          mesReferenciaBruto: r.dado.mesReferencia,
          origem: "API",
        });
        mesesSalvos.add(mesChave);
        salvos += 1;
      }

      opcoes?.onProgress?.(
        Math.min(i + lote.length, tabelasElegiveis.length),
        tabelasElegiveis.length
      );

      // Se encontrou meses antes e agora vieram 3 seguidos vazios, o modelo não existia ainda
      if ((encontrouAlgum && vaziosConsecutivos >= 3) || vaziosConsecutivos >= 5) {
        break;
      }

      if (errosConsecutivos >= 4) {
        break;
      }

      if (i + CONCORRENCIA_BATCH < tabelasElegiveis.length) {
        await esperar(DELAY_ENTRE_LOTES_MS);
      }
    }

    return {
      salvos,
      fonteUsada,
      erro: errosConsecutivos >= 4 ? ultimoErroLote : null,
    };
  }

  return {
    salvos,
    fonteUsada,
    erro:
      errosPorFonte.length > 0
        ? `Fontes indisponíveis (${errosPorFonte.join(" | ")})`
        : "Não foi possível consultar o histórico da FIPE agora.",
  };
}

export async function atualizarCotacaoFipeVeiculo(
  veiculo: Veiculo,
  opcoes?: { onProgress?: (feito: number, total: number) => void }
) {
  if (
    !veiculo.fipeMarcaCodigo ||
    !veiculo.fipeModeloCodigo ||
    !veiculo.fipeAnoCodigo
  ) {
    throw new Error(
      "Este veículo não possui os códigos FIPE salvos. Edite ou recadastre pela Tabela FIPE."
    );
  }

  const dados = await getValorFipe(
    veiculo.tipo as TipoVeiculoApp,
    veiculo.fipeMarcaCodigo,
    veiculo.fipeModeloCodigo,
    veiculo.fipeAnoCodigo
  );

  const novoValor = parseFipeValor(dados.Valor);
  if (!novoValor || novoValor <= 0) {
    throw new Error("A Tabela FIPE retornou um valor inválido.");
  }

  const codFipeFinal = dados.CodigoFipe || veiculo.codigoFipe;
  const { mesFormatado, consultadoEm } = registrarSnapshotFipe({
    veiculoId: veiculo.id,
    codigoFipe: codFipeFinal,
    valor: novoValor,
    mesReferenciaBruto: dados.MesReferencia,
    origem: "API",
  });

  await db
    .update(veiculos)
    .set({
      codigoFipe: codFipeFinal,
      valorFipeAtual: novoValor,
      fipeMesReferencia: mesFormatado,
      fipeAtualizadoEm: consultadoEm,
      atualizadoEm: consultadoEm,
    })
    .where(eq(veiculos.id, veiculo.id));

  // Sincroniza o histórico mensal faltante usando a cadeia de fallback
  let mesesSalvosHistorico = 0;
  let fonteHistorico: string | null = null;
  let avisoHistorico: string | null = null;

  try {
    const syncRes = await sincronizarHistoricoCompletoFipe(
      {
        id: veiculo.id,
        codigoFipe: codFipeFinal,
        tipo: veiculo.tipo as TipoVeiculoApp,
        fipeMarcaCodigo: veiculo.fipeMarcaCodigo,
        fipeModeloCodigo: veiculo.fipeModeloCodigo,
        fipeAnoCodigo: veiculo.fipeAnoCodigo,
        ano: veiculo.ano,
      },
      { onProgress: opcoes?.onProgress }
    );
    mesesSalvosHistorico = syncRes.salvos;
    fonteHistorico = syncRes.fonteUsada;
    avisoHistorico = syncRes.erro;
    if (syncRes.erro) {
      console.warn("Histórico parcial da FIPE:", syncRes.erro);
    }
  } catch (err) {
    avisoHistorico = mensagemErro(err);
    console.warn("Histórico parcial da FIPE (cotação atual salva):", err);
  }

  return {
    novoValor,
    mesReferencia: mesFormatado,
    codigoFipe: codFipeFinal,
    mesesSalvosHistorico,
    fonteHistorico,
    avisoHistorico,
  };
}

export interface ResumoHistoricoFipe {
  registros: HistoricoFipe[];
  variacaoReais: number;
  variacaoPercentual: number;
  variacaoTotalReais: number;
  variacaoTotalPercentual: number;
  mesInicial: string | null;
  temComparativo: boolean;
}

export async function obterHistoricoFipe(
  veiculoId: string
): Promise<ResumoHistoricoFipe> {
  const registros = await db
    .select()
    .from(historicoFipe)
    .where(eq(historicoFipe.veiculoId, veiculoId))
    .orderBy(desc(historicoFipe.mesChave));

  if (registros.length < 2) {
    return {
      registros,
      variacaoReais: 0,
      variacaoPercentual: 0,
      variacaoTotalReais: 0,
      variacaoTotalPercentual: 0,
      mesInicial: registros[0]?.mesReferencia ?? null,
      temComparativo: false,
    };
  }

  const maisRecente = registros[0];
  const anterior = registros[1];
  const maisAntigo = registros[registros.length - 1];

  const variacaoReais = maisRecente.valor - anterior.valor;
  const variacaoPercentual =
    anterior.valor > 0 ? (variacaoReais / anterior.valor) * 100 : 0;

  const variacaoTotalReais = maisRecente.valor - maisAntigo.valor;
  const variacaoTotalPercentual =
    maisAntigo.valor > 0 ? (variacaoTotalReais / maisAntigo.valor) * 100 : 0;

  return {
    registros,
    variacaoReais,
    variacaoPercentual,
    variacaoTotalReais,
    variacaoTotalPercentual,
    mesInicial: maisAntigo.mesReferencia,
    temComparativo: true,
  };
}
