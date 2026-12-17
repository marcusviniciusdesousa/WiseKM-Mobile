import { eq } from "drizzle-orm";
import { Href, useFocusEffect, useRouter } from "expo-router";
import {
  ArrowLeft,
  FileText,
  MapPin,
  Plus,
  Trash2,
  Wrench,
  X,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useConfirm } from "../../components/ConfirmProvider";
import { FadeInView, ScalePressable } from "../../components/Motion";
import { useToast } from "../../components/ToastProvider";
import { useTheme } from "../../contexts/ThemeContext";
import { useVeiculo } from "../../contexts/VeiculoContext";
import { formatarNomeCategoria } from "../../core/catalogoCustos";
import { calcularResumoSaudeVeiculo } from "../../core/saudePecas";
import { db } from "../../db/client";
import { itensCusto } from "../../db/schema";
import {
  excluirManutencao,
  listarManutencoesVeiculo,
  ManutencaoDetalhada,
} from "../../services/manutencaoService";
import { gerarECompartilharDossiePdf } from "../../services/pdfRevenda";
import { formatarKm, formatarMoeda } from "../../utils/formatadores";

function formatarDataBR(ts: number): string {
  const d = new Date(ts);
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const ano = d.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

export default function ManutencoesHistoricoScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { toast } = useToast();
  const { confirmar } = useConfirm();
  const { veiculoAtivo } = useVeiculo();

  const [lista, setLista] = useState<ManutencaoDetalhada[]>([]);
  const [scoreSaude, setScoreSaude] = useState<number>(100);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [fotoAmpliadaUri, setFotoAmpliadaUri] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!veiculoAtivo) {
      setLista([]);
      return;
    }

    const [regs, itens] = await Promise.all([
      listarManutencoesVeiculo(veiculoAtivo.id),
      db
        .select()
        .from(itensCusto)
        .where(eq(itensCusto.veiculoId, veiculoAtivo.id)),
    ]);

    setLista(regs);
    const saude = calcularResumoSaudeVeiculo(itens, veiculoAtivo);
    setScoreSaude(saude.scoreGeralPct);
  }, [veiculoAtivo]);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  const resumoFinanceiro = useMemo(() => {
    const totalManutencoes = lista.reduce((acc, m) => acc + m.valorPago, 0);
    let somaPrevisto = 0;
    let somaRealComPrevisao = 0;

    lista.forEach((m) => {
      if (m.valorPrevistoEpoca !== null && m.valorPrevistoEpoca > 0) {
        somaPrevisto += m.valorPrevistoEpoca;
        somaRealComPrevisao += m.valorPago;
      }
    });

    return {
      totalManutencoes,
      somaPrevisto,
      diferenca: somaPrevisto - somaRealComPrevisao,
    };
  }, [lista]);

  async function handleExportarPdf() {
    if (!veiculoAtivo || gerandoPdf) return;
    setGerandoPdf(true);
    try {
      await gerarECompartilharDossiePdf({
        veiculo: veiculoAtivo,
        listaManutencoes: lista,
        scoreSaudePct: scoreSaude,
      });
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      toast.erro(
        "Erro ao gerar PDF",
        "Não foi possível montar o PDF de manutenções neste dispositivo."
      );
    } finally {
      setGerandoPdf(false);
    }
  }

  function confirmarExclusao(reg: ManutencaoDetalhada) {
    confirmar({
      titulo: "Excluir manutenção?",
      mensagem: `Deseja remover "${reg.titulo}" (${formatarMoeda(
        reg.valorPago
      )}) do histórico?`,
      textoConfirmar: "Excluir",
      textoCancelar: "Cancelar",
      variante: "danger",
      onConfirm: async () => {
        await excluirManutencao(reg);
        await carregar();
        toast.sucesso(
          "Registro removido",
          "Manutenção excluída do histórico."
        );
      },
    });
  }

  if (!veiculoAtivo) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Text
          style={{ fontSize: 18, fontWeight: "700", color: colors.textHigh }}
        >
          Nenhum veículo selecionado
        </Text>
        <ScalePressable
          onPress={() => router.back()}
          style={[
            styles.emptyBtn,
            { backgroundColor: colors.primary, marginTop: 16 },
          ]}
        >
          <Text
            style={{
              fontWeight: "700",
              color: isDark ? "#090D16" : "#FFFFFF",
            }}
          >
            Voltar
          </Text>
        </ScalePressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <ScalePressable
          onPress={() => router.back()}
          accessibilityLabel="Voltar"
          style={[
            styles.headerIconBtn,
            {
              backgroundColor: colors.surfaceAlt,
              borderColor: colors.border,
            },
          ]}
        >
          <ArrowLeft size={20} color={colors.textHigh} />
        </ScalePressable>
        <View style={{ alignItems: "center" }}>
          <Text style={[styles.headerTitle, { color: colors.textHigh }]}>
            Histórico de Manutenções
          </Text>
          <Text style={[styles.headerSub, { color: colors.textLow }]}>
            {veiculoAtivo.modelo}
          </Text>
        </View>
        <ScalePressable
          onPress={() => router.push("/manutencoes/nova" as Href)}
          accessibilityLabel="Nova manutenção"
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Plus size={20} color={isDark ? "#090D16" : "#FFFFFF"} />
        </ScalePressable>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <FadeInView delay={30} style={styles.kpiRow}>
          <View
            style={[
              styles.kpiCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.kpiLabel, { color: colors.textLow }]}>
              Total em Manutenções
            </Text>
            <Text style={[styles.kpiVal, { color: colors.textHigh }]}>
              {formatarMoeda(resumoFinanceiro.totalManutencoes)}
            </Text>
            <Text style={[styles.kpiSub, { color: colors.textLow }]}>
              {lista.length} {lista.length === 1 ? "serviço" : "serviços"}
            </Text>
          </View>

          <View
            style={[
              styles.kpiCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.kpiLabel, { color: colors.textLow }]}>
              Previsto vs. Real
            </Text>
            <Text
              style={[
                styles.kpiVal,
                {
                  color:
                    resumoFinanceiro.somaPrevisto === 0
                      ? colors.textHigh
                      : resumoFinanceiro.diferenca >= 0
                      ? colors.success
                      : colors.danger,
                },
              ]}
            >
              {resumoFinanceiro.somaPrevisto === 0
                ? "—"
                : `${
                    resumoFinanceiro.diferenca >= 0 ? "Economia " : "+"
                  }${formatarMoeda(Math.abs(resumoFinanceiro.diferenca))}`}
            </Text>
            <Text style={[styles.kpiSub, { color: colors.textLow }]}>
              Nos itens monitorados
            </Text>
          </View>
        </FadeInView>

        <FadeInView delay={70}>
          <ScalePressable
            onPress={handleExportarPdf}
            disabled={gerandoPdf}
            style={[
              styles.pdfBtn,
              {
                backgroundColor: colors.primary,
                opacity: gerandoPdf ? 0.75 : 1,
              },
            ]}
          >
            {gerandoPdf ? (
              <ActivityIndicator
                size="small"
                color={isDark ? "#090D16" : "#FFFFFF"}
              />
            ) : (
              <FileText size={18} color={isDark ? "#090D16" : "#FFFFFF"} />
            )}
            <Text
              style={[
                styles.pdfBtnText,
                { color: isDark ? "#090D16" : "#FFFFFF" },
              ]}
            >
              {gerandoPdf
                ? "Gerando PDF de Manutenções..."
                : "Exportar PDF de Manutenções"}
            </Text>
          </ScalePressable>
        </FadeInView>

        {lista.length === 0 ? (
          <FadeInView delay={110}>
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Wrench size={34} color={colors.primary} />
              <Text style={[styles.emptyTitle, { color: colors.textHigh }]}>
                Nenhuma manutenção registrada
              </Text>
              <Text style={[styles.emptySub, { color: colors.textLow }]}>
                Registre revisões, trocas de peças e anexe fotos de notas fiscais para gerar seu PDF de manutenções a qualquer momento.
              </Text>
              <ScalePressable
                onPress={() => router.push("/manutencoes/nova" as Href)}
                style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
              >
                <Plus size={18} color={isDark ? "#090D16" : "#FFFFFF"} />
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "700",
                    color: isDark ? "#090D16" : "#FFFFFF",
                  }}
                >
                  Registrar Primeira Manutenção
                </Text>
              </ScalePressable>
            </View>
          </FadeInView>
        ) : (
          <View style={{ gap: 12 }}>
            {lista.map((reg, idx) => {
              const diffItem =
                reg.valorPrevistoEpoca !== null
                  ? reg.valorPrevistoEpoca - reg.valorPago
                  : null;

              return (
                <FadeInView key={reg.id} delay={90 + idx * 45}>
                  <View
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                      }}
                    >
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text
                          style={[styles.meta, { color: colors.primary }]}
                        >
                          {formatarDataBR(reg.dataManutencao)} •{" "}
                          {formatarKm(reg.hodometroNaTroca)} •{" "}
                          {formatarNomeCategoria(reg.categoria)}
                        </Text>
                        <Text
                          style={[styles.titulo, { color: colors.textHigh }]}
                        >
                          {reg.titulo}
                        </Text>
                        {reg.localOficina ? (
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              marginTop: 4,
                              gap: 4,
                            }}
                          >
                            <MapPin size={13} color={colors.textLow} />
                            <Text
                              style={[
                                styles.oficina,
                                { color: colors.textLow },
                              ]}
                            >
                              {reg.localOficina}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={{ alignItems: "flex-end" }}>
                        <Text
                          style={[styles.valor, { color: colors.textHigh }]}
                        >
                          {formatarMoeda(reg.valorPago)}
                        </Text>
                        {diffItem !== null && diffItem !== 0 && (
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: "700",
                              marginTop: 2,
                              color:
                                diffItem > 0 ? colors.success : colors.danger,
                            }}
                          >
                            {diffItem > 0
                              ? `-${formatarMoeda(diffItem)} vs previsto`
                              : `+${formatarMoeda(
                                  Math.abs(diffItem)
                                )} vs previsto`}
                          </Text>
                        )}
                      </View>
                    </View>

                    {reg.observacoes ? (
                      <Text
                        style={[
                          styles.obs,
                          {
                            color: colors.textHigh,
                            backgroundColor: colors.surfaceAlt,
                          },
                        ]}
                      >
                        "{reg.observacoes}"
                      </Text>
                    ) : null}

                    {reg.fotosUris.length > 0 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={{ marginTop: 12 }}
                      >
                        <View style={{ flexDirection: "row", gap: 8 }}>
                          {reg.fotosUris.map((uri, i) => (
                            <Pressable
                              key={`${uri}-${i}`}
                              onPress={() => setFotoAmpliadaUri(uri)}
                            >
                              <Image
                                source={{ uri }}
                                style={[
                                  styles.thumb,
                                  {
                                    backgroundColor: colors.surfaceAlt,
                                    borderColor: colors.border,
                                  },
                                ]}
                              />
                            </Pressable>
                          ))}
                        </View>
                      </ScrollView>
                    )}

                    <View
                      style={[
                        styles.footer,
                        { borderTopColor: colors.border },
                      ]}
                    >
                      <ScalePressable
                        onPress={() => confirmarExclusao(reg)}
                        style={[
                          styles.delBtn,
                          { backgroundColor: colors.dangerSoft },
                        ]}
                      >
                        <Trash2 size={14} color={colors.danger} />
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: "700",
                            color: colors.danger,
                          }}
                        >
                          Excluir
                        </Text>
                      </ScalePressable>
                    </View>
                  </View>
                </FadeInView>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={fotoAmpliadaUri !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFotoAmpliadaUri(null)}
      >
        <View style={styles.photoModal}>
          <Pressable
            onPress={() => setFotoAmpliadaUri(null)}
            style={styles.closePhotoBtn}
          >
            <X size={22} color="#FFFFFF" />
          </Pressable>
          {fotoAmpliadaUri && (
            <Image
              source={{ uri: fotoAmpliadaUri }}
              resizeMode="contain"
              style={{ width: "100%", height: "80%" }}
            />
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17.5,
    fontWeight: "700",
  },
  headerSub: {
    fontSize: 12,
    fontWeight: "500",
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  kpiVal: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 5,
    fontVariant: ["tabular-nums"],
  },
  kpiSub: {
    fontSize: 12,
    marginTop: 2,
  },
  pdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 50,
    borderRadius: 999,
    gap: 8,
    marginBottom: 18,
  },
  pdfBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 30,
    alignItems: "center",
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 12,
    textAlign: "center",
  },
  emptySub: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 999,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  meta: {
    fontSize: 12,
    fontWeight: "700",
  },
  titulo: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 3,
  },
  oficina: {
    fontSize: 12.5,
  },
  valor: {
    fontSize: 17,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  obs: {
    fontSize: 13,
    fontStyle: "italic",
    padding: 11,
    borderRadius: 11,
    marginTop: 10,
  },
  thumb: {
    width: 80,
    height: 80,
    borderRadius: 12,
    borderWidth: 1,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  delBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  photoModal: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  closePhotoBtn: {
    position: "absolute",
    top: 48,
    right: 20,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
});
