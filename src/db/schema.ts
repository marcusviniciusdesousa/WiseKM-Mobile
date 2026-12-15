import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// 1. VEÍCULOS (Garagem Multi-Veículos 1:N)
export const veiculos = sqliteTable("veiculos", {
  id: text("id").primaryKey(),
  apelido: text("apelido"),
  tipo: text("tipo").notNull(), // 'CARRO' | 'MOTO' | 'CAMINHAO'
  perfilCusto: text("perfil_custo").notNull(), // 'POPULAR' | 'MEDIO' | 'ALTO_CUSTO' | 'UTILITARIO' | 'PERSONALIZADO'
  codigoFipe: text("codigo_fipe").notNull(),
  marca: text("marca").notNull(),
  modelo: text("modelo").notNull(),
  ano: text("ano").notNull(),
  valorFipeAtual: real("valor_fipe_atual").notNull(),
  hodometroAtual: integer("hodometro_atual").notNull(),
  kmMediaMensal: integer("km_media_mensal"),
  saldoCofrinho: real("saldo_cofrinho").notNull().default(0),
  criadoEm: integer("criado_em").notNull(),
  atualizadoEm: integer("atualizado_em").notNull(),
});

// 2. ITENS DE CUSTO (Peças, Combustível, Documentação e Custos Fixos)
export const itensCusto = sqliteTable("itens_custo", {
  id: text("id").primaryKey(),
  veiculoId: text("veiculo_id")
    .notNull()
    .references(() => veiculos.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  categoria: text("categoria").notNull(), // 'MANUTENCAO' | 'COMBUSTIVEL' | 'DOCUMENTACAO' | 'CUSTOS_FIXOS' | 'OUTROS'
  valorAtual: real("valor_atual").notNull(),
  durabilidadeKm: integer("durabilidade_km"),
  periodicidadeTipo: text("periodicidade_tipo"), // 'DIARIO' | 'SEMANAL' | 'MENSAL' | 'TRIMESTRAL' | 'SEMESTRAL' | 'ANUAL' | 'PERSONALIZADO_DIAS'
  durabilidadeDias: integer("durabilidade_dias"),
  kmUltimaTroca: integer("km_ultima_troca").notNull(),
  dataUltimaTroca: integer("data_ultima_troca").notNull(),
  notificar: integer("notificar").notNull().default(1),
  origemDado: text("origem_dado").notNull(), // 'MANUAL' | 'TEMPLATE' | 'IA'
});

// 3. MANUTENÇÕES (Histórico Real & Dossiê PDF)
export const manutencoes = sqliteTable("manutencoes", {
  id: text("id").primaryKey(),
  veiculoId: text("veiculo_id")
    .notNull()
    .references(() => veiculos.id, { onDelete: "cascade" }),
  itemCustoId: text("item_custo_id").references(() => itensCusto.id, {
    onDelete: "set null",
  }),
  titulo: text("titulo").notNull(),
  categoria: text("categoria").notNull(),
  valorPago: real("valor_pago").notNull(),
  valorPrevistoEpoca: real("valor_previsto_epoca"),
  hodometroNaTroca: integer("hodometro_na_troca").notNull(),
  dataManutencao: integer("data_manutencao").notNull(),
  localOficina: text("local_oficina"),
  observacoes: text("observacoes"),
  fotosUris: text("fotos_uris").notNull().default("[]"),
});

// 4. REGISTROS DE RODAGEM (Diário de KM & Períodos)
export const registrosRodagem = sqliteTable("registros_rodagem", {
  id: text("id").primaryKey(),
  veiculoId: text("veiculo_id")
    .notNull()
    .references(() => veiculos.id, { onDelete: "cascade" }),
  modalidade: text("modalidade").notNull(), // 'DIARIO' | 'SEMANAL' | 'MENSAL' | 'PERIODO' | 'DIAS_ESPECIFICOS'
  dataInicio: integer("data_inicio").notNull(),
  dataFim: integer("data_fim").notNull(),
  diasSelecionados: text("dias_selecionados").notNull(), // JSON array '["YYYY-MM-DD"]'
  quantidadeDias: integer("quantidade_dias").notNull(),
  kmPercorrida: real("km_percorrida").notNull(),
  custoVariavelCalculado: real("custo_variavel_calculado").notNull(),
  custoFixoCalculado: real("custo_fixo_calculado").notNull(),
  somouHodometro: integer("somou_hodometro").notNull().default(1),
});

// 5. MOVIMENTAÇÕES DO COFRINHO (Reserva de Manutenção)
export const movimentacoesCofrinho = sqliteTable("movimentacoes_cofrinho", {
  id: text("id").primaryKey(),
  veiculoId: text("veiculo_id")
    .notNull()
    .references(() => veiculos.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(), // 'APORTE' | 'RESGATE_MANUTENCAO' | 'AJUSTE_SALDO'
  valor: real("valor").notNull(),
  descricao: text("descricao"),
  dataMovimentacao: integer("data_movimentacao").notNull(),
});

// 6. REGISTROS DE TRABALHO (Motoristas de App & Entregadores)
export const registrosTrabalho = sqliteTable("registros_trabalho", {
  id: text("id").primaryKey(),
  veiculoId: text("veiculo_id")
    .notNull()
    .references(() => veiculos.id, { onDelete: "cascade" }),
  dataReferencia: integer("data_referencia").notNull(),
  periodoTipo: text("periodo_tipo").notNull(), // 'DIARIO' | 'SEMANAL' | 'MENSAL'
  kmRodada: real("km_rodada").notNull(),
  faturamentoBruto: real("faturamento_bruto").notNull(),
  custoOperacionalTotal: real("custo_operacional_total").notNull(),
  lucroLiquido: real("lucro_liquido").notNull(),
});

// Tipos inferidos para uso em todo o app
export type Veiculo = typeof veiculos.$inferSelect;
export type NovoVeiculo = typeof veiculos.$inferInsert;

export type ItemCusto = typeof itensCusto.$inferSelect;
export type NovoItemCusto = typeof itensCusto.$inferInsert;

export type Manutencao = typeof manutencoes.$inferSelect;
export type NovaManutencao = typeof manutencoes.$inferInsert;

export type RegistroRodagem = typeof registrosRodagem.$inferSelect;
export type NovoRegistroRodagem = typeof registrosRodagem.$inferInsert;

export type MovimentacaoCofrinho = typeof movimentacoesCofrinho.$inferSelect;
export type NovaMovimentacaoCofrinho = typeof movimentacoesCofrinho.$inferInsert;

export type RegistroTrabalho = typeof registrosTrabalho.$inferSelect;
export type NovoRegistroTrabalho = typeof registrosTrabalho.$inferInsert;