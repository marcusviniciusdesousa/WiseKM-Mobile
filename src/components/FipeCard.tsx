import {
    ChevronRight,
    Minus,
    RefreshCw,
    TrendingDown,
    TrendingUp,
    X,
} from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../contexts/ThemeContext";
import { Veiculo } from "../db/schema";
import {
    atualizarCotacaoFipeVeiculo,
    obterHistoricoFipe,
    ResumoHistoricoFipe,
} from "../services/fipeHistorico";
import { formatarMoeda } from "../utils/formatadores";
import { ScalePressable } from "./Motion";
import { useToast } from "./ToastProvider";

interface FipeCardProps {
  veiculo: Veiculo;
  onAtualizado: () => Promise<void> | void;
}

function formatarRefCurta(ref: string | null | undefined): string {
  if (!ref) return "Ver detalhes";
  const limpo = ref.trim();
  const match = limpo.match(/^([a-zA-ZçÇ]+)(?:\s+de\s+|\/|\s+)(\d{4})$/i);
  if (match) {
    const mes = match[1].slice(0, 3);
    const mesCap = mes.charAt(0).toUpperCase() + mes.slice(1).toLowerCase();
    return `Ref. ${mesCap}/${match[2]}`;
  }
  return `Ref. ${limpo}`;
}

export function FipeCard({ veiculo, onAtualizado }: FipeCardProps) {
  const { colors } = useTheme();
  const { toast } = useToast();

  const [resumo, setResumo] = useState<ResumoHistoricoFipe>({
    registros: [],
    variacaoReais: 0,
    variacaoPercentual: 0,
    variacaoTotalReais: 0,
    variacaoTotalPercentual: 0,
    mesInicial: null,
    temComparativo: false,
  });

  const [atualizando, setAtualizando] = useState(false);
  const [modalAberto, setModalAberto] = useState(false);
  const autoSyncDisparadoRef = useRef(false);
  const [progressoSync, setProgressoSync] = useState<{
    feito: number;
    total: number;
  } | null>(null);

  const podeConsultarApi =
    Boolean(veiculo.fipeMarcaCodigo) &&
    Boolean(veiculo.fipeModeloCodigo) &&
    Boolean(veiculo.fipeAnoCodigo);

  useEffect(() => {
    autoSyncDisparadoRef.current = false;
  }, [veiculo.id]);

  const carregarHistorico = useCallback(async () => {
    const dados = await obterHistoricoFipe(veiculo.id);
    setResumo(dados);
    return dados;
  }, [veiculo.id]);

  useEffect(() => {
    carregarHistorico();
  }, [carregarHistorico, veiculo.valorFipeAtual, veiculo.fipeMesReferencia]);

  async function handleAtualizar() {
    if (atualizando) return;
    if (!podeConsultarApi) {
      toast.info(
        "Atualização indisponível",
        "Veículo cadastrado manualmente. Edite o valor pela garagem."
      );
      return;
    }

    setAtualizando(true);
    setProgressoSync(null);
    try {
      const res = await atualizarCotacaoFipeVeiculo(veiculo, {
        onProgress: (feito, total) => setProgressoSync({ feito, total }),
      });
      await onAtualizado();
      const atualizado = await carregarHistorico();

      if (res.avisoHistorico && atualizado.registros.length <= 1) {
        toast.info(
          "Cotação atualizada, histórico pendente",
          res.avisoHistorico
        );
      } else {
        toast.sucesso(
          "FIPE sincronizada",
          `${formatarMoeda(res.novoValor)} • ${atualizado.registros.length} meses no histórico`
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Falha ao consultar a Tabela FIPE.";
      toast.info("Não foi possível atualizar", msg);
    } finally {
      setAtualizando(false);
      setProgressoSync(null);
    }
  }


  async function abrirModal() {
    setModalAberto(true);
    const dados = await carregarHistorico();
    if (
      podeConsultarApi &&
      dados.registros.length <= 1 &&
      !autoSyncDisparadoRef.current
    ) {
      autoSyncDisparadoRef.current = true;
      await handleAtualizar();
    }
  }

  const positiva = resumo.variacaoReais > 0;
  const negativa = resumo.variacaoReais < 0;
  const corVar = positiva
    ? colors.success
    : negativa
    ? colors.danger
    : colors.textLow;
  const bgVar = positiva
    ? colors.successSoft
    : negativa
    ? colors.dangerSoft
    : colors.surfaceAlt;

  const refTexto = veiculo.fipeMesReferencia || "Não informado";
  const refCurta = formatarRefCurta(veiculo.fipeMesReferencia);

  return (
    <>
      <ScalePressable
        onPress={abrirModal}
        accessibilityLabel="Ver detalhes e histórico da Tabela FIPE"
        style={[
          styles.compactTile,
          { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
        ]}
      >
        <View style={styles.compactLabelRow}>
          <Text
            numberOfLines={1}
            style={[styles.compactLabel, { color: colors.textLow }]}
          >
            Valor FIPE
          </Text>
          {resumo.temComparativo ? (
            positiva ? (
              <TrendingUp size={15} color={colors.success} />
            ) : negativa ? (
              <TrendingDown size={15} color={colors.danger} />
            ) : (
              <Minus size={15} color={colors.textLow} />
            )
          ) : (
            <ChevronRight size={15} color={colors.primary} />
          )}
        </View>

        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.compactValue, { color: colors.textHigh }]}
        >
          {formatarMoeda(veiculo.valorFipeAtual)}
        </Text>

        <Text
          numberOfLines={1}
          style={[styles.compactHint, { color: colors.primary }]}
        >
          {refCurta} • Detalhes
        </Text>
      </ScalePressable>

      <Modal
        visible={modalAberto}
        animationType="slide"
        onRequestClose={() => setModalAberto(false)}
      >
        <SafeAreaView
          edges={["top", "bottom"]}
          style={{ flex: 1, backgroundColor: colors.background }}
        >
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={[styles.modalTitle, { color: colors.textHigh }]}>
                Tabela FIPE e Histórico
              </Text>
              <Text
                numberOfLines={1}
                style={{ fontSize: 13, color: colors.textLow, marginTop: 2 }}
              >
                {veiculo.marca} {veiculo.modelo} ({veiculo.ano})
              </Text>
            </View>
            <ScalePressable
              onPress={() => setModalAberto(false)}
              accessibilityLabel="Fechar"
              style={[
                styles.closeBtn,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                },
              ]}
            >
              <X size={18} color={colors.textHigh} />
            </ScalePressable>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              padding: 16,
              paddingBottom: 32,
              gap: 14,
            }}
          >
            {/* Resumo atual */}
            <View
              style={[
                styles.summaryCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.summaryTopRow}>
                <Text style={[styles.summaryMeta, { color: colors.textLow }]}>
                  Código: {veiculo.codigoFipe || "MANUAL"}
                </Text>
                <Text style={[styles.summaryMeta, { color: colors.primary }]}>
                  Ref.: {refTexto}
                </Text>
              </View>

              <View style={styles.valorRow}>
                <Text style={[styles.valorGrande, { color: colors.textHigh }]}>
                  {formatarMoeda(veiculo.valorFipeAtual)}
                </Text>
                {resumo.temComparativo && (
                  <View style={[styles.varPill, { backgroundColor: bgVar }]}>
                    {positiva ? (
                      <TrendingUp size={14} color={corVar} />
                    ) : negativa ? (
                      <TrendingDown size={14} color={corVar} />
                    ) : (
                      <Minus size={14} color={corVar} />
                    )}
                    <Text style={[styles.varText, { color: corVar }]}>
                      {positiva ? "+" : ""}
                      {formatarMoeda(resumo.variacaoReais)} ({positiva ? "+" : ""}
                      {resumo.variacaoPercentual.toFixed(2).replace(".", ",")}%)
                    </Text>
                  </View>
                )}
              </View>

              <ScalePressable
                disabled={atualizando}
                onPress={handleAtualizar}
                style={[
                  styles.syncBtn,
                  {
                    backgroundColor: podeConsultarApi
                      ? colors.primarySoft
                      : colors.surfaceAlt,
                    borderColor: podeConsultarApi
                      ? colors.primary
                      : colors.border,
                    opacity: atualizando ? 0.7 : 1,
                  },
                ]}
              >
                {atualizando ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <RefreshCw
                    size={16}
                    color={podeConsultarApi ? colors.primary : colors.textLow}
                  />
                )}
                <Text
                  style={[
                    styles.syncBtnText,
                    {
                      color: podeConsultarApi ? colors.primary : colors.textLow,
                    },
                  ]}
                >
                  {atualizando
                    ? progressoSync
                      ? `Buscando histórico (${progressoSync.feito}/${progressoSync.total})...`
                      : "Buscando histórico na FIPE..."
                    : podeConsultarApi
                    ? "Atualizar e sincronizar histórico"
                    : "Cadastro manual (sem consulta API)"}

                </Text>
              </ScalePressable>
            </View>

            {/* Lista do histórico */}
            <Text style={[styles.sectionLabel, { color: colors.textLow }]}>
              Evolução de Valor ({resumo.registros.length})
            </Text>

            {atualizando && resumo.registros.length <= 1 ? (
              <View
                style={[
                  styles.emptyBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    alignItems: "center",
                    gap: 10,
                  },
                ]}
              >
                <ActivityIndicator size="small" color={colors.primary} />
                <Text
                  style={{
                    fontSize: 14,
                    color: colors.textLow,
                    textAlign: "center",
                  }}
                >
                  Carregando os valores históricos da Tabela FIPE...
                </Text>
              </View>
            ) : resumo.registros.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 14.5,
                    color: colors.textLow,
                    textAlign: "center",
                    lineHeight: 20,
                  }}
                >
                  Nenhum registro histórico encontrado ainda. Toque em
                  “Atualizar e sincronizar histórico” acima para consultar.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {resumo.registros.map((reg, index) => {
                  const anterior = resumo.registros[index + 1];
                  const diff = anterior ? reg.valor - anterior.valor : 0;
                  const pct =
                    anterior && anterior.valor > 0
                      ? (diff / anterior.valor) * 100
                      : 0;
                  const corDiff =
                    diff > 0
                      ? colors.success
                      : diff < 0
                      ? colors.danger
                      : colors.textLow;

                  return (
                    <View
                      key={reg.id}
                      style={[
                        styles.histRow,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View>
                        <Text
                          style={{
                            fontSize: 15.5,
                            fontWeight: "700",
                            color: colors.textHigh,
                          }}
                        >
                          {reg.mesReferencia}
                        </Text>
                        <Text style={{ fontSize: 12.5, color: colors.textLow }}>
                          Origem: {reg.origem === "API" ? "FIPE" : "Manual"}
                        </Text>
                      </View>

                      <View style={{ alignItems: "flex-end" }}>
                        <Text
                          style={{
                            fontSize: 16,
                            fontWeight: "800",
                            color: colors.textHigh,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {formatarMoeda(reg.valor)}
                        </Text>
                        {anterior ? (
                          <Text
                            style={{
                              fontSize: 12.5,
                              fontWeight: "700",
                              color: corDiff,
                            }}
                          >
                            {diff > 0 ? "+" : ""}
                            {formatarMoeda(diff)} ({diff > 0 ? "+" : ""}
                            {pct.toFixed(2).replace(".", ",")}%)
                          </Text>
                        ) : (
                          <Text style={{ fontSize: 12, color: colors.textLow }}>
                            Base inicial
                          </Text>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  compactTile: {
    flex: 1,
    width: "100%",
    minHeight: 94,
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    justifyContent: "space-between",
  },
  compactLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  compactLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  compactValue: {
    fontSize: 17.5,
    fontWeight: "800",
    marginTop: 4,
    fontVariant: ["tabular-nums"],
  },
  compactHint: {
    fontSize: 11.5,
    fontWeight: "600",
    marginTop: 3,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  summaryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  summaryMeta: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  valorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  valorGrande: {
    fontSize: 26,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.4,
  },
  varPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  varText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  syncBtn: {
    width: "100%",
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  syncBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
    paddingHorizontal: 2,
  },
  emptyBox: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 16,
    padding: 24,
  },
  histRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
});
