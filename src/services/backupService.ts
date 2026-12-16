import * as Crypto from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { expoDb } from "../db/client";

const VERSAO_BACKUP = "2.0.0";
const ASSINATURA_APP = "WISEKM_MOBILE_BACKUP";
const PASTA_FOTOS = `${FileSystem.documentDirectory}wisekm_fotos/`;

const TABELAS_GERENCIADAS = [
  "veiculos",
  "itens_custo",
  "manutencoes",
  "movimentacoes_cofrinho",
  "diario_km",
  "registros_rodagem",
  "registros_trabalho",
] as const;

export interface FotoEmpacotada {
  extensao: string;
  base64: string;
}

export interface PacoteBackupWiseKM {
  assinatura: string;
  versao: string;
  geradoEm: number;
  estatisticas: {
    veiculos: number;
    itensCusto: number;
    manutencoes: number;
    registrosDiario: number;
    movimentacoesCofrinho: number;
    fotosAnexadas: number;
  };
  tabelas: Record<string, Record<string, unknown>[]>;
  fotos: Record<string, FotoEmpacotada>;
}

export interface ResumoDadosLocais {
  veiculos: number;
  itensCusto: number;
  manutencoes: number;
  registrosDiario: number;
  movimentacoesCofrinho: number;
  fotosArmazenadas: number;
}

function obterColunasTabela(tabela: string): string[] {
  try {
    const info = expoDb.getAllSync<{ name: string }>(
      `PRAGMA table_info(${tabela})`
    );
    return info.map((c) => c.name);
  } catch {
    return [];
  }
}

function tabelaExiste(tabela: string): boolean {
  return obterColunasTabela(tabela).length > 0;
}

async function garantirPastaFotos(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PASTA_FOTOS);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PASTA_FOTOS, { intermediates: true });
  }
}

export async function obterResumoDadosLocais(): Promise<ResumoDadosLocais> {
  const contar = (tabela: string): number => {
    if (!tabelaExiste(tabela)) return 0;
    const row = expoDb.getFirstSync<{ total: number }>(
      `SELECT COUNT(*) as total FROM ${tabela}`
    );
    return row?.total ?? 0;
  };

  let fotosArmazenadas = 0;
  try {
    const info = await FileSystem.getInfoAsync(PASTA_FOTOS);
    if (info.exists && info.isDirectory) {
      const arquivos = await FileSystem.readDirectoryAsync(PASTA_FOTOS);
      fotosArmazenadas = arquivos.length;
    }
  } catch {
    fotosArmazenadas = 0;
  }

  return {
    veiculos: contar("veiculos"),
    itensCusto: contar("itens_custo"),
    manutencoes: contar("manutencoes"),
    registrosDiario: contar("diario_km"),
    movimentacoesCofrinho: contar("movimentacoes_cofrinho"),
    fotosArmazenadas,
  };
}

async function montarPacoteBackup(): Promise<{
  pacote: PacoteBackupWiseKM;
  nomeArquivo: string;
  conteudoJson: string;
}> {
  const tabelas: Record<string, Record<string, unknown>[]> = {};

  for (const tabela of TABELAS_GERENCIADAS) {
    if (tabelaExiste(tabela)) {
      tabelas[tabela] = expoDb.getAllSync<Record<string, unknown>>(
        `SELECT * FROM ${tabela}`
      );
    } else {
      tabelas[tabela] = [];
    }
  }

  const fotos: Record<string, FotoEmpacotada> = {};
  const listaManutencoes = tabelas["manutencoes"] || [];

  for (const man of listaManutencoes) {
    const rawUris = man.fotos_uris;
    if (typeof rawUris !== "string" || !rawUris) continue;

    let uris: string[] = [];
    try {
      const parsed = JSON.parse(rawUris);
      if (Array.isArray(parsed)) {
        uris = parsed.filter((u): u is string => typeof u === "string");
      }
    } catch {
      uris = [];
    }

    for (const uri of uris) {
      if (fotos[uri]) continue;
      try {
        const info = await FileSystem.getInfoAsync(uri);
        if (info.exists) {
          const base64 = await FileSystem.readAsStringAsync(uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          const extMatch = uri.split(".").pop()?.split("?")[0]?.toLowerCase();
          const extensao =
            extMatch && extMatch.length <= 4 ? extMatch : "jpg";
          fotos[uri] = { extensao, base64 };
        }
      } catch (err) {
        console.warn("Foto ignorada no backup:", uri, err);
      }
    }
  }

  const pacote: PacoteBackupWiseKM = {
    assinatura: ASSINATURA_APP,
    versao: VERSAO_BACKUP,
    geradoEm: Date.now(),
    estatisticas: {
      veiculos: tabelas["veiculos"]?.length ?? 0,
      itensCusto: tabelas["itens_custo"]?.length ?? 0,
      manutencoes: tabelas["manutencoes"]?.length ?? 0,
      registrosDiario: tabelas["diario_km"]?.length ?? 0,
      movimentacoesCofrinho: tabelas["movimentacoes_cofrinho"]?.length ?? 0,
      fotosAnexadas: Object.keys(fotos).length,
    },
    tabelas,
    fotos,
  };

  const agora = new Date();
  const dataSlug = `${agora.getFullYear()}-${String(
    agora.getMonth() + 1
  ).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}_${String(
    agora.getHours()
  ).padStart(2, "0")}h${String(agora.getMinutes()).padStart(2, "0")}`;

  const nomeArquivo = `WiseKM_Backup_${dataSlug}.wisekm.json`;
  const conteudoJson = JSON.stringify(pacote);

  return { pacote, nomeArquivo, conteudoJson };
}

/**
 * Gera o arquivo de backup e abre o compartilhamento (Google Drive, WhatsApp, E-mail).
 */
export async function exportarBackupCompleto(): Promise<PacoteBackupWiseKM> {
  const { pacote, nomeArquivo, conteudoJson } = await montarPacoteBackup();

  const destinoArquivo = `${FileSystem.cacheDirectory}${nomeArquivo}`;
  await FileSystem.writeAsStringAsync(destinoArquivo, conteudoJson, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const podeCompartilhar = await Sharing.isAvailableAsync();
  if (podeCompartilhar) {
    await Sharing.shareAsync(destinoArquivo, {
      mimeType: "application/json",
      dialogTitle: "Salvar Backup WiseKM",
      UTI: "public.json",
    });
  }

  return pacote;
}

/**
 * Android: Permite escolher diretamente uma pasta visível (ex.: Downloads)
 * e grava o backup nela usando StorageAccessFramework.
 */
export async function salvarBackupNaPastaDoDispositivo(): Promise<PacoteBackupWiseKM | null> {
  const permissoes =
    await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

  if (!permissoes.granted) {
    return null;
  }

  const { pacote, nomeArquivo, conteudoJson } = await montarPacoteBackup();

  const arquivoUri = await FileSystem.StorageAccessFramework.createFileAsync(
    permissoes.directoryUri,
    nomeArquivo,
    "application/json"
  );

  await FileSystem.writeAsStringAsync(arquivoUri, conteudoJson, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  return pacote;
}

/**
 * Lê o conteúdo textual de uma URI local ou `content://` (Google Drive / Downloads)
 * com fallback via `fetch` (ContentResolver nativo do Android).
 */
async function lerConteudoArquivoSelecionado(uri: string): Promise<string> {
  // Tentativa 1: Leitura direta via FileSystem
  try {
    const texto = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    if (texto && texto.length > 0) return texto;
  } catch {
    // Segue para fallback via ContentResolver
  }

  // Tentativa 2: Fetch nativo (resolve URIs content:// do Google Drive no Android)
  try {
    const resposta = await fetch(uri);
    const texto = await resposta.text();
    if (texto && texto.length > 0) return texto;
  } catch {
    // Segue para tentativa 3
  }

  // Tentativa 3: Copiar para o cache interno do app antes de ler
  const tempUri = `${FileSystem.cacheDirectory}restore_temp_${Date.now()}.json`;
  await FileSystem.copyAsync({ from: uri, to: tempUri });
  try {
    return await FileSystem.readAsStringAsync(tempUri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
  } finally {
    await FileSystem.deleteAsync(tempUri, { idempotent: true }).catch(() => {});
  }
}

/**
 * Abre o seletor de arquivos do dispositivo, valida o pacote `.wisekm` ou `.wisekm.json`
 * e retorna seu conteúdo estruturado para confirmação do usuário.
 */
export async function selecionarELerArquivoBackup(): Promise<PacoteBackupWiseKM | null> {
  const resultado = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "text/plain", "application/octet-stream", "*/*"],
    copyToCacheDirectory: false,
  });

  if (resultado.canceled || !resultado.assets?.[0]?.uri) {
    return null;
  }

  const asset = resultado.assets[0];
  const conteudo = await lerConteudoArquivoSelecionado(asset.uri);

  let parsed: unknown;
  try {
    parsed = JSON.parse(conteudo);
  } catch {
    throw new Error(
      "O arquivo selecionado não contém um JSON de backup válido do WiseKM."
    );
  }

  const candidato = parsed as Partial<PacoteBackupWiseKM>;
  if (
    candidato.assinatura !== ASSINATURA_APP ||
    typeof candidato.tabelas !== "object" ||
    candidato.tabelas === null
  ) {
    throw new Error(
      "Arquivo incompatível. Selecione um backup gerado pelo WiseKM Mobile 2.0."
    );
  }

  return {
    assinatura: candidato.assinatura,
    versao: candidato.versao || "2.0.0",
    geradoEm: candidato.geradoEm || Date.now(),
    estatisticas: candidato.estatisticas || {
      veiculos: candidato.tabelas["veiculos"]?.length ?? 0,
      itensCusto: candidato.tabelas["itens_custo"]?.length ?? 0,
      manutencoes: candidato.tabelas["manutencoes"]?.length ?? 0,
      registrosDiario: candidato.tabelas["diario_km"]?.length ?? 0,
      movimentacoesCofrinho:
        candidato.tabelas["movimentacoes_cofrinho"]?.length ?? 0,
      fotosAnexadas: Object.keys(candidato.fotos || {}).length,
    },
    tabelas: candidato.tabelas,
    fotos: candidato.fotos || {},
  };
}

export async function aplicarRestauracaoBackup(
  pacote: PacoteBackupWiseKM,
  substituirTudo: boolean
): Promise<void> {
  await garantirPastaFotos();

  const mapaUrisRestauradas: Record<string, string> = {};
  for (const [uriAntiga, fotoObj] of Object.entries(pacote.fotos || {})) {
    if (!fotoObj?.base64) continue;
    try {
      const ext = fotoObj.extensao || "jpg";
      const novaUri = `${PASTA_FOTOS}${Crypto.randomUUID()}.${ext}`;
      await FileSystem.writeAsStringAsync(novaUri, fotoObj.base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      mapaUrisRestauradas[uriAntiga] = novaUri;
    } catch (err) {
      console.warn("Falha ao restaurar foto:", err);
    }
  }

  if (substituirTudo) {
    const ordemExclusao = [...TABELAS_GERENCIADAS].reverse();
    for (const tabela of ordemExclusao) {
      if (tabelaExiste(tabela)) {
        expoDb.runSync(`DELETE FROM ${tabela}`);
      }
    }
  }

  for (const tabela of TABELAS_GERENCIADAS) {
    const registros = pacote.tabelas[tabela];
    if (!Array.isArray(registros) || registros.length === 0) continue;

    const colunasValidas = obterColunasTabela(tabela);
    if (colunasValidas.length === 0) continue;

    for (const registroOriginal of registros) {
      const registro = { ...registroOriginal };

      if (tabela === "manutencoes" && typeof registro.fotos_uris === "string") {
        try {
          const urisAntigas = JSON.parse(registro.fotos_uris);
          if (Array.isArray(urisAntigas)) {
            const urisNovas = urisAntigas
              .map((u) =>
                typeof u === "string" ? mapaUrisRestauradas[u] ?? null : null
              )
              .filter((u): u is string => u !== null);
            registro.fotos_uris = JSON.stringify(urisNovas);
          }
        } catch {
          registro.fotos_uris = "[]";
        }
      }

      const colsParaInserir = colunasValidas.filter((col) => col in registro);
      if (colsParaInserir.length === 0) continue;

      const placeholders = colsParaInserir.map(() => "?").join(", ");
      const valores = colsParaInserir.map(
        (col) => (registro[col] ?? null) as string | number | null
      );

      expoDb.runSync(
        `INSERT OR REPLACE INTO ${tabela} (${colsParaInserir.join(
          ", "
        )}) VALUES (${placeholders})`,
        valores
      );
    }
  }
}
