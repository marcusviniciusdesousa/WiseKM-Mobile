import { eq } from "drizzle-orm";
import * as Crypto from "expo-crypto";
import { db, expoDb } from "../db/client";
import { Veiculo, veiculos } from "../db/schema";

export type TagDiario = "ROTINA" | "TRABALHO" | "VIAGEM" | "ABASTECIMENTO";

export interface RegistroDiario {
  id: string;
  veiculoId: string;
  dataRegistro: number;
  hodometroInicial: number;
  hodometroFinal: number;
  kmPercorridos: number;
  tag: TagDiario;
  litrosAbastecidos: number | null;
  valorAbastecimento: number | null;
  tanqueCheio: boolean;
  observacao: string | null;
  criadoEm: number;
}

export interface ResumoDiarioVeiculo {
  kmUltimos30Dias: number;
  kmMesAtual: number;
  totalRegistros: number;
  mediaMensalRealEstimada: number;
  diasMonitorados: number;
  mediaKmPorLitro: number | null;
  gastoCombustivel30Dias: number;
  custoRealCombustivelPorKm: number | null;
}

interface RegistroDiarioRow {
  id: string;
  veiculo_id: string;
  data_registro: number;
  hodometro_inicial: number;
  hodometro_final: number;
  km_percorridos: number;
  tag: string;
  litros_abastecidos: number | null;
  valor_abastecimento: number | null;
  tanque_cheio: number;
  observacao: string | null;
  criado_em: number;
}

function garantirTabelaDiario(): void {
  expoDb.execSync(`
    CREATE TABLE IF NOT EXISTS diario_km (
      id TEXT PRIMARY KEY NOT NULL,
      veiculo_id TEXT NOT NULL,
      data_registro INTEGER NOT NULL,
      hodometro_inicial INTEGER NOT NULL,
      hodometro_final INTEGER NOT NULL,
      km_percorridos INTEGER NOT NULL,
      tag TEXT NOT NULL DEFAULT 'ROTINA',
      litros_abastecidos REAL,
      valor_abastecimento REAL,
      tanque_cheio INTEGER NOT NULL DEFAULT 0,
      observacao TEXT,
      criado_em INTEGER NOT NULL
    );
  `);
}

export function labelTagDiario(tag: TagDiario): string {
  switch (tag) {
    case "TRABALHO":
      return "Trabalho / App";
    case "VIAGEM":
      return "Viagem / Estrada";
    case "ABASTECIMENTO":
      return "Abastecimento";
    default:
      return "Rotina / Cidade";
  }
}

export function listarRegistrosDiario(veiculoId: string): RegistroDiario[] {
  garantirTabelaDiario();

  const rows = expoDb.getAllSync<RegistroDiarioRow>(
    `SELECT * FROM diario_km
     WHERE veiculo_id = ?
     ORDER BY data_registro DESC, hodometro_final DESC, criado_em DESC`,
    [veiculoId]
  );

  return rows.map((r) => ({
    id: r.id,
    veiculoId: r.veiculo_id,
    dataRegistro: r.data_registro,
    hodometroInicial: r.hodometro_inicial,
    hodometroFinal: r.hodometro_final,
    kmPercorridos: r.km_percorridos,
    tag: (r.tag as TagDiario) || "ROTINA",
    litrosAbastecidos: r.litros_abastecidos ?? null,
    valorAbastecimento: r.valor_abastecimento ?? null,
    tanqueCheio: r.tanque_cheio === 1,
    observacao: r.observacao ?? null,
    criadoEm: r.criado_em,
  }));
}

export function calcularResumoDiario(
  registros: RegistroDiario[]
): ResumoDiarioVeiculo {
  if (registros.length === 0) {
    return {
      kmUltimos30Dias: 0,
      kmMesAtual: 0,
      totalRegistros: 0,
      mediaMensalRealEstimada: 0,
      diasMonitorados: 0,
      mediaKmPorLitro: null,
      gastoCombustivel30Dias: 0,
      custoRealCombustivelPorKm: null,
    };
  }

  const agora = Date.now();
  const trintaDiasMs = 30 * 24 * 60 * 60 * 1000;
  const inicioMesAtual = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1
  ).getTime();

  let kmUltimos30Dias = 0;
  let kmMesAtual = 0;
  let gastoCombustivel30Dias = 0;
  let menorData = agora;

  registros.forEach((r) => {
    if (r.dataRegistro < menorData) {
      menorData = r.dataRegistro;
    }
    if (agora - r.dataRegistro <= trintaDiasMs) {
      kmUltimos30Dias += r.kmPercorridos;
      if (r.valorAbastecimento && r.valorAbastecimento > 0) {
        gastoCombustivel30Dias += r.valorAbastecimento;
      }
    }
    if (r.dataRegistro >= inicioMesAtual) {
      kmMesAtual += r.kmPercorridos;
    }
  });

  const diasDecorridos = Math.max(
    1,
    Math.ceil((agora - menorData) / (24 * 60 * 60 * 1000))
  );

  // Se já tem >= 30 dias de histórico, usa os últimos 30 dias diretos; senão projeta proporcionalmente
  const mediaMensalRealEstimada =
    diasDecorridos >= 30
      ? Math.round(kmUltimos30Dias)
      : Math.round((kmUltimos30Dias / diasDecorridos) * 30);

  // Cálculo de eficiência (km/L):
  // Prioriza intervalos entre abastecimentos de tanque cheio; caso não haja 2 tanques cheios, usa razão geral se houver litros e km
  const ordenadosAsc = [...registros].sort(
    (a, b) => a.hodometroFinal - b.hodometroFinal
  );

  let mediaKmPorLitro: number | null = null;
  const tanquesCheios = ordenadosAsc.filter(
    (r) => r.tanqueCheio && r.litrosAbastecidos && r.litrosAbastecidos > 0
  );

  if (tanquesCheios.length >= 2) {
    let kmTrechos = 0;
    let litrosTrechos = 0;
    for (let i = 1; i < tanquesCheios.length; i++) {
      const anterior = tanquesCheios[i - 1];
      const atual = tanquesCheios[i];
      const deltaKm = atual.hodometroFinal - anterior.hodometroFinal;
      if (deltaKm > 0 && atual.litrosAbastecidos) {
        kmTrechos += deltaKm;
        litrosTrechos += atual.litrosAbastecidos;
      }
    }
    if (kmTrechos > 0 && litrosTrechos > 0) {
      mediaKmPorLitro = kmTrechos / litrosTrechos;
    }
  } else {
    const somaKmComAbastecimento = ordenadosAsc.reduce(
      (acc, r) =>
        r.litrosAbastecidos && r.litrosAbastecidos > 0
          ? acc + r.kmPercorridos
          : acc,
      0
    );
    const somaLitros = ordenadosAsc.reduce(
      (acc, r) =>
        r.litrosAbastecidos && r.litrosAbastecidos > 0
          ? acc + r.litrosAbastecidos
          : acc,
      0
    );
    if (somaKmComAbastecimento > 0 && somaLitros > 0) {
      mediaKmPorLitro = somaKmComAbastecimento / somaLitros;
    }
  }

  const custoRealCombustivelPorKm =
    kmUltimos30Dias > 0 && gastoCombustivel30Dias > 0
      ? gastoCombustivel30Dias / kmUltimos30Dias
      : null;

  return {
    kmUltimos30Dias,
    kmMesAtual,
    totalRegistros: registros.length,
    mediaMensalRealEstimada,
    diasMonitorados: diasDecorridos,
    mediaKmPorLitro,
    gastoCombustivel30Dias,
    custoRealCombustivelPorKm,
  };
}

export interface RegistrarDiarioInput {
  veiculo: Veiculo;
  modoEntrada: "HODOMETRO" | "DISTANCIA";
  valorInformado: number;
  dataRegistroMs: number;
  tag: TagDiario;
  incluirAbastecimento: boolean;
  litrosAbastecidos?: number;
  valorAbastecimento?: number;
  tanqueCheio?: boolean;
  observacao: string;
  atualizarHodometroVeiculo: boolean;
}

export async function registrarEntradaDiario(
  input: RegistrarDiarioInput
): Promise<void> {
  garantirTabelaDiario();

  const {
    veiculo,
    modoEntrada,
    valorInformado,
    dataRegistroMs,
    tag,
    incluirAbastecimento,
    litrosAbastecidos,
    valorAbastecimento,
    tanqueCheio,
    observacao,
    atualizarHodometroVeiculo,
  } = input;

  const hodometroInicial = veiculo.hodometroAtual;
  const hodometroFinal =
    modoEntrada === "HODOMETRO"
      ? valorInformado
      : hodometroInicial + valorInformado;

  const kmPercorridos =
    modoEntrada === "HODOMETRO"
      ? Math.max(0, hodometroFinal - hodometroInicial)
      : valorInformado;

  const litrosValidos =
    incluirAbastecimento && litrosAbastecidos && litrosAbastecidos > 0
      ? litrosAbastecidos
      : null;
  const valorValido =
    incluirAbastecimento && valorAbastecimento && valorAbastecimento > 0
      ? valorAbastecimento
      : null;

  expoDb.runSync(
    `INSERT INTO diario_km (
      id, veiculo_id, data_registro, hodometro_inicial, hodometro_final,
      km_percorridos, tag, litros_abastecidos, valor_abastecimento,
      tanque_cheio, observacao, criado_em
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Crypto.randomUUID(),
      veiculo.id,
      dataRegistroMs,
      hodometroInicial,
      hodometroFinal,
      kmPercorridos,
      incluirAbastecimento ? "ABASTECIMENTO" : tag,
      litrosValidos,
      valorValido,
      incluirAbastecimento && tanqueCheio ? 1 : 0,
      observacao.trim() || null,
      Date.now(),
    ]
  );

  if (atualizarHodometroVeiculo && hodometroFinal > veiculo.hodometroAtual) {
    await db
      .update(veiculos)
      .set({
        hodometroAtual: hodometroFinal,
        atualizadoEm: Date.now(),
      })
      .where(eq(veiculos.id, veiculo.id));
  }
}

export async function aplicarMediaMensalRealAoVeiculo(
  veiculoId: string,
  novaMediaMensal: number
): Promise<void> {
  if (novaMediaMensal <= 0) return;
  await db
    .update(veiculos)
    .set({
      kmMediaMensal: Math.round(novaMediaMensal),
      atualizadoEm: Date.now(),
    })
    .where(eq(veiculos.id, veiculoId));
}

export function excluirRegistroDiario(id: string): void {
  garantirTabelaDiario();
  expoDb.runSync(`DELETE FROM diario_km WHERE id = ?`, [id]);
}
