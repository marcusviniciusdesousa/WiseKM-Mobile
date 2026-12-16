import { eq } from "drizzle-orm";
import * as Crypto from "expo-crypto";
import { db, expoDb } from "../db/client";
import { ItemCusto, itensCusto, Veiculo, veiculos } from "../db/schema";
import { CategoriaCusto } from "./catalogoCustos";

// Garante tabelas locais de histórico de trocas e movimentações do cofrinho
expoDb.execSync(`
  CREATE TABLE IF NOT EXISTS historico_trocas (
    id TEXT PRIMARY KEY,
    veiculo_id TEXT NOT NULL,
    item_id TEXT,
    nome_item TEXT NOT NULL,
    categoria TEXT NOT NULL,
    valor_pago REAL NOT NULL,
    km_troca INTEGER NOT NULL,
    data_troca INTEGER NOT NULL,
    observacao TEXT NOT NULL DEFAULT '',
    descontado_cofrinho REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS movimentacoes_cofrinho (
    id TEXT PRIMARY KEY,
    veiculo_id TEXT NOT NULL,
    tipo TEXT NOT NULL,
    valor REAL NOT NULL,
    descricao TEXT NOT NULL,
    data_movimentacao INTEGER NOT NULL
  );
`);

export type StatusSaudeItem = "SAUDAVEL" | "ATENCAO" | "VENCIDO";

export interface ItemComSaude {
  item: ItemCusto;
  desgasteKmPct: number | null;
  desgasteTempoPct: number | null;
  desgasteEfetivoPct: number;
  saudeRestantePct: number;
  kmRodadosDesdeTroca: number;
  kmRestantes: number | null;
  diasDecorridosDesdeTroca: number;
  diasRestantes: number | null;
  diasEstimadosAteVencer: number | null;
  criterioLimitante: "KM" | "TEMPO" | "HIBRIDO_KM" | "HIBRIDO_TEMPO";
  status: StatusSaudeItem;
}

export interface ResumoSaudeVeiculo {
  scoreGeralPct: number;
  totalItens: number;
  qtdVencidos: number;
  qtdAtencao: number;
  qtdSaudaveis: number;
  custoProximasTrocas: number; // Soma dos itens com >= 75% de desgaste
  reservaMensalSugerida: number; // Provisionamento mensal recomendado para peças/docs
  itensOrdenados: ItemComSaude[];
}

export interface RegistroHistoricoTroca {
  id: string;
  veiculoId: string;
  itemId: string | null;
  nomeItem: string;
  categoria: string;
  valorPago: number;
  kmTroca: number;
  dataTroca: number;
  observacao: string;
  descontadoCofrinho: number;
}

export interface MovimentacaoCofrinho {
  id: string;
  veiculoId: string;
  tipo: "APORTE" | "RESGATE";
  valor: number;
  descricao: string;
  dataMovimentacao: number;
}

const MS_POR_DIA = 1000 * 60 * 60 * 24;

export function calcularSaudeItem(
  item: ItemCusto,
  veiculo: Veiculo,
  agoraMs: number = Date.now()
): ItemComSaude {
  const temKm = Boolean(item.durabilidadeKm && item.durabilidadeKm > 0);
  const temTempo = Boolean(item.durabilidadeDias && item.durabilidadeDias > 0);

  const kmRodadosDesdeTroca = Math.max(
    0,
    veiculo.hodometroAtual - item.kmUltimaTroca
  );
  const diasDecorridosDesdeTroca = Math.max(
    0,
    Math.floor((agoraMs - item.dataUltimaTroca) / MS_POR_DIA)
  );

  const desgasteKmPct = temKm
    ? (kmRodadosDesdeTroca / item.durabilidadeKm!) * 100
    : null;

  const desgasteTempoPct = temTempo
    ? (diasDecorridosDesdeTroca / item.durabilidadeDias!) * 100
    : null;

  const kmRestantes = temKm
    ? item.durabilidadeKm! - kmRodadosDesdeTroca
    : null;

  const diasRestantes = temTempo
    ? item.durabilidadeDias! - diasDecorridosDesdeTroca
    : null;

  let desgasteEfetivoPct = 0;
  let criterioLimitante: ItemComSaude["criterioLimitante"] = "KM";

  if (temKm && temTempo) {
    if ((desgasteKmPct ?? 0) >= (desgasteTempoPct ?? 0)) {
      desgasteEfetivoPct = desgasteKmPct ?? 0;
      criterioLimitante = "HIBRIDO_KM";
    } else {
      desgasteEfetivoPct = desgasteTempoPct ?? 0;
      criterioLimitante = "HIBRIDO_TEMPO";
    }
  } else if (temKm) {
    desgasteEfetivoPct = desgasteKmPct ?? 0;
    criterioLimitante = "KM";
  } else if (temTempo) {
    desgasteEfetivoPct = desgasteTempoPct ?? 0;
    criterioLimitante = "TEMPO";
  }

  // Estima dias restantes mesmo para itens puramente por KM caso haja média mensal
  let diasEstimadosAteVencer: number | null = diasRestantes;
  if (kmRestantes !== null && veiculo.kmMediaMensal && veiculo.kmMediaMensal > 0) {
    const kmPorDia = veiculo.kmMediaMensal / 30;
    const diasPeloKm = Math.round(kmRestantes / kmPorDia);
    diasEstimadosAteVencer =
      diasRestantes !== null ? Math.min(diasRestantes, diasPeloKm) : diasPeloKm;
  }

  const saudeRestantePct = Math.max(0, Math.min(100, 100 - desgasteEfetivoPct));

  let status: StatusSaudeItem = "SAUDAVEL";
  if (desgasteEfetivoPct >= 100) {
    status = "VENCIDO";
  } else if (desgasteEfetivoPct >= 80) {
    status = "ATENCAO";
  }

  return {
    item,
    desgasteKmPct,
    desgasteTempoPct,
    desgasteEfetivoPct,
    saudeRestantePct,
    kmRodadosDesdeTroca,
    kmRestantes,
    diasDecorridosDesdeTroca,
    diasRestantes,
    diasEstimadosAteVencer,
    criterioLimitante,
    status,
  };
}

export function calcularResumoSaudeVeiculo(
  itens: ItemCusto[],
  veiculo: Veiculo
): ResumoSaudeVeiculo {
  // Exclui combustível líquido da saúde mecânica/documental, mas mantém todos os itens de ciclo
  const itensMonitorados = itens.filter((i) => i.categoria !== "COMBUSTIVEL");

  if (itensMonitorados.length === 0) {
    return {
      scoreGeralPct: 100,
      totalItens: 0,
      qtdVencidos: 0,
      qtdAtencao: 0,
      qtdSaudaveis: 0,
      custoProximasTrocas: 0,
      reservaMensalSugerida: 0,
      itensOrdenados: [],
    };
  }

  const agora = Date.now();
  const avaliados = itensMonitorados
    .map((it) => calcularSaudeItem(it, veiculo, agora))
    .sort((a, b) => b.desgasteEfetivoPct - a.desgasteEfetivoPct);

  const qtdVencidos = avaliados.filter((a) => a.status === "VENCIDO").length;
  const qtdAtencao = avaliados.filter((a) => a.status === "ATENCAO").length;
  const qtdSaudaveis = avaliados.filter((a) => a.status === "SAUDAVEL").length;

  const somaSaude = avaliados.reduce((acc, a) => acc + a.saudeRestantePct, 0);
  const scoreGeralPct = Math.round(somaSaude / avaliados.length);

  const custoProximasTrocas = avaliados
    .filter((a) => a.desgasteEfetivoPct >= 75)
    .reduce((acc, a) => acc + a.item.valorAtual, 0);

  // Calcula quanto guardar por mês no Cofrinho para cobrir todas as peças + impostos no ciclo
  const kmMensalBase =
    veiculo.kmMediaMensal && veiculo.kmMediaMensal > 0
      ? veiculo.kmMediaMensal
      : 1000;

  const reservaMensalSugerida = avaliados.reduce((acc, a) => {
    const porKm =
      a.item.durabilidadeKm && a.item.durabilidadeKm > 0
        ? (a.item.valorAtual / a.item.durabilidadeKm) * kmMensalBase
        : 0;
    const porTempo =
      a.item.durabilidadeDias && a.item.durabilidadeDias > 0
        ? (a.item.valorAtual / a.item.durabilidadeDias) * 30
        : 0;
    return acc + Math.max(porKm, porTempo);
  }, 0);

  return {
    scoreGeralPct,
    totalItens: avaliados.length,
    qtdVencidos,
    qtdAtencao,
    qtdSaudaveis,
    custoProximasTrocas,
    reservaMensalSugerida,
    itensOrdenados: avaliados,
  };
}

export async function registrarTrocaOuPagamento(params: {
  veiculo: Veiculo;
  item: ItemCusto;
  valorPago: number;
  kmTroca: number;
  dataTrocaMs: number;
  observacao: string;
  abaterDoCofrinho: boolean;
  atualizarPrecoReferencia: boolean;
}): Promise<void> {
  const {
    veiculo,
    item,
    valorPago,
    kmTroca,
    dataTrocaMs,
    observacao,
    abaterDoCofrinho,
    atualizarPrecoReferencia,
  } = params;

  const valorAbatido = abaterDoCofrinho
    ? Math.min(veiculo.saldoCofrinho, valorPago)
    : 0;

  // 1. Grava no histórico real de trocas
  expoDb.runSync(
    `INSERT INTO historico_trocas
      (id, veiculo_id, item_id, nome_item, categoria, valor_pago, km_troca, data_troca, observacao, descontado_cofrinho)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Crypto.randomUUID(),
      veiculo.id,
      item.id,
      item.nome,
      item.categoria,
      valorPago,
      kmTroca,
      dataTrocaMs,
      observacao.trim(),
      valorAbatido,
    ]
  );

  // 2. Zera o desgaste do item (atualiza última troca e opcionalmente o preço base)
  await db
    .update(itensCusto)
    .set({
      kmUltimaTroca: kmTroca,
      dataUltimaTroca: dataTrocaMs,
      valorAtual: atualizarPrecoReferencia ? valorPago : item.valorAtual,
    })
    .where(eq(itensCusto.id, item.id));

  // 3. Atualiza hodômetro (se a troca foi em KM maior) e/ou saldo do cofrinho
  const novoHodometro = Math.max(veiculo.hodometroAtual, kmTroca);
  const novoSaldoCofrinho = Math.max(0, veiculo.saldoCofrinho - valorAbatido);

  if (
    novoHodometro !== veiculo.hodometroAtual ||
    novoSaldoCofrinho !== veiculo.saldoCofrinho
  ) {
    await db
      .update(veiculos)
      .set({
        hodometroAtual: novoHodometro,
        saldoCofrinho: novoSaldoCofrinho,
        atualizadoEm: Date.now(),
      })
      .where(eq(veiculos.id, veiculo.id));
  }

  // 4. Registra extrato no cofrinho se houve abatimento
  if (valorAbatido > 0) {
    expoDb.runSync(
      `INSERT INTO movimentacoes_cofrinho
        (id, veiculo_id, tipo, valor, descricao, data_movimentacao)
       VALUES (?, ?, 'RESGATE', ?, ?, ?)`,
      [
        Crypto.randomUUID(),
        veiculo.id,
        valorAbatido,
        `Troca/Renovação: ${item.nome}`,
        Date.now(),
      ]
    );
  }
}

export async function registrarMovimentacaoCofrinho(params: {
  veiculo: Veiculo;
  tipo: "APORTE" | "RESGATE";
  valor: number;
  descricao: string;
}): Promise<void> {
  const { veiculo, tipo, valor, descricao } = params;
  const valorSeguro = Math.max(0, valor);
  if (valorSeguro <= 0) return;

  const novoSaldo =
    tipo === "APORTE"
      ? veiculo.saldoCofrinho + valorSeguro
      : Math.max(0, veiculo.saldoCofrinho - valorSeguro);

  expoDb.runSync(
    `INSERT INTO movimentacoes_cofrinho
      (id, veiculo_id, tipo, valor, descricao, data_movimentacao)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      Crypto.randomUUID(),
      veiculo.id,
      tipo,
      valorSeguro,
      descricao.trim() ||
        (tipo === "APORTE" ? "Reserva para manutenção" : "Retirada manual"),
      Date.now(),
    ]
  );

  await db
    .update(veiculos)
    .set({
      saldoCofrinho: novoSaldo,
      atualizadoEm: Date.now(),
    })
    .where(eq(veiculos.id, veiculo.id));
}

export function listarMovimentacoesCofrinho(
  veiculoId: string
): MovimentacaoCofrinho[] {
  const rows = expoDb.getAllSync<{
    id: string;
    veiculo_id: string;
    tipo: "APORTE" | "RESGATE";
    valor: number;
    descricao: string;
    data_movimentacao: number;
  }>(
    `SELECT id, veiculo_id, tipo, valor, descricao, data_movimentacao
     FROM movimentacoes_cofrinho
     WHERE veiculo_id = ?
     ORDER BY data_movimentacao DESC
     LIMIT 40`,
    [veiculoId]
  );

  return rows.map((r) => ({
    id: r.id,
    veiculoId: r.veiculo_id,
    tipo: r.tipo,
    valor: r.valor,
    descricao: r.descricao,
    dataMovimentacao: r.data_movimentacao,
  }));
}

export function listarHistoricoTrocas(
  veiculoId: string
): RegistroHistoricoTroca[] {
  const rows = expoDb.getAllSync<{
    id: string;
    veiculo_id: string;
    item_id: string | null;
    nome_item: string;
    categoria: CategoriaCusto;
    valor_pago: number;
    km_troca: number;
    data_troca: number;
    observacao: string;
    descontado_cofrinho: number;
  }>(
    `SELECT id, veiculo_id, item_id, nome_item, categoria, valor_pago, km_troca, data_troca, observacao, descontado_cofrinho
     FROM historico_trocas
     WHERE veiculo_id = ?
     ORDER BY data_troca DESC, km_troca DESC`,
    [veiculoId]
  );

  return rows.map((r) => ({
    id: r.id,
    veiculoId: r.veiculo_id,
    itemId: r.item_id,
    nomeItem: r.nome_item,
    categoria: r.categoria,
    valorPago: r.valor_pago,
    kmTroca: r.km_troca,
    dataTroca: r.data_troca,
    observacao: r.observacao,
    descontadoCofrinho: r.descontado_cofrinho,
  }));
}

export function excluirRegistroHistorico(registroId: string): void {
  expoDb.runSync("DELETE FROM historico_trocas WHERE id = ?", [registroId]);
}
