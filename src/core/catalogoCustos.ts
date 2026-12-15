export type CategoriaCusto =
  | "MANUTENCAO"
  | "COMBUSTIVEL"
  | "DOCUMENTACAO"
  | "CUSTOS_FIXOS"
  | "OUTROS";

export type TipoVeiculo = "CARRO" | "MOTO" | "CAMINHAO";

export type PeriodicidadeTipo =
  | "DIARIO"
  | "SEMANAL"
  | "MENSAL"
  | "TRIMESTRAL"
  | "SEMESTRAL"
  | "ANUAL"
  | "PERSONALIZADO_DIAS";

export interface ItemCatalogo {
  idItem: string;
  nome: string;
  categoria: CategoriaCusto;
  sugestaoDurabilidadeKm?: number;
  sugestaoPeriodicidade?: PeriodicidadeTipo;
  sugestaoDurabilidadeDias?: number;
  aplicavelA: TipoVeiculo[];
}

export const PERIODICIDADES_OPCOES: {
  tipo: PeriodicidadeTipo;
  label: string;
  diasPadrao: number;
}[] = [
  { tipo: "DIARIO", label: "Diário (1 dia)", diasPadrao: 1 },
  { tipo: "SEMANAL", label: "Semanal (7 dias)", diasPadrao: 7 },
  { tipo: "MENSAL", label: "Mensal (30 dias)", diasPadrao: 30 },
  { tipo: "TRIMESTRAL", label: "Trimestral (90 dias)", diasPadrao: 90 },
  { tipo: "SEMESTRAL", label: "Semestral (180 dias)", diasPadrao: 180 },
  { tipo: "ANUAL", label: "Anual (365 dias)", diasPadrao: 365 },
  {
    tipo: "PERSONALIZADO_DIAS",
    label: "Personalizado (N dias)",
    diasPadrao: 45,
  },
];

export function converterPeriodicidadeParaDias(
  tipo: PeriodicidadeTipo | null,
  diasPersonalizados?: number | null
): number | null {
  if (!tipo) return null;
  if (tipo === "PERSONALIZADO_DIAS") {
    return diasPersonalizados && diasPersonalizados > 0
      ? diasPersonalizados
      : null;
  }
  const encontrada = PERIODICIDADES_OPCOES.find((p) => p.tipo === tipo);
  return encontrada ? encontrada.diasPadrao : null;
}

export function formatarPeriodicidadeLabel(
  tipo: string | null,
  dias: number | null
): string {
  if (!dias || dias <= 0) return "";
  switch (tipo) {
    case "DIARIO":
      return "Diário (1 dia)";
    case "SEMANAL":
      return "Semanal (7 dias)";
    case "MENSAL":
      return "Mensal (30 dias)";
    case "TRIMESTRAL":
      return "Trimestral (90 dias)";
    case "SEMESTRAL":
      return "Semestral (180 dias)";
    case "ANUAL":
      return "Anual (365 dias)";
    default:
      return `A cada ${dias} ${dias === 1 ? "dia" : "dias"}`;
  }
}

export function formatarNomeCategoria(categoria: string): string {
  switch (categoria) {
    case "MANUTENCAO":
      return "Manutenção & Peças";
    case "COMBUSTIVEL":
      return "Combustível & Fluidos";
    case "DOCUMENTACAO":
      return "Documentação & Impostos";
    case "CUSTOS_FIXOS":
      return "Custos Fixos & Seguros";
    case "OUTROS":
      return "Outros Custos";
    default:
      return categoria;
  }
}

export const CATALOGO_MESTRE: ItemCatalogo[] = [
  // Combustível e Fluidos
  {
    idItem: "combustivel",
    nome: "Combustível (Gasolina/Etanol/Diesel)",
    categoria: "COMBUSTIVEL",
    sugestaoDurabilidadeKm: 10,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "arla_32",
    nome: "Arla 32",
    categoria: "COMBUSTIVEL",
    sugestaoDurabilidadeKm: 1000,
    aplicavelA: ["CAMINHAO"],
  },

  // Manutenção Preventiva
  {
    idItem: "pneu_carro",
    nome: "Jogo de Pneus",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 40000,
    aplicavelA: ["CARRO"],
  },
  {
    idItem: "pneu_moto",
    nome: "Par de Pneus",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 15000,
    aplicavelA: ["MOTO"],
  },
  {
    idItem: "pneu_caminhao",
    nome: "Jogo de Pneus",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 60000,
    aplicavelA: ["CAMINHAO"],
  },
  {
    idItem: "oleo_motor",
    nome: "Óleo do Motor",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 10000,
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "filtro_oleo",
    nome: "Filtro de Óleo",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 10000,
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "filtro_combustivel",
    nome: "Filtro de Combustível",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 15000,
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "filtro_ar",
    nome: "Filtro de Ar do Motor",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 20000,
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "filtro_cabine",
    nome: "Filtro de Cabine (Ar-Condicionado)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 15000,
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "CAMINHAO"],
  },
  {
    idItem: "revisao",
    nome: "Revisão Periódica",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 10000,
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "amortecedores",
    nome: "Amortecedores",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 80000,
    aplicavelA: ["MOTO", "CARRO", "CAMINHAO"],
  },
  {
    idItem: "alinhamento_balanceamento",
    nome: "Alinhamento e Balanceamento",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 10000,
    sugestaoPeriodicidade: "SEMESTRAL",
    sugestaoDurabilidadeDias: 180,
    aplicavelA: ["CARRO", "CAMINHAO"],
  },
  {
    idItem: "pastilha_freio",
    nome: "Pastilhas de Freio",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 25000,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "bateria",
    nome: "Bateria",
    categoria: "MANUTENCAO",
    sugestaoPeriodicidade: "PERSONALIZADO_DIAS",
    sugestaoDurabilidadeDias: 730,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "fluido_freio",
    nome: "Troca do Fluido de Freio",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 40000,
    sugestaoPeriodicidade: "PERSONALIZADO_DIAS",
    sugestaoDurabilidadeDias: 730,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "velas_ignicao",
    nome: "Velas de Ignição",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 40000,
    aplicavelA: ["CARRO", "MOTO"],
  },
  {
    idItem: "cabos_vela",
    nome: "Cabos de Vela",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 60000,
    aplicavelA: ["CARRO"],
  },
  {
    idItem: "disco_freio",
    nome: "Discos de Freio",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 50000,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "aditivo_radiador",
    nome: "Aditivo do Radiador (Arrefecimento)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 30000,
    sugestaoPeriodicidade: "PERSONALIZADO_DIAS",
    sugestaoDurabilidadeDias: 730,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },

  // Manutenção Mecânica Pesada
  {
    idItem: "correia_dentada",
    nome: "Correia Dentada e Tensor",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 60000,
    aplicavelA: ["CARRO"],
  },
  {
    idItem: "correia_polyv",
    nome: "Correia do Alternador (Poly-V)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 60000,
    aplicavelA: ["CARRO", "CAMINHAO"],
  },
  {
    idItem: "oleo_cambio_manual",
    nome: "Óleo de Câmbio (Manual)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 80000,
    aplicavelA: ["CARRO", "CAMINHAO"],
  },
  {
    idItem: "oleo_cambio_auto",
    nome: "Óleo de Câmbio (Automático)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 60000,
    aplicavelA: ["CARRO", "CAMINHAO"],
  },
  {
    idItem: "kit_cabos",
    nome: "Kit dos Cabos (Embreagem/Acelerador)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 100000,
    aplicavelA: ["CARRO", "CAMINHAO", "MOTO"],
  },

  // Específicos Moto
  {
    idItem: "kit_relacao",
    nome: "Kit Relação (Coroa/Corrente/Pinhão)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 20000,
    aplicavelA: ["MOTO"],
  },
  {
    idItem: "oleo_bengala",
    nome: "Óleo da Bengala",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 24000,
    aplicavelA: ["MOTO"],
  },

  // Específicos Caminhão
  {
    idItem: "lonas_freio",
    nome: "Lonas e Tambores de Freio",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 60000,
    aplicavelA: ["CAMINHAO"],
  },
  {
    idItem: "filtro_secador",
    nome: "Filtro Secador de Ar (Freios)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 80000,
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CAMINHAO"],
  },
  {
    idItem: "bolsas_suspensao",
    nome: "Bolsas de Ar (Suspensão)",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 150000,
    aplicavelA: ["CAMINHAO"],
  },
  {
    idItem: "oleo_diferencial",
    nome: "Óleo do Diferencial",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 80000,
    aplicavelA: ["CAMINHAO"],
  },
  {
    idItem: "graxa_chassi",
    nome: "Lubrificação / Graxa no Chassi",
    categoria: "MANUTENCAO",
    sugestaoDurabilidadeKm: 10000,
    sugestaoPeriodicidade: "TRIMESTRAL",
    sugestaoDurabilidadeDias: 90,
    aplicavelA: ["CAMINHAO"],
  },

  // Documentação e Burocracia
  {
    idItem: "ipva",
    nome: "IPVA",
    categoria: "DOCUMENTACAO",
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "licenciamento",
    nome: "Licenciamento Anual",
    categoria: "DOCUMENTACAO",
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "tacografo",
    nome: "Aferição do Tacógrafo",
    categoria: "DOCUMENTACAO",
    sugestaoPeriodicidade: "PERSONALIZADO_DIAS",
    sugestaoDurabilidadeDias: 730,
    aplicavelA: ["CAMINHAO"],
  },
  {
    idItem: "antt",
    nome: "Renovação ANTT",
    categoria: "DOCUMENTACAO",
    sugestaoPeriodicidade: "PERSONALIZADO_DIAS",
    sugestaoDurabilidadeDias: 1825,
    aplicavelA: ["CAMINHAO"],
  },

  // Custos Fixos e Outros
  {
    idItem: "seguro",
    nome: "Seguro Auto / Proteção Veicular",
    categoria: "CUSTOS_FIXOS",
    sugestaoPeriodicidade: "ANUAL",
    sugestaoDurabilidadeDias: 365,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "seguro_carga",
    nome: "Seguro de Carga / RCTR-C",
    categoria: "CUSTOS_FIXOS",
    sugestaoPeriodicidade: "MENSAL",
    sugestaoDurabilidadeDias: 30,
    aplicavelA: ["CAMINHAO"],
  },
  {
    idItem: "financiamento",
    nome: "Parcela de Financiamento / Consórcio",
    categoria: "CUSTOS_FIXOS",
    sugestaoPeriodicidade: "MENSAL",
    sugestaoDurabilidadeDias: 30,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "rastreador",
    nome: "Mensalidade do Rastreador",
    categoria: "OUTROS",
    sugestaoPeriodicidade: "MENSAL",
    sugestaoDurabilidadeDias: 30,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "pedagio_tag",
    nome: "Mensalidade Tag de Pedágio",
    categoria: "OUTROS",
    sugestaoPeriodicidade: "MENSAL",
    sugestaoDurabilidadeDias: 30,
    aplicavelA: ["CARRO", "CAMINHAO"],
  },
  {
    idItem: "lavagem",
    nome: "Lavagem / Estética Veicular",
    categoria: "OUTROS",
    sugestaoPeriodicidade: "MENSAL",
    sugestaoDurabilidadeDias: 30,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
  {
    idItem: "estacionamento",
    nome: "Mensalidade Estacionamento",
    categoria: "OUTROS",
    sugestaoPeriodicidade: "MENSAL",
    sugestaoDurabilidadeDias: 30,
    aplicavelA: ["CARRO", "MOTO", "CAMINHAO"],
  },
];