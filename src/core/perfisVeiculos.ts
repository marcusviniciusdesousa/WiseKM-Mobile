import type { TipoVeiculoApp } from "../services/fipe";

export type PerfilCustoTipo =
  | "POPULAR"
  | "MEDIO"
  | "ALTO_CUSTO"
  | "UTILITARIO"
  | "PERSONALIZADO";

export type TipoCambio = "MANUAL" | "AUTOMATICO" | "CVT" | "AUTOMATIZADO";

export type TipoMotorizacao =
  | "FLEX"
  | "GASOLINA"
  | "ETANOL"
  | "DIESEL"
  | "HIBRIDO"
  | "ELETRICO";

export interface OpcaoTecnica<T extends string> {
  id: T;
  titulo: string;
  descricao: string;
}

export const OPCOES_CAMBIO: OpcaoTecnica<TipoCambio>[] = [
  {
    id: "MANUAL",
    titulo: "Manual",
    descricao: "Embreagem e troca mecânica de marchas",
  },
  {
    id: "AUTOMATICO",
    titulo: "Automático",
    descricao: "Conversor de torque ou dupla embreagem (fluido específico)",
  },
  {
    id: "CVT",
    titulo: "CVT",
    descricao: "Transmissão contínua com fluido próprio",
  },
  {
    id: "AUTOMATIZADO",
    titulo: "Automatizado",
    descricao: "Caixa mecânica acionada por atuadores eletrônicos",
  },
];

export const OPCOES_MOTORIZACAO: OpcaoTecnica<TipoMotorizacao>[] = [
  {
    id: "FLEX",
    titulo: "Flex",
    descricao: "Gasolina e etanol",
  },
  {
    id: "GASOLINA",
    titulo: "Gasolina",
    descricao: "Somente gasolina",
  },
  {
    id: "ETANOL",
    titulo: "Etanol",
    descricao: "Somente etanol",
  },
  {
    id: "DIESEL",
    titulo: "Diesel",
    descricao: "Motor ciclo diesel",
  },
  {
    id: "HIBRIDO",
    titulo: "Híbrido",
    descricao: "Combinação de combustão e elétrico",
  },
  {
    id: "ELETRICO",
    titulo: "Elétrico",
    descricao: "100% elétrico (sem óleo de motor nem velas)",
  },
];

export const PERFIS_POR_TIPO: Record<
  TipoVeiculoApp,
  OpcaoTecnica<PerfilCustoTipo>[]
> = {
  CARRO: [
    {
      id: "POPULAR",
      titulo: "Carro Popular",
      descricao: "Compactos econômicos com peças acessíveis e revisão simples",
    },
    {
      id: "MEDIO",
      titulo: "Intermediário / SUV",
      descricao: "Sedans médios, hatches completos e SUVs urbanos",
    },
    {
      id: "ALTO_CUSTO",
      titulo: "Premium / Importado",
      descricao: "Componentes importados, seguro elevado e oficina especializada",
    },
    {
      id: "UTILITARIO",
      titulo: "Utilitário / App",
      descricao: "Picapes, furgões ou uso profissional intenso",
    },
  ],
  MOTO: [
    {
      id: "POPULAR",
      titulo: "Moto Urbana",
      descricao: "Baixa cilindrada (até 160cc), baixo consumo e peça barata",
    },
    {
      id: "MEDIO",
      titulo: "Moto Intermediária",
      descricao: "De 200cc a 500cc para uso misto cidade e rodovia",
    },
    {
      id: "ALTO_CUSTO",
      titulo: "Alta Cilindrada",
      descricao: "Acima de 500cc ou importadas, pneus e revisões mais altos",
    },
    {
      id: "UTILITARIO",
      titulo: "Moto de Entrega / Trabalho",
      descricao: "Uso diário pesado com desgaste rápido de relação e freio",
    },
  ],
  CAMINHAO: [
    {
      id: "POPULAR",
      titulo: "VUC / Leve Urbano",
      descricao: "Entrega urbana de carga com custo moderado",
    },
    {
      id: "MEDIO",
      titulo: "Médio / Toco",
      descricao: "Rotas regionais, pneus maiores e manutenção intermediária",
    },
    {
      id: "ALTO_CUSTO",
      titulo: "Pesado / Extrapesado",
      descricao: "Cavalos mecânicos e longas rotas com revisões complexas",
    },
    {
      id: "UTILITARIO",
      titulo: "Operação Severa / Frota",
      descricao: "Carga máxima contínua ou estrada de terra",
    },
  ],
};

export function inferirMotorizacaoPeloTexto(texto: string): TipoMotorizacao {
  const norm = texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (norm.includes("eletr")) return "ELETRICO";
  if (norm.includes("hibrid")) return "HIBRIDO";
  if (norm.includes("diesel")) return "DIESEL";
  if (
    norm.includes("flex") ||
    (norm.includes("gasolina") &&
      (norm.includes("etanol") || norm.includes("alcool")))
  ) {
    return "FLEX";
  }
  if (norm.includes("etanol") || norm.includes("alcool")) return "ETANOL";
  return "GASOLINA";
}

export function obterLabelCambio(valor?: string | null): string {
  return OPCOES_CAMBIO.find((o) => o.id === valor)?.titulo ?? "Manual";
}

export function obterLabelMotorizacao(valor?: string | null): string {
  return OPCOES_MOTORIZACAO.find((o) => o.id === valor)?.titulo ?? "Flex";
}
