  import { expoDb } from "../db/client";

  const FIPE_BASE = "https://parallelum.com.br/fipe/api/v1";
  const FIPE_V2_BASE = "https://fipe.parallelum.com.br/api/v2";
  const FIPE_OFICIAL_BASE = "https://veiculos.fipe.org.br/api/veiculos";
  const BRASIL_API_FIPE = "https://brasilapi.com.br/api/fipe";

  const TTL_TABELAS_MS = 12 * 60 * 60 * 1000; // 12h
  const TIMEOUT_MS = 9000;

  export type TipoVeiculoApp = "CARRO" | "MOTO" | "CAMINHAO";
  export type TipoFipeApi = "carros" | "motos" | "caminhoes";
  export type TipoFipeV2 = "cars" | "motorcycles" | "trucks";
  export type FonteHistoricoFipe = "FIPE_OFICIAL" | "PARALLELUM_V2" | "BRASILAPI";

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

  export interface FipeTabelaReferencia {
    codigo: number;
    mes: string;
  }

  export interface FipePrecoHistoricoItem {
    valor: string;
    marca?: string;
    modelo?: string;
    anoModelo?: number;
    combustivel?: string;
    codigoFipe: string;
    mesReferencia: string;
    siglaCombustivel?: string;
  }

  export class FipeHttpError extends Error {
    status: number;
    constructor(message: string, status = 0) {
      super(message);
      this.name = "FipeHttpError";
      this.status = status;
    }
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

  export function toTipoFipeV2(tipo: TipoVeiculoApp): TipoFipeV2 {
    if (tipo === "MOTO") return "motorcycles";
    if (tipo === "CAMINHAO") return "trucks";
    return "cars";
  }

  export function toTipoFipeOficial(tipo: TipoVeiculoApp): {
    codigo: number;
    nome: string;
  } {
    if (tipo === "MOTO") return { codigo: 2, nome: "moto" };
    if (tipo === "CAMINHAO") return { codigo: 3, nome: "caminhao" };
    return { codigo: 1, nome: "carro" };
  }

  function lerCacheComMeta<T>(
    chave: string
  ): { payload: T; atualizadoEm: number } | null {
    try {
      const row = expoDb.getFirstSync<{ payload: string; atualizado_em: number }>(
        "SELECT payload, atualizado_em FROM fipe_cache WHERE chave = ?",
        [chave]
      );
      if (!row) return null;
      return {
        payload: JSON.parse(row.payload) as T,
        atualizadoEm: row.atualizado_em,
      };
    } catch {
      return null;
    }
  }

  function lerCache<T>(chave: string): T | null {
    return lerCacheComMeta<T>(chave)?.payload ?? null;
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

  function toFormBody(params: Record<string, string | number>): string {
    return Object.entries(params)
      .map(
        ([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`
      )
      .join("&");
  }

  async function fetchJsonComTimeout<T>(
    url: string,
    options?: RequestInit,
    timeoutMs = TIMEOUT_MS
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new FipeHttpError(`HTTP ${res.status}`, res.status);
      }

      const texto = await res.text();
      try {
        return JSON.parse(texto) as T;
      } catch {
        throw new FipeHttpError("Resposta não-JSON do servidor FIPE", res.status);
      }
    } catch (err) {
      if (err instanceof FipeHttpError) throw err;
      if (err instanceof Error && err.name === "AbortError") {
        throw new FipeHttpError("Tempo limite excedido", 408);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function fipeFetchComCache<T>(path: string): Promise<T> {
    try {
      const json = await fetchJsonComTimeout<T>(`${FIPE_BASE}${path}`);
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

  /**
   * Busca tabelas mensais de referência de um provedor específico.
   */
  export async function getTabelasReferenciaPorFonte(
    fonte: FonteHistoricoFipe
  ): Promise<FipeTabelaReferencia[]> {
    const chave = `/tabelas/${fonte}`;
    const cached = lerCacheComMeta<FipeTabelaReferencia[]>(chave);
    if (
      cached &&
      cached.payload.length > 0 &&
      Date.now() - cached.atualizadoEm < TTL_TABELAS_MS
    ) {
      return cached.payload;
    }

    try {
      let lista: FipeTabelaReferencia[] = [];

      if (fonte === "FIPE_OFICIAL") {
        const json = await fetchJsonComTimeout<
          Array<{ Codigo: number; Mes: string }>
        >(`${FIPE_OFICIAL_BASE}/ConsultarTabelaDeReferencia`, {
          method: "POST",
          headers: {
            Accept: "application/json, text/javascript, */*; q=0.01",
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            Referer: "https://veiculos.fipe.org.br/",
            "X-Requested-With": "XMLHttpRequest",
          },
          body: "",
        });

        if (Array.isArray(json)) {
          lista = json
            .filter((item) => item?.Codigo && item?.Mes)
            .map((item) => ({
              codigo: Number(item.Codigo),
              mes: String(item.Mes).trim(),
            }));
        }
      } else if (fonte === "PARALLELUM_V2") {
        const json = await fetchJsonComTimeout<
          Array<{ code: string | number; month: string }>
        >(`${FIPE_V2_BASE}/references`);

        if (Array.isArray(json)) {
          lista = json
            .filter((item) => item?.code && item?.month)
            .map((item) => ({
              codigo: Number(item.code),
              mes: String(item.month).trim(),
            }));
        }
      } else {
        const json = await fetchJsonComTimeout<FipeTabelaReferencia[]>(
          `${BRASIL_API_FIPE}/tabelas/v1`
        );
        if (Array.isArray(json)) {
          lista = json.filter((item) => item?.codigo && item?.mes);
        }
      }

      const ordenada = lista
        .filter((t) => Number.isFinite(t.codigo) && t.codigo > 0)
        .sort((a, b) => b.codigo - a.codigo);

      if (ordenada.length > 0) {
        salvarCache(chave, ordenada);
        return ordenada;
      }

      throw new FipeHttpError("Lista de tabelas vazia", 204);
    } catch (err) {
      if (cached?.payload?.length) {
        return cached.payload;
      }
      throw err;
    }
  }

  /**
   * Busca tabelas tentando automaticamente FIPE oficial -> Parallelum v2 -> BrasilAPI.
   */
  export async function getTabelasReferenciaFipe(): Promise<
    FipeTabelaReferencia[]
  > {
    const fontes: FonteHistoricoFipe[] = [
      "FIPE_OFICIAL",
      "PARALLELUM_V2",
      "BRASILAPI",
    ];
    let ultimoErro: unknown = new Error("Nenhuma fonte FIPE respondeu.");

    for (const fonte of fontes) {
      try {
        return await getTabelasReferenciaPorFonte(fonte);
      } catch (err) {
        ultimoErro = err;
      }
    }
    throw ultimoErro;
  }

  /**
   * Consulta direta no site oficial da FIPE para uma tabela de referência histórica.
   */
  export async function getValorFipeOficialPorTabela(params: {
    tabelaReferencia: number;
    tipo: TipoVeiculoApp;
    anoModelo: number;
    codigoTipoCombustivel: number;
    marcaCodigo?: string | null;
    modeloCodigo?: string | null;
    codigoFipe?: string | null;
  }): Promise<FipePrecoHistoricoItem | null> {
    const usaTradicional =
      Boolean(params.marcaCodigo) && Boolean(params.modeloCodigo);

    const idCache = usaTradicional
      ? `${params.tipo}:${params.marcaCodigo}:${params.modeloCodigo}:${params.anoModelo}-${params.codigoTipoCombustivel}`
      : `${params.tipo}:cod:${params.codigoFipe}:${params.anoModelo}-${params.codigoTipoCombustivel}`;

    const chave = `/fipe_oficial/valor/${idCache}?tab=${params.tabelaReferencia}`;
    const cached = lerCache<{
      naoEncontrado?: boolean;
      item?: FipePrecoHistoricoItem;
    }>(chave);
    if (cached) {
      return cached.naoEncontrado ? null : cached.item ?? null;
    }

    const tipoOficial = toTipoFipeOficial(params.tipo);
      const body: Record<string, string | number> = usaTradicional
    ? {
        codigoTabelaReferencia: params.tabelaReferencia,
        codigoMarca: params.marcaCodigo!,
        codigoModelo: params.modeloCodigo!,
        codigoTipoVeiculo: tipoOficial.codigo,
        anoModelo: params.anoModelo,
        codigoTipoCombustivel: params.codigoTipoCombustivel,
        tipoVeiculo: tipoOficial.nome,
        modeloCodigoExterno: "",
        tipoConsulta: "tradicional",
      }
    : {
        codigoTabelaReferencia: params.tabelaReferencia,
        codigoTipoVeiculo: tipoOficial.codigo,
        anoModelo: params.anoModelo,
        codigoTipoCombustivel: params.codigoTipoCombustivel,
        tipoVeiculo: tipoOficial.nome,
        modeloCodigoExterno: (params.codigoFipe || "").trim(),
        tipoConsulta: "codigo",
      };


    const json = await fetchJsonComTimeout<
      Partial<FipeValor> & { erro?: string; codigo?: string }
    >(`${FIPE_OFICIAL_BASE}/ConsultarValorComTodosParametros`, {
      method: "POST",
      headers: {
        Accept: "application/json, text/javascript, */*; q=0.01",
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        Referer: "https://veiculos.fipe.org.br/",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: toFormBody(body),
    });

    if (json?.erro || !json?.Valor) {
      salvarCache(chave, { naoEncontrado: true });
      return null;
    }

    const item: FipePrecoHistoricoItem = {
      valor: json.Valor,
      marca: json.Marca,
      modelo: json.Modelo,
      anoModelo: json.AnoModelo,
      combustivel: json.Combustivel,
      codigoFipe: json.CodigoFipe || params.codigoFipe || "",
      mesReferencia: String(json.MesReferencia || "").trim(),
      siglaCombustivel: json.SiglaCombustivel,
    };

    salvarCache(chave, { item });
    return item;
  }

  /**
   * Busca histórico recente direto da Parallelum v2 em uma única requisição.
   */
  export async function getHistoricoParallelumV2(params: {
    tipo: TipoVeiculoApp;
    codigoFipe: string;
    anoCodigo: string;
  }): Promise<FipePrecoHistoricoItem[]> {
    const tipoV2 = toTipoFipeV2(params.tipo);
    const cod = encodeURIComponent(params.codigoFipe.trim());
    const ano = encodeURIComponent(params.anoCodigo.trim());

    const json = await fetchJsonComTimeout<{
      codeFipe?: string;
      priceHistory?: Array<{
        month?: string;
        price?: string;
        reference?: string;
      }>;
    }>(`${FIPE_V2_BASE}/${tipoV2}/${cod}/years/${ano}/history`);

    if (!Array.isArray(json?.priceHistory)) {
      return [];
    }

    return json.priceHistory
      .filter((h) => h?.month && h?.price)
      .map((h) => ({
        valor: String(h.price),
        codigoFipe: json.codeFipe || params.codigoFipe.trim(),
        mesReferencia: String(h.month).trim(),
      }));
  }

  /**
   * Busca cotação de uma tabela de referência específica na Parallelum v2.
   */
  export async function getValorParallelumV2PorTabela(params: {
    tabelaReferencia: number;
    tipo: TipoVeiculoApp;
    anoCodigo: string;
    marcaCodigo?: string | null;
    modeloCodigo?: string | null;
    codigoFipe?: string | null;
  }): Promise<FipePrecoHistoricoItem | null> {
    const tipoV2 = toTipoFipeV2(params.tipo);
    const usaTradicional =
      Boolean(params.marcaCodigo) && Boolean(params.modeloCodigo);

    const path = usaTradicional
      ? `/${tipoV2}/brands/${params.marcaCodigo}/models/${params.modeloCodigo}/years/${params.anoCodigo}?reference=${params.tabelaReferencia}`
      : `/${tipoV2}/${encodeURIComponent(
          (params.codigoFipe || "").trim()
        )}/years/${params.anoCodigo}?reference=${params.tabelaReferencia}`;

    const chave = `/parallelum_v2${path}`;
    const cached = lerCache<{
      naoEncontrado?: boolean;
      item?: FipePrecoHistoricoItem;
    }>(chave);
    if (cached) {
      return cached.naoEncontrado ? null : cached.item ?? null;
    }

    try {
      const json = await fetchJsonComTimeout<{
        price?: string;
        brand?: string;
        model?: string;
        modelYear?: number;
        fuel?: string;
        codeFipe?: string;
        referenceMonth?: string;
        fuelAcronym?: string;
      }>(`${FIPE_V2_BASE}${path}`);

      if (!json?.price) {
        salvarCache(chave, { naoEncontrado: true });
        return null;
      }

      const item: FipePrecoHistoricoItem = {
        valor: json.price,
        marca: json.brand,
        modelo: json.model,
        anoModelo: json.modelYear,
        combustivel: json.fuel,
        codigoFipe: json.codeFipe || params.codigoFipe || "",
        mesReferencia: String(json.referenceMonth || "").trim(),
        siglaCombustivel: json.fuelAcronym,
      };

      salvarCache(chave, { item });
      return item;
    } catch (err) {
      if (err instanceof FipeHttpError && err.status === 404) {
        salvarCache(chave, { naoEncontrado: true });
        return null;
      }
      throw err;
    }
  }

  /**
   * Fallback: BrasilAPI por código FIPE e tabela de referência.
   */
  export async function getPrecoFipePorTabela(
    codigoFipe: string,
    tabelaReferencia: number
  ): Promise<FipePrecoHistoricoItem[]> {
    const codLimpo = codigoFipe.trim();
    const chave = `/brasilapi/fipe/preco/v1/${codLimpo}?tabela=${tabelaReferencia}`;
    const cached = lerCache<FipePrecoHistoricoItem[]>(chave);
    if (cached) {
      return cached;
    }

    try {
      const json = await fetchJsonComTimeout<FipePrecoHistoricoItem[]>(
        `${BRASIL_API_FIPE}/preco/v1/${encodeURIComponent(
          codLimpo
        )}?tabela_referencia=${tabelaReferencia}`
      );
      const lista = Array.isArray(json) ? json : [];
      if (lista.length > 0) {
        salvarCache(chave, lista);
      }
      return lista;
    } catch (err) {
      if (err instanceof FipeHttpError && err.status === 404) {
        salvarCache(chave, []);
        return [];
      }
      throw err;
    }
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
