import * as FileSystem from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { formatarNomeCategoria } from "../core/catalogoCustos";
import { Veiculo } from "../db/schema";
import {
  formatarKm,
  formatarMoeda,
  labelTipoVeiculo,
} from "../utils/formatadores";
import { ManutencaoDetalhada } from "./manutencaoService";

function escapeHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatarDataBR(ts: number): string {
  const d = new Date(ts);
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const ano = d.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

async function converterImagemParaDataUri(uri: string): Promise<string | null> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return null;
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const ext = uri.toLowerCase().endsWith(".png") ? "png" : "jpeg";
    return `data:image/${ext};base64,${base64}`;
  } catch {
    return null;
  }
}

export async function gerarECompartilharDossiePdf(params: {
  veiculo: Veiculo;
  listaManutencoes: ManutencaoDetalhada[];
  scoreSaudePct?: number;
}): Promise<void> {
  const { veiculo, listaManutencoes, scoreSaudePct } = params;

  const totalManutencoes = listaManutencoes.reduce(
    (acc, m) => acc + m.valorPago,
    0
  );

  let somaPrevisto = 0;
  let somaRealComPrevisao = 0;
  listaManutencoes.forEach((m) => {
    if (m.valorPrevistoEpoca !== null && m.valorPrevistoEpoca > 0) {
      somaPrevisto += m.valorPrevistoEpoca;
      somaRealComPrevisao += m.valorPago;
    }
  });
  const diferencaPrevisto = somaPrevisto - somaRealComPrevisao;

  const blocosFotosHtml: string[] = [];
  for (const m of listaManutencoes) {
    if (m.fotosUris.length === 0) continue;
    const imagensConvertidas: string[] = [];
    for (const uri of m.fotosUris) {
      const dataUri = await converterImagemParaDataUri(uri);
      if (dataUri) {
        imagensConvertidas.push(dataUri);
      }
    }

    if (imagensConvertidas.length > 0) {
      const tagsImg = imagensConvertidas
        .map(
          (src) =>
            `<img src="${src}" style="width: 170px; height: 130px; object-fit: cover; border-radius: 6px; border: 1px solid #E2E8F0;" />`
        )
        .join("");

      blocosFotosHtml.push(`
        <div style="margin-bottom: 16px; padding: 12px; border: 1px solid #E2E8F0; border-radius: 8px; page-break-inside: avoid;">
          <div style="font-size: 12px; font-weight: 700; color: #0F172A; margin-bottom: 6px;">
            ${formatarDataBR(m.dataManutencao)} • ${escapeHtml(
        m.titulo
      )} (${formatarKm(m.hodometroNaTroca)})
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 8px;">
            ${tagsImg}
          </div>
        </div>
      `);
    }
  }

  const linhasTabelaHtml = listaManutencoes
    .map((m) => {
      const previstoTexto =
        m.valorPrevistoEpoca !== null
          ? formatarMoeda(m.valorPrevistoEpoca)
          : "—";

      return `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; white-space: nowrap;">${formatarDataBR(
            m.dataManutencao
          )}</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; white-space: nowrap;">${formatarKm(
            m.hodometroNaTroca
          )}</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">
            <strong style="color: #0F172A;">${escapeHtml(m.titulo)}</strong>
            <div style="font-size: 10px; color: #64748B;">${escapeHtml(
              formatarNomeCategoria(m.categoria)
            )}</div>
            ${
              m.observacoes
                ? `<div style="font-size: 10px; color: #475569; margin-top: 2px;">Obs.: ${escapeHtml(
                    m.observacoes
                  )}</div>`
                : ""
            }
          </td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${
            m.localOficina ? escapeHtml(m.localOficina) : "Não informado"
          }</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; text-align: right; color: #64748B;">${previstoTexto}</td>
          <td style="padding: 8px; border-bottom: 1px solid #E2E8F0; text-align: right; font-weight: 700; color: #0F172A;">${formatarMoeda(
            m.valorPago
          )}</td>
        </tr>
      `;
    })
    .join("");

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #0F172A;
            margin: 0;
            padding: 24px;
            font-size: 12px;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #0EA5E9;
            padding-bottom: 14px;
            margin-bottom: 20px;
          }
          .brand {
            font-size: 22px;
            font-weight: 800;
            color: #0EA5E9;
          }
          .subtitle {
            font-size: 11px;
            color: #64748B;
          }
          .card {
            background: #F8FAFC;
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 14px;
            margin-bottom: 18px;
          }
          .grid {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 18px;
          }
          .kpi {
            flex: 1;
            background: #F8FAFC;
            border: 1px solid #E2E8F0;
            border-radius: 8px;
            padding: 12px;
          }
          .kpi-label {
            font-size: 10px;
            text-transform: uppercase;
            color: #64748B;
            font-weight: 700;
          }
          .kpi-val {
            font-size: 16px;
            font-weight: 800;
            color: #0F172A;
            margin-top: 4px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11px;
          }
          th {
            background: #F1F5F9;
            color: #475569;
            text-align: left;
            padding: 8px;
            font-size: 10px;
            text-transform: uppercase;
            border-bottom: 1px solid #CBD5E1;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">WiseKM</div>
            <div class="subtitle">PDF de Manutenções & Histórico de Revisões</div>
          </div>
          <div style="text-align: right; font-size: 11px; color: #64748B;">
            Emitido em ${formatarDataBR(Date.now())}
          </div>
        </div>

        <div class="card">
          <div style="font-size: 10px; font-weight: 700; color: #0EA5E9; text-transform: uppercase;">
            Ficha do Veículo (${escapeHtml(labelTipoVeiculo(veiculo.tipo))})
          </div>
          <div style="font-size: 18px; font-weight: 800; margin: 4px 0;">
            ${escapeHtml(veiculo.marca)} ${escapeHtml(veiculo.modelo)}
          </div>
          <div style="color: #475569; font-size: 12px;">
            Ano/Modelo: <strong>${escapeHtml(veiculo.ano)}</strong> &nbsp;•&nbsp;
            Código FIPE: <strong>${escapeHtml(
              veiculo.codigoFipe
            )}</strong> &nbsp;•&nbsp;
            Valor FIPE: <strong>${formatarMoeda(
              veiculo.valorFipeAtual
            )}</strong> &nbsp;•&nbsp;
            Hodômetro Atual: <strong>${formatarKm(
              veiculo.hodometroAtual
            )}</strong>
          </div>
        </div>

        <div class="grid">
          <div class="kpi">
            <div class="kpi-label">Total em Manutenções</div>
            <div class="kpi-val">${formatarMoeda(totalManutencoes)}</div>
          </div>
          <div class="kpi">
            <div class="kpi-label">Serviços Registrados</div>
            <div class="kpi-val">${listaManutencoes.length}</div>
          </div>
          <div class="kpi">
            <div class="kpi-label">Previsto vs. Real</div>
            <div class="kpi-val" style="color: ${
              diferencaPrevisto >= 0 ? "#16A34A" : "#DC2626"
            };">
              ${
                somaPrevisto > 0
                  ? `${diferencaPrevisto >= 0 ? "Economia " : "+"}${formatarMoeda(
                      Math.abs(diferencaPrevisto)
                    )}`
                  : "—"
              }
            </div>
          </div>
          ${
            scoreSaudePct !== undefined
              ? `<div class="kpi">
                  <div class="kpi-label">Saúde Preventiva</div>
                  <div class="kpi-val" style="color: #0EA5E9;">${scoreSaudePct}%</div>
                </div>`
              : ""
          }
        </div>

        <h3 style="font-size: 13px; margin: 0 0 8px 0; color: #0F172A;">
          Histórico Cronológico de Serviços e Peças
        </h3>
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Hodômetro</th>
              <th>Serviço / Peça</th>
              <th>Local / Oficina</th>
              <th style="text-align: right;">Previsto</th>
              <th style="text-align: right;">Valor Pago</th>
            </tr>
          </thead>
          <tbody>
            ${
              linhasTabelaHtml ||
              `<tr><td colspan="6" style="padding: 16px; text-align: center; color: #64748B;">Nenhuma manutenção registrada até o momento.</td></tr>`
            }
          </tbody>
        </table>

        ${
          blocosFotosHtml.length > 0
            ? `<div style="margin-top: 24px;">
                <h3 style="font-size: 13px; margin: 0 0 10px 0; color: #0F172A;">
                  Comprovantes Fotográficos e Notas Fiscais
                </h3>
                ${blocosFotosHtml.join("")}
              </div>`
            : ""
        }

        <div style="margin-top: 28px; padding-top: 10px; border-top: 1px solid #E2E8F0; font-size: 10px; color: #94A3B8; text-align: center;">
          Documento gerado localmente pelo aplicativo WiseKM Mobile 2.1 • Histórico registrado pelo proprietário.
        </div>
      </body>
    </html>
  `;

  const resultadoPrint = await Print.printToFileAsync({
    html,
    base64: true,
  });

  const nomeLimpo = `${veiculo.marca}_${veiculo.modelo}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

  const destinoPdf = `${FileSystem.cacheDirectory}PDF_Manutencoes_WiseKM_${
    nomeLimpo || "Veiculo"
  }.pdf`;

  if (resultadoPrint.base64) {
    await FileSystem.writeAsStringAsync(destinoPdf, resultadoPrint.base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } else {
    await FileSystem.copyAsync({
      from: resultadoPrint.uri,
      to: destinoPdf,
    });
  }

  const podeCompartilhar = await Sharing.isAvailableAsync();
  if (podeCompartilhar) {
    await Sharing.shareAsync(destinoPdf, {
      mimeType: "application/pdf",
      dialogTitle: `PDF de Manutenções - ${veiculo.marca} ${veiculo.modelo}`,
      UTI: "com.adobe.pdf",
    });
  }
}

export const gerarECompartilharPdfManutencoes = gerarECompartilharDossiePdf;
