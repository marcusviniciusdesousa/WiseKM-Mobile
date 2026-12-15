import { expoDb } from "../db/client";

const FIPE_BASE = "https://parallelum.com.br/fipe/api/v1";

export type TipoVeiculoApp = "CARRO" | "MOTO" | "CAMINHAO";
export type TipoFipeApi = "carros" | "motos" | "caminhoes";

export interface FipeMarca {
  codigo: string;
  nome: string;
}

export interface FipeModelo {
  codigo: number;
  nome: string;
}

export interface FipeAno {
  codigo: string;
  nome: string;
}

export interface FipeValor {
  TipoVeiculo: number;
  Valor: string;
  Marca: string;
  Modelo: string;
  AnoModelo: number;
  Combustivel: string;
  CodigoFipe: string;
  MesReferencia: string;
  SiglaCombustivel: string;
}

// Garante tabela de cache local para consultas FIPE offline
expoDb.execSync(`
  CREATE TABLE IF NOT EXISTS fipe_cache (
    chave TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    atualizado_em INTEGER NOT NULL
  );
`);

export function toTipoFipeApi(tipo: TipoVeiculoApp): TipoFipeApi {
  if (tipo === "MOTO") return "motos";
  if (tipo === "CAMINHAO") return "caminhoes";
  return "carros";
}

function lerCache<T>(chave: string): T | null {
  try {
    const row = expoDb.getFirstSync<{ payload: string }>(
      "SELECT payload FROM fipe_cache WHERE chave = ?",
      [chave]
    );
    return row ? (JSON.parse(row.payload) as T) : null;
  } catch {
    return null;
  }
}

function salvarCache(chave: string, data: unknown): void {
  try {
    expoDb.runSync(
      "INSERT OR REPLACE INTO fipe_cache (chave, payload, atualizado_em) VALUES (?, ?, ?)",
      [chave, JSON.stringify(data), Date.now()]
    );
  } catch (err) {
    console.warn("Falha ao gravar cache FIPE:", err);
  }
}

async function fipeFetchComCache<T>(path: string): Promise<T> {
  try {
    const res = await fetch(`${FIPE_BASE}${path}`);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as T;
    salvarCache(path, json);
    return json;
  } catch (networkErr) {
    const cached = lerCache<T>(path);
    if (cached) {
      return cached;
    }
    throw networkErr;
  }
}

export async function getMarcas(tipo: TipoVeiculoApp): Promise<FipeMarca[]> {
  const apiTipo = toTipoFipeApi(tipo);
  const data = await fipeFetchComCache<FipeMarca[]>(`/${apiTipo}/marcas`);
  return Array.isArray(data) ? data : [];
}

export async function getModelos(
  tipo: TipoVeiculoApp,
  codigoMarca: string
): Promise<FipeModelo[]> {
  const apiTipo = toTipoFipeApi(tipo);
  const data = await fipeFetchComCache<{ modelos: FipeModelo[] }>(
    `/${apiTipo}/marcas/${codigoMarca}/modelos`
  );
  return Array.isArray(data?.modelos) ? data.modelos : [];
}

export async function getAnos(
  tipo: TipoVeiculoApp,
  codigoMarca: string,
  codigoModelo: string | number
): Promise<FipeAno[]> {
  const apiTipo = toTipoFipeApi(tipo);
  const data = await fipeFetchComCache<FipeAno[]>(
    `/${apiTipo}/marcas/${codigoMarca}/modelos/${codigoModelo}/anos`
  );
  return Array.isArray(data) ? data : [];
}

export async function getValorFipe(
  tipo: TipoVeiculoApp,
  codigoMarca: string,
  codigoModelo: string | number,
  codigoAno: string
): Promise<FipeValor> {
  const apiTipo = toTipoFipeApi(tipo);
  return fipeFetchComCache<FipeValor>(
    `/${apiTipo}/marcas/${codigoMarca}/modelos/${codigoModelo}/anos/${codigoAno}`
  );
}

export function parseFipeValor(valorStr: string): number {
  const limpo = valorStr
    .replace("R$", "")
    .trim()
    .replace(/\./g, "")
    .replace(",", ".");
  const num = parseFloat(limpo);
  return Number.isFinite(num) ? num : 0;
}