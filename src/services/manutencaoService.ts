import { desc, eq } from "drizzle-orm";
import * as Crypto from "expo-crypto";
import * as FileSystem from "expo-file-system/legacy";
import { CategoriaCusto } from "../core/catalogoCustos";
import { db, expoDb } from "../db/client";
import {
    ItemCusto,
    itensCusto,
    manutencoes,
    Veiculo,
    veiculos,
} from "../db/schema";

const PASTA_FOTOS = `${FileSystem.documentDirectory}wisekm_fotos/`;

export interface ManutencaoDetalhada {
  id: string;
  veiculoId: string;
  itemCustoId: string | null;
  titulo: string;
  categoria: CategoriaCusto;
  valorPago: number;
  valorPrevistoEpoca: number | null;
  hodometroNaTroca: number;
  dataManutencao: number;
  localOficina: string | null;
  observacoes: string | null;
  fotosUris: string[];
}

async function garantirPastaFotos(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PASTA_FOTOS);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PASTA_FOTOS, { intermediates: true });
  }
}

/**
 * Copia uma imagem temporária (câmera/galeria) para o diretório permanente do aplicativo.
 */
export async function persistirFotoPermanente(
  uriOrigem: string
): Promise<string> {
  if (uriOrigem.startsWith(PASTA_FOTOS)) {
    return uriOrigem;
  }
  await garantirPastaFotos();
  const extensaoMatch = uriOrigem.split(".").pop()?.split("?")[0];
  const ext =
    extensaoMatch && extensaoMatch.length <= 4 ? extensaoMatch : "jpg";
  const destino = `${PASTA_FOTOS}${Crypto.randomUUID()}.${ext}`;
  await FileSystem.copyAsync({ from: uriOrigem, to: destino });
  return destino;
}

export async function listarManutencoesVeiculo(
  veiculoId: string
): Promise<ManutencaoDetalhada[]> {
  const rows = await db
    .select()
    .from(manutencoes)
    .where(eq(manutencoes.veiculoId, veiculoId))
    .orderBy(desc(manutencoes.dataManutencao), desc(manutencoes.hodometroNaTroca));

  return rows.map((r) => {
    let fotos: string[] = [];
    try {
      const parsed = JSON.parse(r.fotosUris || "[]");
      if (Array.isArray(parsed)) {
        fotos = parsed.filter((u): u is string => typeof u === "string");
      }
    } catch {
      fotos = [];
    }

    return {
      id: r.id,
      veiculoId: r.veiculoId,
      itemCustoId: r.itemCustoId ?? null,
      titulo: r.titulo,
      categoria: r.categoria as CategoriaCusto,
      valorPago: r.valorPago,
      valorPrevistoEpoca: r.valorPrevistoEpoca ?? null,
      hodometroNaTroca: r.hodometroNaTroca,
      dataManutencao: r.dataManutencao,
      localOficina: r.localOficina ?? null,
      observacoes: r.observacoes ?? null,
      fotosUris: fotos,
    };
  });
}

export interface RegistrarManutencaoInput {
  veiculo: Veiculo;
  itemVinculado: ItemCusto | null;
  titulo: string;
  categoria: CategoriaCusto;
  valorPago: number;
  hodometroNaTroca: number;
  dataManutencaoMs: number;
  localOficina: string;
  observacoes: string;
  fotosTemporariasUris: string[];
  pagoComCofrinho: boolean;
  atualizarPrecoReferencia: boolean;
}

export async function registrarManutencaoCompleta(
  input: RegistrarManutencaoInput
): Promise<void> {
  const {
    veiculo,
    itemVinculado,
    titulo,
    categoria,
    valorPago,
    hodometroNaTroca,
    dataManutencaoMs,
    localOficina,
    observacoes,
    fotosTemporariasUris,
    pagoComCofrinho,
    atualizarPrecoReferencia,
  } = input;

  // 1. Persiste todas as fotos anexadas no diretório permanente
  const fotosSalvas: string[] = [];
  for (const uri of fotosTemporariasUris) {
    try {
      const permanente = await persistirFotoPermanente(uri);
      fotosSalvas.push(permanente);
    } catch (err) {
      console.warn("Falha ao copiar foto:", err);
    }
  }

  const tituloFinal = itemVinculado ? itemVinculado.nome : titulo.trim();
  const categoriaFinal = itemVinculado
    ? (itemVinculado.categoria as CategoriaCusto)
    : categoria;
  const valorPrevistoEpoca = itemVinculado ? itemVinculado.valorAtual : null;

  // 2. Grava o registro documental na tabela `manutencoes`
  await db.insert(manutencoes).values({
    id: Crypto.randomUUID(),
    veiculoId: veiculo.id,
    itemCustoId: itemVinculado ? itemVinculado.id : null,
    titulo: tituloFinal,
    categoria: categoriaFinal,
    valorPago,
    valorPrevistoEpoca,
    hodometroNaTroca,
    dataManutencao: dataManutencaoMs,
    localOficina: localOficina.trim() || null,
    observacoes: observacoes.trim() || null,
    fotosUris: JSON.stringify(fotosSalvas),
  });

  // 3. Se vinculada a uma peça monitorada, reinicia o ciclo de desgaste
  if (itemVinculado) {
    await db
      .update(itensCusto)
      .set({
        kmUltimaTroca: hodometroNaTroca,
        dataUltimaTroca: dataManutencaoMs,
        valorAtual: atualizarPrecoReferencia
          ? valorPago
          : itemVinculado.valorAtual,
      })
      .where(eq(itensCusto.id, itemVinculado.id));
  }

  // 4. Sincroniza hodômetro (caso serviço tenha sido feito em KM maior) e Cofrinho
  const novoHodometro = Math.max(veiculo.hodometroAtual, hodometroNaTroca);
  const valorAbatidoCofrinho = pagoComCofrinho
    ? Math.min(veiculo.saldoCofrinho, valorPago)
    : 0;
  const novoSaldoCofrinho = Math.max(
    0,
    veiculo.saldoCofrinho - valorAbatidoCofrinho
  );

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

  // 5. Registra o resgate no extrato do Cofrinho
  if (valorAbatidoCofrinho > 0) {
    expoDb.runSync(
      `INSERT INTO movimentacoes_cofrinho
        (id, veiculo_id, tipo, valor, descricao, data_movimentacao)
       VALUES (?, ?, 'RESGATE', ?, ?, ?)`,
      [
        Crypto.randomUUID(),
        veiculo.id,
        valorAbatidoCofrinho,
        `Manutenção: ${tituloFinal}`,
        Date.now(),
      ]
    );
  }
}

export async function excluirManutencao(
  registro: ManutencaoDetalhada
): Promise<void> {
  for (const uri of registro.fotosUris) {
    try {
      const info = await FileSystem.getInfoAsync(uri);
      if (info.exists) {
        await FileSystem.deleteAsync(uri, { idempotent: true });
      }
    } catch {
      // Ignora falha na limpeza de arquivo
    }
  }

  await db.delete(manutencoes).where(eq(manutencoes.id, registro.id));
}
