import { eq } from "drizzle-orm";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  Bike,
  Car,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  Truck,
} from "lucide-react-native";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useConfirm } from "../../components/ConfirmProvider";
import { FadeInView, ScalePressable } from "../../components/Motion";
import { useToast } from "../../components/ToastProvider";
import { useTheme } from "../../contexts/ThemeContext";
import { useVeiculo } from "../../contexts/VeiculoContext";
import { db } from "../../db/client";
import { veiculos } from "../../db/schema";
import {
  formatarKm,
  formatarMoeda,
  labelPerfilCusto,
  labelTipoVeiculo,
} from "../../utils/formatadores";

export default function GaragemScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { toast } = useToast();
  const { confirmar } = useConfirm();
  const {
    listaVeiculos,
    veiculoAtivo,
    selecionarVeiculo,
    recarregarVeiculos,
  } = useVeiculo();

  function confirmarExclusao(id: string, nome: string) {
    confirmar({
      titulo: "Excluir veículo?",
      mensagem: `Deseja remover "${nome}" da sua garagem? Esta ação não pode ser desfeita.`,
      detalhes: [
        "Peças e custos vinculados serão removidos",
        "Histórico de manutenções e registros de diário serão apagados",
      ],
      textoConfirmar: "Excluir",
      textoCancelar: "Cancelar",
      variante: "danger",
      onConfirm: async () => {
        await db.delete(veiculos).where(eq(veiculos.id, id));
        await recarregarVeiculos();
        toast.sucesso("Veículo excluído", `${nome} foi removido da garagem.`);
      },
    });
  }

  function renderIconeTipo(tipo: string, ativo: boolean) {
    const cor = ativo ? colors.primary : colors.textLow;
    if (tipo === "MOTO") return <Bike size={24} color={cor} />;
    if (tipo === "CAMINHAO") return <Truck size={24} color={cor} />;
    return <Car size={24} color={cor} />;
  }

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {/* Header */}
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

        <Text style={[styles.headerTitle, { color: colors.textHigh }]}>
          Minha Garagem
        </Text>

        <ScalePressable
          onPress={() => router.push("/veiculos/novo")}
          accessibilityLabel="Novo veículo"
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
        <Text style={[styles.intro, { color: colors.textLow }]}>
          Toque em um veículo para ativá-lo no painel principal (
          {listaVeiculos.length}{" "}
          {listaVeiculos.length === 1 ? "cadastrado" : "cadastrados"}).
        </Text>

        {listaVeiculos.length === 0 ? (
          <FadeInView delay={60}>
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Car size={38} color={colors.primary} />
              <Text style={[styles.emptyTitle, { color: colors.textHigh }]}>
                Garagem vazia
              </Text>
              <Text style={[styles.emptySub, { color: colors.textLow }]}>
                Adicione seu primeiro carro, moto ou caminhão para começar.
              </Text>
              <ScalePressable
                onPress={() => router.push("/veiculos/novo")}
                style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "700",
                    color: isDark ? "#090D16" : "#FFFFFF",
                  }}
                >
                  Cadastrar Veículo
                </Text>
              </ScalePressable>
            </View>
          </FadeInView>
        ) : (
          <View style={{ gap: 14 }}>
            {listaVeiculos.map((v, idx) => {
              const ativo = veiculoAtivo?.id === v.id;
              const mediaMensal =
                v.kmMediaMensal && v.kmMediaMensal > 0
                  ? `${formatarKm(v.kmMediaMensal)}`
                  : "1.000 km";

              return (
                <FadeInView key={v.id} delay={40 + idx * 55}>
                  <ScalePressable
                    scaleTo={0.985}
                    onPress={() => {
                      selecionarVeiculo(v.id);
                      toast.info(
                        "Veículo ativo alterado",
                        `${v.marca} ${v.modelo}`
                      );
                      router.back();
                    }}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: ativo ? colors.primary : colors.border,
                        borderWidth: ativo ? 2 : 1,
                      },
                    ]}
                  >
                    <View style={styles.cardTop}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          flex: 1,
                          paddingRight: 10,
                        }}
                      >
                        <View
                          style={[
                            styles.avatar,
                            {
                              backgroundColor: ativo
                                ? colors.primarySoft
                                : colors.surfaceAlt,
                            },
                          ]}
                        >
                          {renderIconeTipo(v.tipo, ativo)}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.tipoLabel,
                              { color: colors.primary },
                            ]}
                          >
                            {labelTipoVeiculo(v.tipo)} •{" "}
                            {labelPerfilCusto(v.perfilCusto)}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={[styles.nome, { color: colors.textHigh }]}
                          >
                            {v.apelido
                              ? `${v.apelido} (${v.modelo})`
                              : `${v.marca} ${v.modelo}`}
                          </Text>
                          <Text style={[styles.sub, { color: colors.textLow }]}>
                            {v.marca} • Ano {v.ano}
                          </Text>
                        </View>
                      </View>

                      {ativo && (
                        <View
                          style={[
                            styles.ativoPill,
                            { backgroundColor: colors.primarySoft },
                          ]}
                        >
                          <CheckCircle2 size={14} color={colors.primary} />
                          <Text
                            style={[
                              styles.ativoText,
                              { color: colors.primary },
                            ]}
                          >
                            Ativo
                          </Text>
                        </View>
                      )}
                    </View>

                    <View
                      style={[
                        styles.metricsRow,
                        { borderTopColor: colors.border },
                      ]}
                    >
                      <View
                        style={[
                          styles.metricTile,
                          { backgroundColor: colors.surfaceAlt },
                        ]}
                      >
                        <Text
                          style={[
                            styles.metricLabel,
                            { color: colors.textLow },
                          ]}
                        >
                          Hodômetro
                        </Text>
                        <Text
                          style={[
                            styles.metricValue,
                            { color: colors.textHigh },
                          ]}
                        >
                          {formatarKm(v.hodometroAtual)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.metricTile,
                          { backgroundColor: colors.surfaceAlt },
                        ]}
                      >
                        <Text
                          style={[
                            styles.metricLabel,
                            { color: colors.textLow },
                          ]}
                        >
                          Média/mês
                        </Text>
                        <Text
                          style={[
                            styles.metricValue,
                            { color: colors.primary },
                          ]}
                        >
                          {mediaMensal}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.metricTile,
                          { backgroundColor: colors.surfaceAlt },
                        ]}
                      >
                        <Text
                          style={[
                            styles.metricLabel,
                            { color: colors.textLow },
                          ]}
                        >
                          FIPE
                        </Text>
                        <Text
                          style={[
                            styles.metricValue,
                            { color: colors.textHigh },
                          ]}
                          numberOfLines={1}
                        >
                          {formatarMoeda(v.valorFipeAtual)}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.actionsRow,
                        { borderTopColor: colors.border },
                      ]}
                    >
                      <ScalePressable
                        hitSlop={6}
                        onPress={() => router.push(`/veiculos/editar/${v.id}`)}
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Pencil size={15} color={colors.textHigh} />
                        <Text
                          style={[
                            styles.actionText,
                            { color: colors.textHigh },
                          ]}
                        >
                          Editar
                        </Text>
                      </ScalePressable>

                      <ScalePressable
                        hitSlop={6}
                        onPress={() =>
                          confirmarExclusao(v.id, `${v.marca} ${v.modelo}`)
                        }
                        style={[
                          styles.actionBtn,
                          {
                            backgroundColor: colors.dangerSoft,
                            borderColor: colors.danger,
                          },
                        ]}
                      >
                        <Trash2 size={15} color={colors.danger} />
                        <Text
                          style={[styles.actionText, { color: colors.danger }]}
                        >
                          Excluir
                        </Text>
                      </ScalePressable>
                    </View>
                  </ScalePressable>
                </FadeInView>
              );
            })}
          </View>
        )}
      </ScrollView>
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
    fontSize: 18,
    fontWeight: "700",
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  intro: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 32,
    alignItems: "center",
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: "700",
    marginTop: 12,
  },
  emptySub: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 20,
  },
  emptyBtn: {
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 999,
  },
  card: {
    borderRadius: 20,
    padding: 16,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  tipoLabel: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  nome: {
    fontSize: 17.5,
    fontWeight: "800",
    marginTop: 2,
  },
  sub: {
    fontSize: 13,
    marginTop: 2,
  },
  ativoPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    gap: 5,
  },
  ativoText: {
    fontSize: 12,
    fontWeight: "700",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  metricTile: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: "600",
  },
  metricValue: {
    fontSize: 13.5,
    fontWeight: "700",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  actionText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
