import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";
import * as schema from "./schema";

export const expoDb = openDatabaseSync("wisekm.db", {
  enableChangeListener: true,
});

expoDb.execSync("PRAGMA foreign_keys = ON;");

function migrarSchemaVeiculosEFipe() {
  try {
    const colunas = expoDb.getAllSync<{ name: string }>(
      "PRAGMA table_info(veiculos)"
    );
    if (colunas.length === 0) return;

    const existentes = new Set(colunas.map((c) => c.name));

    const novasColunas: { nome: string; definicao: string }[] = [
      { nome: "tipo_cambio", definicao: "TEXT NOT NULL DEFAULT 'MANUAL'" },
      { nome: "tipo_motorizacao", definicao: "TEXT NOT NULL DEFAULT 'FLEX'" },
      { nome: "fipe_marca_codigo", definicao: "TEXT" },
      { nome: "fipe_modelo_codigo", definicao: "TEXT" },
      { nome: "fipe_ano_codigo", definicao: "TEXT" },
      { nome: "fipe_mes_referencia", definicao: "TEXT" },
      { nome: "fipe_atualizado_em", definicao: "INTEGER" },
    ];

    for (const col of novasColunas) {
      if (!existentes.has(col.nome)) {
        expoDb.execSync(
          `ALTER TABLE veiculos ADD COLUMN ${col.nome} ${col.definicao};`
        );
      }
    }

    expoDb.execSync(`
      CREATE TABLE IF NOT EXISTS historico_fipe (
        id TEXT PRIMARY KEY NOT NULL,
        veiculo_id TEXT NOT NULL,
        codigo_fipe TEXT NOT NULL,
        mes_referencia TEXT NOT NULL,
        mes_chave TEXT NOT NULL,
        valor REAL NOT NULL,
        origem TEXT NOT NULL DEFAULT 'API',
        consultado_em INTEGER NOT NULL,
        FOREIGN KEY (veiculo_id) REFERENCES veiculos(id) ON DELETE CASCADE
      );
    `);

    expoDb.execSync(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_historico_fipe_veiculo_mes
      ON historico_fipe (veiculo_id, mes_chave);
    `);
  } catch (err) {
    console.warn("Aviso na migração automática de veículos/FIPE:", err);
  }
}

migrarSchemaVeiculosEFipe();

export const db = drizzle(expoDb, { schema });
