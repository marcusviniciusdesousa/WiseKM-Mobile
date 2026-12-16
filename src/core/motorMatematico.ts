import { ItemCusto } from "../db/schema";
import { CategoriaCusto } from "./catalogoCustos";

export type PeriodoSimulacao =
  | "DIARIO"
  | "SEMANAL"
  | "MENSAL"
  | "ANUAL"
  | "PERSONALIZADO";

export const PERIODOS_CONFIG: {
  id: PeriodoSimulacao;
  label: string;
  diasPadrao: number;
  sufixo: string;
}[] = [
  { id: "DIARIO", label: "Diário", diasPadrao: 1, sufixo: "/dia" },
  { id: "SEMANAL", label: "Semanal", diasPadrao: 7, sufixo: "/sem" },
  { id: "MENSAL", label: "Mensal", diasPadrao: 30, sufixo: "/mês" },
  { id: "ANUAL", label: "Anual", diasPadrao: 365, sufixo: "/ano" },
  { id: "PERSONALIZADO", label: "Período", diasPadrao: 15, sufixo: "" },
];

export interface DetalheItemCalculado {
  id: string;
  nome: string;
  categoria: CategoriaCusto;
  valorAtual: number;
  durabilidadeKm: number | null;
  durabilidadeDias: number | null;
  custoPorKmPuro: number;
  custoFixoNoPeriodo: number;
  custoTotalNoPeriodo: number;
  criterioDominante: "KM" | "TEMPO" | "HIBRIDO_KM" | "HIBRIDO_TEMPO";
}

export interface ResumoCategoria {
  categoria: CategoriaCusto;
  totalPorKmPuro: number;
  totalFixoNoPeriodo: number;
  totalNoPeriodo: number;
  percentual: number;
  itens: DetalheItemCalculado[];
}

export interface ResultadoAnalise {
  diasPeriodo: number;
  kmSimuladoPeriodo: number;
  kmEquivalenteMensal: number;
  custoVariavelPorKm: number;
  custoFixoNoPeriodo: number;
  custoVariavelNoPeriodo: number;
  custoTotalNoPeriodo: number;
  custoEfetivoPorKm: number; // (Fixo + Variável) / KM rodado
  custoTotalMensalEquivalente: number;
  custoTotalAnualEquivalente: number;
  categorias: ResumoCategoria[];
  alertaOrcamento: string | null;
}

/**
 * Calcula o custo de um único item para um dado volume de KM em D dias,
 * respeitando a regra híbrida ("o que vencer primeiro entre KM e Tempo").
 */
export function calcularCustoItemNoPeriodo(
  item: ItemCusto,
  kmNoPeriodo: number,
  diasNoPeriodo: number
): DetalheItemCalculado {
  const temKm = Boolean(item.durabilidadeKm && item.durabilidadeKm > 0);
  const temTempo = Boolean(item.durabilidadeDias && item.durabilidadeDias > 0);

  const kmSeguros = Math.max(0, kmNoPeriodo);
  const diasSeguros = Math.max(1, diasNoPeriodo);

  const ciclosKm = temKm ? kmSeguros / item.durabilidadeKm! : 0;
  const ciclosTempo = temTempo ? diasSeguros / item.durabilidadeDias! : 0;

  let custoPorKmPuro = 0;
  let custoFixoNoPeriodo = 0;
  let custoTotalNoPeriodo = 0;
  let criterioDominante: DetalheItemCalculado["criterioDominante"] = "KM";

  if (temKm && !temTempo) {
    custoPorKmPuro = item.valorAtual / item.durabilidadeKm!;
    custoTotalNoPeriodo = item.valorAtual * ciclosKm;
    criterioDominante = "KM";
  } else if (!temKm && temTempo) {
    custoFixoNoPeriodo = item.valorAtual * ciclosTempo;
    custoTotalNoPeriodo = custoFixoNoPeriodo;
    criterioDominante = "TEMPO";
  } else if (temKm && temTempo) {
    // Regra Híbrida: vence o maior fator de desgaste no período
    const pisoTemporal = item.valorAtual * ciclosTempo;
    const custoPorUso = item.valorAtual * ciclosKm;

    custoFixoNoPeriodo = pisoTemporal;
    if (ciclosKm > ciclosTempo) {
      custoTotalNoPeriodo = custoPorUso;
      custoPorKmPuro = item.valorAtual / item.durabilidadeKm!;
      criterioDominante = "HIBRIDO_KM";
    } else {
      custoTotalNoPeriodo = pisoTemporal;
      custoPorKmPuro = 0;
      criterioDominante = "HIBRIDO_TEMPO";
    }
  }

  return {
    id: item.id,
    nome: item.nome,
    categoria: item.categoria as CategoriaCusto,
    valorAtual: item.valorAtual,
    durabilidadeKm: item.durabilidadeKm,
    durabilidadeDias: item.durabilidadeDias,
    custoPorKmPuro,
    custoFixoNoPeriodo,
    custoTotalNoPeriodo,
    criterioDominante,
  };
}

/**
 * Resolve quanto KM pode ser rodado dado um orçamento máximo (R$) em D dias.
 * Utiliza busca binária para suportar com exatidão itens puros e híbridos.
 */
function calcularKmPorOrcamento(
  custos: ItemCusto[],
  orcamento: number,
  diasNoPeriodo: number
): { kmAlcancavel: number; alerta: string | null } {
  const custoComZeroKm = custos.reduce(
    (acc, item) =>
      acc + calcularCustoItemNoPeriodo(item, 0, diasNoPeriodo).custoTotalNoPeriodo,
    0
  );

  if (orcamento < custoComZeroKm) {
    return {
      kmAlcancavel: 0,
      alerta:
        "O orçamento informado não cobre os custos fixos/temporais deste período.",
    };
  }

  // Verifica se existe algum item dependente de KM
  const temItemVariavel = custos.some(
    (c) => c.durabilidadeKm && c.durabilidadeKm > 0
  );
  if (!temItemVariavel) {
    return {
      kmAlcancavel: 0,
      alerta:
        "Cadastre combustível ou peças por KM para calcular a distância alcançável.",
    };
  }

  let baixo = 0;
  let alto = 100000;
  for (let i = 0; i < 45; i++) {
    const meio = (baixo + alto) / 2;
    const gastoMeio = custos.reduce(
      (acc, item) =>
        acc +
        calcularCustoItemNoPeriodo(item, meio, diasNoPeriodo)
          .custoTotalNoPeriodo,
      0
    );
    if (gastoMeio <= orcamento) {
      baixo = meio;
    } else {
      alto = meio;
    }
  }

  return { kmAlcancavel: baixo, alerta: null };
}

/**
 * Executa a análise financeira completa de um veículo para um período e rodagem/orçamento.
 */
export function calcularAnaliseFinanceira(params: {
  custos: ItemCusto[];
  diasPeriodo: number;
  kmInformadoPeriodo?: number | null;
  orcamentoInformadoPeriodo?: number | null;
}): ResultadoAnalise {
  const {
    custos,
    diasPeriodo,
    kmInformadoPeriodo,
    orcamentoInformadoPeriodo,
  } = params;

  const diasSeguros = Math.max(1, diasPeriodo);

  let kmFinal = 0;
  let alertaOrcamento: string | null = null;

  if (
    orcamentoInformadoPeriodo !== undefined &&
    orcamentoInformadoPeriodo !== null &&
    orcamentoInformadoPeriodo >= 0
  ) {
    const resOrcamento = calcularKmPorOrcamento(
      custos,
      orcamentoInformadoPeriodo,
      diasSeguros
    );
    kmFinal = resOrcamento.kmAlcancavel;
    alertaOrcamento = resOrcamento.alerta;
  } else {
    kmFinal = Math.max(0, kmInformadoPeriodo ?? 0);
  }

  const detalhes = custos.map((item) =>
    calcularCustoItemNoPeriodo(item, kmFinal, diasSeguros)
  );

  const custoFixoNoPeriodo = detalhes.reduce(
    (acc, d) => acc + d.custoFixoNoPeriodo,
    0
  );
  const custoTotalNoPeriodo = detalhes.reduce(
    (acc, d) => acc + d.custoTotalNoPeriodo,
    0
  );
  const custoVariavelNoPeriodo = Math.max(
    0,
    custoTotalNoPeriodo - custoFixoNoPeriodo
  );

  // Taxa variável marginal (R$/km) considerando a rodagem simulada
  const custoVariavelPorKm =
    kmFinal > 0
      ? custoVariavelNoPeriodo / kmFinal
      : custos.reduce(
          (acc, c) =>
            acc +
            (c.durabilidadeKm && c.durabilidadeKm > 0 && !c.durabilidadeDias
              ? c.valorAtual / c.durabilidadeKm
              : 0),
          0
        );

  const custoEfetivoPorKm =
    kmFinal > 0 ? custoTotalNoPeriodo / kmFinal : custoVariavelPorKm;

  const fatorMensal = 30 / diasSeguros;
  const kmEquivalenteMensal = kmFinal * fatorMensal;
  const custoTotalMensalEquivalente = custoTotalNoPeriodo * fatorMensal;
  const custoTotalAnualEquivalente = custoTotalNoPeriodo * (365 / diasSeguros);

  // Agrupamento por categoria
  const mapaCategorias = new Map<CategoriaCusto, ResumoCategoria>();

  detalhes.forEach((det) => {
    if (!mapaCategorias.has(det.categoria)) {
      mapaCategorias.set(det.categoria, {
        categoria: det.categoria,
        totalPorKmPuro: 0,
        totalFixoNoPeriodo: 0,
        totalNoPeriodo: 0,
        percentual: 0,
        itens: [],
      });
    }
    const grupo = mapaCategorias.get(det.categoria)!;
    grupo.totalPorKmPuro += det.custoPorKmPuro;
    grupo.totalFixoNoPeriodo += det.custoFixoNoPeriodo;
    grupo.totalNoPeriodo += det.custoTotalNoPeriodo;
    grupo.itens.push(det);
  });

  const categorias = Array.from(mapaCategorias.values())
    .map((g) => ({
      ...g,
      percentual:
        custoTotalNoPeriodo > 0
          ? (g.totalNoPeriodo / custoTotalNoPeriodo) * 100
          : 0,
    }))
    .sort((a, b) => b.totalNoPeriodo - a.totalNoPeriodo);

  return {
    diasPeriodo: diasSeguros,
    kmSimuladoPeriodo: kmFinal,
    kmEquivalenteMensal,
    custoVariavelPorKm,
    custoFixoNoPeriodo,
    custoVariavelNoPeriodo,
    custoTotalNoPeriodo,
    custoEfetivoPorKm,
    custoTotalMensalEquivalente,
    custoTotalAnualEquivalente,
    categorias,
    alertaOrcamento,
  };
}
