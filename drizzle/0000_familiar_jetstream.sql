CREATE TABLE `itens_custo` (
	`id` text PRIMARY KEY NOT NULL,
	`veiculo_id` text NOT NULL,
	`nome` text NOT NULL,
	`categoria` text NOT NULL,
	`valor_atual` real NOT NULL,
	`durabilidade_km` integer,
	`periodicidade_tipo` text,
	`durabilidade_dias` integer,
	`km_ultima_troca` integer NOT NULL,
	`data_ultima_troca` integer NOT NULL,
	`notificar` integer DEFAULT 1 NOT NULL,
	`origem_dado` text NOT NULL,
	FOREIGN KEY (`veiculo_id`) REFERENCES `veiculos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `manutencoes` (
	`id` text PRIMARY KEY NOT NULL,
	`veiculo_id` text NOT NULL,
	`item_custo_id` text,
	`titulo` text NOT NULL,
	`categoria` text NOT NULL,
	`valor_pago` real NOT NULL,
	`valor_previsto_epoca` real,
	`hodometro_na_troca` integer NOT NULL,
	`data_manutencao` integer NOT NULL,
	`local_oficina` text,
	`observacoes` text,
	`fotos_uris` text DEFAULT '[]' NOT NULL,
	FOREIGN KEY (`veiculo_id`) REFERENCES `veiculos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_custo_id`) REFERENCES `itens_custo`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `movimentacoes_cofrinho` (
	`id` text PRIMARY KEY NOT NULL,
	`veiculo_id` text NOT NULL,
	`tipo` text NOT NULL,
	`valor` real NOT NULL,
	`descricao` text,
	`data_movimentacao` integer NOT NULL,
	FOREIGN KEY (`veiculo_id`) REFERENCES `veiculos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `registros_rodagem` (
	`id` text PRIMARY KEY NOT NULL,
	`veiculo_id` text NOT NULL,
	`modalidade` text NOT NULL,
	`data_inicio` integer NOT NULL,
	`data_fim` integer NOT NULL,
	`dias_selecionados` text NOT NULL,
	`quantidade_dias` integer NOT NULL,
	`km_percorrida` real NOT NULL,
	`custo_variavel_calculado` real NOT NULL,
	`custo_fixo_calculado` real NOT NULL,
	`somou_hodometro` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`veiculo_id`) REFERENCES `veiculos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `registros_trabalho` (
	`id` text PRIMARY KEY NOT NULL,
	`veiculo_id` text NOT NULL,
	`data_referencia` integer NOT NULL,
	`periodo_tipo` text NOT NULL,
	`km_rodada` real NOT NULL,
	`faturamento_bruto` real NOT NULL,
	`custo_operacional_total` real NOT NULL,
	`lucro_liquido` real NOT NULL,
	FOREIGN KEY (`veiculo_id`) REFERENCES `veiculos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `veiculos` (
	`id` text PRIMARY KEY NOT NULL,
	`apelido` text,
	`tipo` text NOT NULL,
	`perfil_custo` text NOT NULL,
	`codigo_fipe` text NOT NULL,
	`marca` text NOT NULL,
	`modelo` text NOT NULL,
	`ano` text NOT NULL,
	`valor_fipe_atual` real NOT NULL,
	`hodometro_atual` integer NOT NULL,
	`km_media_mensal` integer,
	`saldo_cofrinho` real DEFAULT 0 NOT NULL,
	`criado_em` integer NOT NULL,
	`atualizado_em` integer NOT NULL
);
