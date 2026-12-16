import { ItemCusto, Veiculo } from "../../db/schema";
import { calcularAnaliseFinanceira } from "../motorMatematico";
import { calcularResumoSaudeVeiculo } from "../saudePecas";

const VEICULO_BASE: Veiculo = {
  id: "v-1",
  apelido: "Carro Teste",
  tipo: "CARRO",
  perfilCusto: "POPULAR",
  codigoFipe: "001004-9",
  marca: "Fiat",
  modelo: "Uno Mille 1.0",
  ano: "2013 Gasolina",
  valorFipeAtual: 22000,
  hodometroAtual: 50000,
  kmMediaMensal: 1000,
  saldoCofrinho: 200,
  criadoEm: 1700000000000,
  atualizadoEm: 1700000000000,
};

function criarItem(parcial: Partial<ItemCusto>): ItemCusto {
  return {
    id: "item-1",
    veiculoId: "v-1",
    nome: "Item Genérico",
    categoria: "MANUTENCAO",
    valorAtual: 300,
    durabilidadeKm: 10000,
    periodicidadeTipo: null,
    durabilidadeDias: null,
    kmUltimaTroca: 45000,
    dataUltimaTroca: Date.now() - 30 * 24 * 60 * 60 * 1000,
    notificar: 1,
    origemDado: "MANUAL",
    ...parcial,
  };
}

describe("Motor Matemático & Saúde Preventiva — WiseKM Mobile 2.0", () => {
  test("calcula corretamente custo variável por KM e rateio temporal fixo", () => {
    const custos: ItemCusto[] = [
      // R$ 300 / 10.000 km = R$ 0,03/km
      criarItem({
        id: "oleo",
        nome: "Óleo + Filtro",
        valorAtual: 300,
        durabilidadeKm: 10000,
      }),
      // R$ 365 / 365 dias = R$ 1,00/dia -> R$ 30,00 em 30 dias
      criarItem({
        id: "ipva",
        nome: "IPVA",
        categoria: "DOCUMENTACAO",
        valorAtual: 365,
        durabilidadeKm: null,
        periodicidadeTipo: "ANUAL",
        durabilidadeDias: 365,
      }),
    ];

    const res = calcularAnaliseFinanceira({
      custos,
      diasPeriodo: 30,
      kmInformadoPeriodo: 1000,
    });

    expect(res.custoVariavelPorKm).toBeCloseTo(0.03, 4);
    expect(res.custoVariavelNoPeriodo).toBeCloseTo(30, 2);
    expect(res.custoFixoNoPeriodo).toBeCloseTo(30, 2);
    expect(res.custoTotalNoPeriodo).toBeCloseTo(60, 2);
  });

  test("identifica desgaste e criticidade na saúde das peças", () => {
    const agora = Date.now();
    const custos: ItemCusto[] = [
      // 9.000 km rodados de 10.000 km -> 90% desgastado (10% útil -> ATENCAO)
      criarItem({
        id: "pastilha",
        nome: "Pastilha de Freio",
        valorAtual: 200,
        durabilidadeKm: 10000,
        kmUltimaTroca: 41000,
        dataUltimaTroca: agora,
      }),
      // 11.000 km rodados de 10.000 km -> VENCIDO
      criarItem({
        id: "filtro",
        nome: "Filtro de Ar",
        valorAtual: 80,
        durabilidadeKm: 10000,
        kmUltimaTroca: 39000,
        dataUltimaTroca: agora,
      }),
    ];

    const saude = calcularResumoSaudeVeiculo(custos, VEICULO_BASE);

    expect(saude.qtdVencidos).toBe(1);
    expect(saude.qtdAtencao).toBe(1);
    expect(saude.custoProximasTrocas).toBe(280);
  });
});
