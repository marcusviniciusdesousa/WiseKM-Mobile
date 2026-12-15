import { CategoriaCusto, PeriodicidadeTipo } from "./catalogoCustos";

export interface ItemTemplate {
  nome: string;
  categoria: CategoriaCusto;
  valorAtual: number;
  durabilidadeKm: number | null;
  periodicidadeTipo: PeriodicidadeTipo | null;
  durabilidadeDias: number | null;
}

export interface PerfilTemplate {
  id: string;
  titulo: string;
  subtitulo: string;
  itens: ItemTemplate[];
}

export function obterPerfisDisponiveis(
  valorFipe: number
): PerfilTemplate[] {
  const fipeBase = valorFipe > 0 ? valorFipe : 45000;
  const ipvaCarro = Math.round(fipeBase * 0.04);
  const ipvaMoto = Math.round(fipeBase * 0.02);

  return [
    {
      id: "POPULAR",
      titulo: "Carro Popular / Baixo Custo",
      subtitulo: "Hatchs e sedans 1.0 a 1.6 (Onix, Gol, HB20, Argo, Uno)",
      itens: [
        { nome: "Combustível (1 Tanque Médio)", categoria: "COMBUSTIVEL", valorAtual: 260, durabilidadeKm: 520, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Óleo do Motor + Filtro", categoria: "MANUTENCAO", valorAtual: 240, durabilidadeKm: 10000, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Jogo de 4 Pneus (Aro 14/15)", categoria: "MANUTENCAO", valorAtual: 1400, durabilidadeKm: 45000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Pastilhas de Freio Dianteiras", categoria: "MANUTENCAO", valorAtual: 180, durabilidadeKm: 30000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Alinhamento e Balanceamento", categoria: "MANUTENCAO", valorAtual: 120, durabilidadeKm: 10000, periodicidadeTipo: "SEMESTRAL", durabilidadeDias: 180 },
        { nome: "Filtros (Ar, Combustível e Cabine)", categoria: "MANUTENCAO", valorAtual: 150, durabilidadeKm: 15000, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Kit Correia Dentada e Tensor", categoria: "MANUTENCAO", valorAtual: 550, durabilidadeKm: 60000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Bateria 60Ah", categoria: "MANUTENCAO", valorAtual: 420, durabilidadeKm: null, periodicidadeTipo: "PERSONALIZADO_DIAS", durabilidadeDias: 730 },
        { nome: "IPVA Anual", categoria: "DOCUMENTACAO", valorAtual: ipvaCarro, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Licenciamento Anual", categoria: "DOCUMENTACAO", valorAtual: 165, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Seguro / Proteção Veicular", categoria: "CUSTOS_FIXOS", valorAtual: 2100, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
      ],
    },
    {
      id: "MEDIO",
      titulo: "Carro Médio Custo / SUV Compacto",
      subtitulo: "Corolla, Civic, Tracker, Creta, Nivus, Compass",
      itens: [
        { nome: "Combustível (1 Tanque Médio)", categoria: "COMBUSTIVEL", valorAtual: 310, durabilidadeKm: 500, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Óleo Sintético + Filtro", categoria: "MANUTENCAO", valorAtual: 380, durabilidadeKm: 10000, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Jogo de 4 Pneus (Aro 16/17)", categoria: "MANUTENCAO", valorAtual: 2400, durabilidadeKm: 45000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Pastilhas de Freio (Diant./Tras.)", categoria: "MANUTENCAO", valorAtual: 420, durabilidadeKm: 30000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Alinhamento e Balanceamento", categoria: "MANUTENCAO", valorAtual: 160, durabilidadeKm: 10000, periodicidadeTipo: "SEMESTRAL", durabilidadeDias: 180 },
        { nome: "Filtros (Ar, Combustível e Cabine)", categoria: "MANUTENCAO", valorAtual: 230, durabilidadeKm: 15000, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Fluido de Câmbio Automático", categoria: "MANUTENCAO", valorAtual: 950, durabilidadeKm: 60000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Bateria 60Ah/70Ah", categoria: "MANUTENCAO", valorAtual: 580, durabilidadeKm: null, periodicidadeTipo: "PERSONALIZADO_DIAS", durabilidadeDias: 730 },
        { nome: "IPVA Anual", categoria: "DOCUMENTACAO", valorAtual: ipvaCarro, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Licenciamento Anual", categoria: "DOCUMENTACAO", valorAtual: 165, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Seguro Auto Completo", categoria: "CUSTOS_FIXOS", valorAtual: 3400, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
      ],
    },
    {
      id: "ALTO_CUSTO",
      titulo: "Alto Custo / Importado / Premium",
      subtitulo: "BMW, Audi, Mercedes, SUVs grandes e esportivos",
      itens: [
        { nome: "Combustível (Gasolina Aditivada/Podium)", categoria: "COMBUSTIVEL", valorAtual: 390, durabilidadeKm: 480, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Óleo Sintético Premium + Filtro", categoria: "MANUTENCAO", valorAtual: 780, durabilidadeKm: 10000, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Jogo de 4 Pneus (Aro 18/19 RunFlat)", categoria: "MANUTENCAO", valorAtual: 4800, durabilidadeKm: 35000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Pastilhas e Sensores de Freio", categoria: "MANUTENCAO", valorAtual: 1200, durabilidadeKm: 25000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Alinhamento 3D e Balanceamento", categoria: "MANUTENCAO", valorAtual: 260, durabilidadeKm: 10000, periodicidadeTipo: "SEMESTRAL", durabilidadeDias: 180 },
        { nome: "Bateria AGM", categoria: "MANUTENCAO", valorAtual: 1450, durabilidadeKm: null, periodicidadeTipo: "PERSONALIZADO_DIAS", durabilidadeDias: 900 },
        { nome: "IPVA Anual", categoria: "DOCUMENTACAO", valorAtual: ipvaCarro, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Licenciamento Anual", categoria: "DOCUMENTACAO", valorAtual: 165, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Seguro Auto Premium", categoria: "CUSTOS_FIXOS", valorAtual: 6500, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
      ],
    },
    {
      id: "MOTO_BAIXA",
      titulo: "Moto Baixa Cilindrada (125cc–300cc)",
      subtitulo: "CG 160, Factor, Fazer 250, Bros — ideal para entregas/dia a dia",
      itens: [
        { nome: "Combustível (Tanque 14L)", categoria: "COMBUSTIVEL", valorAtual: 85, durabilidadeKm: 490, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Óleo do Motor (1L)", categoria: "MANUTENCAO", valorAtual: 45, durabilidadeKm: 2500, periodicidadeTipo: "TRIMESTRAL", durabilidadeDias: 90 },
        { nome: "Kit Relação (Coroa, Corrente e Pinhão)", categoria: "MANUTENCAO", valorAtual: 160, durabilidadeKm: 18000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Par de Pneus (Dianteiro + Traseiro)", categoria: "MANUTENCAO", valorAtual: 480, durabilidadeKm: 16000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Pastilhas / Lonas de Freio", categoria: "MANUTENCAO", valorAtual: 65, durabilidadeKm: 12000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Bateria 5Ah/7Ah", categoria: "MANUTENCAO", valorAtual: 180, durabilidadeKm: null, periodicidadeTipo: "PERSONALIZADO_DIAS", durabilidadeDias: 730 },
        { nome: "IPVA Moto Anual", categoria: "DOCUMENTACAO", valorAtual: ipvaMoto, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Licenciamento Anual", categoria: "DOCUMENTACAO", valorAtual: 165, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Seguro / Rastreador Moto", categoria: "CUSTOS_FIXOS", valorAtual: 960, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
      ],
    },
    {
      id: "MOTO_ALTA",
      titulo: "Moto Média / Alta Cilindrada (500cc+)",
      subtitulo: "CB 500, MT-07, Tiger, GS, Hornet",
      itens: [
        { nome: "Combustível (Tanque 17L)", categoria: "COMBUSTIVEL", valorAtual: 105, durabilidadeKm: 340, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Óleo Sintético + Filtro de Óleo", categoria: "MANUTENCAO", valorAtual: 260, durabilidadeKm: 5000, periodicidadeTipo: "SEMESTRAL", durabilidadeDias: 180 },
        { nome: "Par de Pneus Radiais", categoria: "MANUTENCAO", valorAtual: 1650, durabilidadeKm: 14000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Kit Relação Reforçado (Retentor)", categoria: "MANUTENCAO", valorAtual: 680, durabilidadeKm: 25000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Pastilhas de Freio Sintetizadas", categoria: "MANUTENCAO", valorAtual: 340, durabilidadeKm: 18000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "IPVA Moto Anual", categoria: "DOCUMENTACAO", valorAtual: ipvaMoto, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Licenciamento Anual", categoria: "DOCUMENTACAO", valorAtual: 165, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Seguro Completo Moto", categoria: "CUSTOS_FIXOS", valorAtual: 2800, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
      ],
    },
    {
      id: "UTILITARIO",
      titulo: "Utilitário / Picape / Trabalho Pesado",
      subtitulo: "Fiorino, Strada, Saveiro, Hilux, HR, Ducato",
      itens: [
        { nome: "Combustível (1 Tanque Completo)", categoria: "COMBUSTIVEL", valorAtual: 340, durabilidadeKm: 540, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Óleo do Motor + Filtros", categoria: "MANUTENCAO", valorAtual: 360, durabilidadeKm: 10000, periodicidadeTipo: "SEMESTRAL", durabilidadeDias: 180 },
        { nome: "Jogo de 4 Pneus de Carga", categoria: "MANUTENCAO", valorAtual: 2200, durabilidadeKm: 50000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Pastilhas e Discos de Freio", categoria: "MANUTENCAO", valorAtual: 490, durabilidadeKm: 25000, periodicidadeTipo: null, durabilidadeDias: null },
        { nome: "Alinhamento e Balanceamento", categoria: "MANUTENCAO", valorAtual: 150, durabilidadeKm: 10000, periodicidadeTipo: "TRIMESTRAL", durabilidadeDias: 90 },
        { nome: "IPVA Anual", categoria: "DOCUMENTACAO", valorAtual: ipvaCarro, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Licenciamento Anual", categoria: "DOCUMENTACAO", valorAtual: 165, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
        { nome: "Seguro Comercial / Proteção", categoria: "CUSTOS_FIXOS", valorAtual: 3200, durabilidadeKm: null, periodicidadeTipo: "ANUAL", durabilidadeDias: 365 },
      ],
    },
  ];
}