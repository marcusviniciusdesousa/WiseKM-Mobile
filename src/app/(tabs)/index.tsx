import { eq } from "drizzle-orm";
import { Href, useFocusEffect, useRouter } from "expo-router";
import {
  ArrowLeftRight,
  Bike,
  Car,
  CheckCircle2,
  ChevronRight,
  FileText,
  Gauge,
  Pencil,
  Plus,
  Route,
  Settings,
  TrendingUp,
  Truck,
  Wallet,
  Wrench,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FadeInView, ScalePressable } from "../../components/Motion";
import { useToast } from "../../components/ToastProvider";
import { useTheme } from "../../contexts/ThemeContext";
import { useVeiculo } from "../../contexts/VeiculoContext";
import { calcularAnaliseFinanceira } from "../../core/motorMatematico";
import { calcularResumoSaudeVeiculo } from "../../core/saudePecas";
import { db } from "../../db/client";
import { ItemCusto, itensCusto, veiculos } from "../../db/schema";
import {
  formatarKm,
  formatarMoeda,
  labelPerfilCusto,
  labelTipoVeiculo,
} from "../../utils/formatadores";

export default function DashboardScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { toast } = useToast();
  const { listaVeiculos, veiculoAtivo, recarregarVeiculos } = useVeiculo();

  const [custosVeiculo, setCustosVeiculo] = useState<ItemCusto[]>([]);
  const [modalKmAberto, setModalKmAberto] = useState(false);
  const [novoKmStr, setNovoKmStr] = useState("");
  const [salvandoKm, setSalvandoKm] = useState(false);

  const carregarCustosAtivo = useCallback(async () => {
    if (!veiculoAtivo) {
      setCustosVeiculo([]);
      return;
    }
    const lista = await db
      .select()
      .from(itensCusto)
      .where(eq(itensCusto.veiculoId, veiculoAtivo.id));
    setCustosVeiculo(lista);
  }, [veiculoAtivo]);

  useFocusEffect(
    useCallback(() => {
      carregarCustosAtivo();
    }, [carregarCustosAtivo])
  );

  const mediaMensalExibicao =
    veiculoAtivo?.kmMediaMensal && veiculoAtivo.kmMediaMensal > 0
      ? veiculoAtivo.kmMediaMensal
      : 1000;

  const resumoFinanceiro = useMemo(() => {
    return calcularAnaliseFinanceira({
      custos: custosVeiculo,
      diasPeriodo: 30,
      kmInformadoPeriodo: mediaMensalExibicao,
    });
  }, [custosVeiculo, mediaMensalExibicao]);

  const proximasManutencoes = useMemo(() => {
    if (!veiculoAtivo) return [];
    const saude = calcularResumoSaudeVeiculo(custosVeiculo, veiculoAtivo);
    return saude.itensOrdenados
      .filter((info) => info.item.categoria === "MANUTENCAO")
      .slice(0, 3);
  }, [custosVeiculo, veiculoAtivo]);

  function abrirModalKm() {
    if (!veiculoAtivo) return;
    setNovoKmStr(String(veiculoAtivo.hodometroAtual));
    setModalKmAberto(true);
  }

  async function handleSalvarKmRapido() {
    if (!veiculoAtivo || salvandoKm) return;
    const kmNum = parseInt(novoKmStr.replace(/\D/g, ""), 10);
    if (isNaN(kmNum) || kmNum < 0) {
      toast.aviso("Valor inválido", "Informe uma quilometragem válida.");
      return;
    }

    setSalvandoKm(true);
    try {
      await db
        .update(veiculos)
        .set({ hodometroAtual: kmNum, atualizadoEm: Date.now() })
        .where(eq(veiculos.id, veiculoAtivo.id));
      await recarregarVeiculos();
      setModalKmAberto(false);
      toast.sucesso(
        "Hodômetro atualizado",
        `Novo registro: ${formatarKm(kmNum)}`
      );
    } catch {
      toast.erro("Erro ao salvar", "Não foi possível atualizar o hodômetro.");
    } finally {
      setSalvandoKm(false);
    }
  }

  function renderIconeVeiculo(tipo: string) {
    if (tipo === "MOTO") return <Bike size={25} color={colors.primary} />;
    if (tipo === "CAMINHAO") return <Truck size={25} color={colors.primary} />;
    return <Car size={25} color={colors.primary} />;
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Bar */}
        <FadeInView delay={0} offsetY={8} style={styles.topBar}>
          <View>
            <View style={{ flexDirection: "row", alignItems: "baseline" }}>
              <Text style={[styles.brand, { color: colors.textHigh }]}>
                Wise
              </Text>
              <Text style={[styles.brand, { color: colors.primary }]}>KM</Text>
            </View>
            <Text style={[styles.subBrand, { color: colors.textLow }]}>
              Painel do seu veículo
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <ScalePressable
              onPress={() => router.push("/veiculos")}
              style={[
                styles.garagemBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <ArrowLeftRight size={15} color={colors.primary} />
              <Text
                style={[styles.garagemBtnText, { color: colors.textHigh }]}
              >
                Garagem ({listaVeiculos.length})
              </Text>
            </ScalePressable>

            <ScalePressable
              onPress={() => router.push("/configuracoes" as Href)}
              accessibilityLabel="Configurações"
              style={[
                styles.iconBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Settings size={20} color={colors.textHigh} />
            </ScalePressable>
          </View>
        </FadeInView>

        {!veiculoAtivo ? (
          <FadeInView delay={80}>
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Car size={34} color={colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.textHigh }]}>
                Nenhum veículo na garagem
              </Text>
              <Text style={[styles.emptySub, { color: colors.textLow }]}>
                Cadastre seu primeiro carro, moto ou caminhão para acompanhar os custos por KM e as próximas revisões.
              </Text>
              <ScalePressable
                onPress={() => router.push("/veiculos/novo")}
                style={[styles.primaryPill, { backgroundColor: colors.primary }]}
              >
                <Plus size={20} color={isDark ? "#090D16" : "#FFFFFF"} />
                <Text
                  style={[
                    styles.primaryPillText,
                    { color: isDark ? "#090D16" : "#FFFFFF" },
                  ]}
                >
                  Cadastrar meu veículo
                </Text>
              </ScalePressable>
            </View>
          </FadeInView>
        ) : (
          <View style={{ gap: 18 }}>
            {/* Card Principal do Veículo */}
            <FadeInView delay={50}>
              <View
                style={[
                  styles.heroCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    shadowColor: colors.shadowColor,
                    shadowOpacity: isDark ? 0.25 : 0.06,
                  },
                ]}
              >
                <View style={styles.heroHeader}>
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
                        styles.veiculoIconBox,
                        { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      {renderIconeVeiculo(veiculoAtivo.tipo)}
                    </View>
                    <View style={{ flex: 1 }}>
                      <View
                        style={[
                          styles.badgeRow,
                          { backgroundColor: colors.primarySoft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            { color: colors.primary },
                          ]}
                        >
                          {labelTipoVeiculo(veiculoAtivo.tipo)} •{" "}
                          {labelPerfilCusto(veiculoAtivo.perfilCusto)}
                        </Text>
                      </View>
                      <Text
                        style={[styles.fipeMeta, { color: colors.textLow }]}
                        numberOfLines={1}
                      >
                        Ano {veiculoAtivo.ano} • FIPE {veiculoAtivo.codigoFipe}
                      </Text>
                    </View>
                  </View>

                  <ScalePressable
                    onPress={() =>
                      router.push(`/veiculos/editar/${veiculoAtivo.id}`)
                    }
                    accessibilityLabel="Editar veículo"
                    style={[
                      styles.editIconBtn,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Pencil size={17} color={colors.textHigh} />
                  </ScalePressable>
                </View>

                <View style={{ marginTop: 14 }}>
                  {veiculoAtivo.apelido ? (
                    <Text
                      style={[styles.apelido, { color: colors.primary }]}
                    >
                      {veiculoAtivo.apelido}
                    </Text>
                  ) : null}
                  <Text
                    style={[styles.modeloNome, { color: colors.textHigh }]}
                  >
                    {veiculoAtivo.marca} {veiculoAtivo.modelo}
                  </Text>
                </View>

                <View
                  style={[
                    styles.heroMetricsRow,
                    { borderTopColor: colors.border },
                  ]}
                >
                  <ScalePressable
                    onPress={abrirModalKm}
                    style={[
                      styles.heroMetricTile,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.metricLabelRow}>
                      <Text
                        style={[styles.metricLabel, { color: colors.textLow }]}
                      >
                        Hodômetro
                      </Text>
                      <Gauge size={15} color={colors.primary} />
                    </View>
                    <Text
                      style={[styles.metricValue, { color: colors.textHigh }]}
                    >
                      {formatarKm(veiculoAtivo.hodometroAtual)}
                    </Text>
                    <Text
                      style={[styles.metricHint, { color: colors.primary }]}
                    >
                      Toque para atualizar
                    </Text>
                  </ScalePressable>

                  <View
                    style={[
                      styles.heroMetricTile,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.metricLabel, { color: colors.textLow }]}
                    >
                      Valor FIPE
                    </Text>
                    <Text
                      style={[styles.metricValue, { color: colors.textHigh }]}
                    >
                      {formatarMoeda(veiculoAtivo.valorFipeAtual)}
                    </Text>
                    <Text
                      style={[styles.metricHint, { color: colors.textLow }]}
                    >
                      Referência atual
                    </Text>
                  </View>
                </View>
              </View>
            </FadeInView>

            {/* Resumo Financeiro — Grid 2x2 */}
            <FadeInView delay={110}>
              <Text style={[styles.sectionTitle, { color: colors.textLow }]}>
                Resumo Financeiro
              </Text>
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View
                    style={[
                      styles.kpiCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.kpiIcon,
                        { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      <Gauge size={17} color={colors.primary} />
                    </View>
                    <Text
                      style={[styles.kpiLabel, { color: colors.textLow }]}
                    >
                      Custo Variável
                    </Text>
                    <Text
                      style={[styles.kpiValue, { color: colors.textHigh }]}
                    >
                      {formatarMoeda(resumoFinanceiro.custoVariavelPorKm)}
                    </Text>
                    <Text
                      style={[styles.kpiSub, { color: colors.textLow }]}
                    >
                      por km rodado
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
                    <View
                      style={[
                        styles.kpiIcon,
                        { backgroundColor: colors.surfaceAlt },
                      ]}
                    >
                      <Wallet size={17} color={colors.textHigh} />
                    </View>
                    <Text
                      style={[styles.kpiLabel, { color: colors.textLow }]}
                    >
                      Custo Fixo
                    </Text>
                    <Text
                      style={[styles.kpiValue, { color: colors.textHigh }]}
                    >
                      {formatarMoeda(resumoFinanceiro.custoFixoNoPeriodo)}
                    </Text>
                    <Text
                      style={[styles.kpiSub, { color: colors.textLow }]}
                    >
                      por mês
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: 10 }}>
                  <View
                    style={[
                      styles.kpiCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.kpiIcon,
                        { backgroundColor: colors.surfaceAlt },
                      ]}
                    >
                      <Route size={17} color={colors.textHigh} />
                    </View>
                    <Text
                      style={[styles.kpiLabel, { color: colors.textLow }]}
                    >
                      Rodagem Mensal
                    </Text>
                    <Text
                      style={[styles.kpiValue, { color: colors.textHigh }]}
                    >
                      {formatarKm(mediaMensalExibicao)}
                    </Text>
                    <Text
                      style={[styles.kpiSub, { color: colors.textLow }]}
                    >
                      {veiculoAtivo.kmMediaMensal
                        ? "média informada"
                        : "padrão estimado"}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.kpiCard,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.kpiIcon,
                        {
                          backgroundColor: isDark
                            ? "rgba(56, 189, 248, 0.2)"
                            : "#FFFFFF",
                        },
                      ]}
                    >
                      <TrendingUp size={17} color={colors.primary} />
                    </View>
                    <Text
                      style={[
                        styles.kpiLabel,
                        { color: colors.primary, fontWeight: "700" },
                      ]}
                    >
                      Custo Total Mensal
                    </Text>
                    <Text
                      style={[styles.kpiValue, { color: colors.textHigh }]}
                    >
                      {formatarMoeda(resumoFinanceiro.custoTotalNoPeriodo)}
                    </Text>
                    <Text
                      style={[styles.kpiSub, { color: colors.primary }]}
                    >
                      fixo + variável
                    </Text>
                  </View>
                </View>
              </View>
            </FadeInView>

            {/* Próximas Manutenções */}
            <FadeInView delay={170}>
              <View
                style={[
                  styles.sectionCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.sectionCardHeader}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text
                      style={[
                        styles.sectionCardTitle,
                        { color: colors.textHigh },
                      ]}
                    >
                      Próximas Manutenções
                    </Text>
                    <Text
                      style={[styles.sectionCardSub, { color: colors.textLow }]}
                    >
                      Itens mecânicos mais próximos da troca
                    </Text>
                  </View>

                  <ScalePressable
                    onPress={() => router.push("/(tabs)/saude")}
                    style={[
                      styles.verTodasPill,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Text
                      style={[styles.verTodasText, { color: colors.primary }]}
                    >
                      Ver todas
                    </Text>
                  </ScalePressable>
                </View>

                {proximasManutencoes.length === 0 ? (
                  <View
                    style={[
                      styles.manutEmpty,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <CheckCircle2 size={26} color={colors.success} />
                    <Text
                      style={[
                        styles.manutEmptyTitle,
                        { color: colors.textHigh },
                      ]}
                    >
                      Nenhuma peça cadastrada ainda
                    </Text>
                    <Text
                      style={[
                        styles.manutEmptySub,
                        { color: colors.textLow },
                      ]}
                    >
                      Adicione as peças e revisões para acompanhar os vencimentos aqui.
                    </Text>
                    <ScalePressable
                      onPress={() => router.push("/custos")}
                      style={[
                        styles.smallPrimaryPill,
                        { backgroundColor: colors.primary },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: "700",
                          color: isDark ? "#090D16" : "#FFFFFF",
                        }}
                      >
                        Cadastrar Peças & Custos
                      </Text>
                    </ScalePressable>
                  </View>
                ) : (
                  <View style={{ gap: 10 }}>
                    {proximasManutencoes.map((info) => {
                      const corBarra =
                        info.status === "VENCIDO"
                          ? colors.danger
                          : info.status === "ATENCAO"
                          ? colors.warning
                          : colors.success;
                      const bgStatus =
                        info.status === "VENCIDO"
                          ? colors.dangerSoft
                          : info.status === "ATENCAO"
                          ? colors.warningSoft
                          : colors.successSoft;

                      const textoPrazo =
                        info.kmRestantes !== null
                          ? info.kmRestantes >= 0
                            ? `Faltam ${formatarKm(info.kmRestantes)}`
                            : `Vencido há ${formatarKm(
                                Math.abs(info.kmRestantes)
                              )}`
                          : info.diasRestantes !== null
                          ? info.diasRestantes >= 0
                            ? `Faltam ${info.diasRestantes} dias`
                            : `Vencido há ${Math.abs(info.diasRestantes)} dias`
                          : "Monitorado";

                      return (
                        <ScalePressable
                          key={info.item.id}
                          onPress={() => router.push("/(tabs)/saude")}
                          style={[
                            styles.manutItem,
                            {
                              backgroundColor: colors.surfaceAlt,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <View style={styles.manutItemTop}>
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.manutNome,
                                { color: colors.textHigh },
                              ]}
                            >
                              {info.item.nome}
                            </Text>
                            <View
                              style={[
                                styles.statusPill,
                                { backgroundColor: bgStatus },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusPillText,
                                  { color: corBarra },
                                ]}
                              >
                                {info.status === "VENCIDO"
                                  ? "Vencido"
                                  : info.status === "ATENCAO"
                                  ? "Atenção"
                                  : `${Math.round(info.saudeRestantePct)}%`}
                              </Text>
                            </View>
                          </View>

                          <View
                            style={[
                              styles.progressTrack,
                              { backgroundColor: colors.background },
                            ]}
                          >
                            <View
                              style={{
                                width: `${Math.max(info.saudeRestantePct, 5)}%`,
                                backgroundColor: corBarra,
                                height: "100%",
                                borderRadius: 999,
                              }}
                            />
                          </View>

                          <View style={styles.manutItemBottom}>
                            <Text
                              style={[
                                styles.manutMeta,
                                { color: colors.textLow },
                              ]}
                            >
                              {textoPrazo}
                            </Text>
                            <Text
                              style={[
                                styles.manutValor,
                                { color: colors.textHigh },
                              ]}
                            >
                              {formatarMoeda(info.item.valorAtual)}
                            </Text>
                          </View>
                        </ScalePressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </FadeInView>

            {/* Acesso Rápido (Largura total — zero texto cortado) */}
            <FadeInView delay={220}>
              <Text style={[styles.sectionTitle, { color: colors.textLow }]}>
                Acesso Rápido
              </Text>
              <View style={{ gap: 10 }}>
                <ScalePressable
                  onPress={() => router.push("/custos")}
                  style={[
                    styles.actionCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.actionIconBox,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Wrench size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.actionTitle, { color: colors.textHigh }]}
                    >
                      Peças & Custos
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.actionSub, { color: colors.textLow }]}
                    >
                      Gerencie peças, fixos e combustível
                    </Text>
                  </View>
                  <ChevronRight size={20} color={colors.textLow} />
                </ScalePressable>

                <ScalePressable
                  onPress={() => router.push("/manutencoes" as Href)}
                  style={[
                    styles.actionCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.actionIconBox,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <FileText size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text
                      numberOfLines={1}
                      style={[styles.actionTitle, { color: colors.textHigh }]}
                    >
                      PDF de Manutenções
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.actionSub, { color: colors.textLow }]}
                    >
                      Histórico, notas fiscais e relatório
                    </Text>
                  </View>
                  <ChevronRight size={20} color={colors.textLow} />
                </ScalePressable>
              </View>
            </FadeInView>
          </View>
        )}
      </ScrollView>

      {/* Modal Atualizar Hodômetro */}
      <Modal
        visible={modalKmAberto}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setModalKmAberto(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setModalKmAberto(false)}
          />
          <Animated.View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.shadowColor,
              },
            ]}
          >
            <View
              style={[
                styles.modalIconBadge,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Gauge size={24} color={colors.primary} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.textHigh }]}>
              Atualizar Hodômetro
            </Text>
            <Text style={[styles.modalSub, { color: colors.textLow }]}>
              Informe a quilometragem atual exibida no painel do veículo.
            </Text>

            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                },
              ]}
            >
              <TextInput
                value={novoKmStr}
                onChangeText={setNovoKmStr}
                keyboardType="number-pad"
                autoFocus
                placeholder="Ex.: 85400"
                placeholderTextColor={colors.textLow}
                style={[styles.input, { color: colors.textHigh }]}
              />
              <Text style={[styles.inputSuffix, { color: colors.textLow }]}>
                km
              </Text>
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable
                onPress={() => setModalKmAberto(false)}
                style={[
                  styles.modalBtn,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
                ]}
              >
                <Text
                  style={[styles.modalBtnText, { color: colors.textHigh }]}
                >
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSalvarKmRapido}
                disabled={salvandoKm}
                style={[
                  styles.modalBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: salvandoKm ? 0.7 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modalBtnText,
                    {
                      color: isDark ? "#090D16" : "#FFFFFF",
                      fontWeight: "700",
                    },
                  ]}
                >
                  {salvandoKm ? "Salvando..." : "Salvar KM"}
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  brand: {
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  subBrand: {
    fontSize: 13.5,
    fontWeight: "500",
    marginTop: 1,
  },
  garagemBtn: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 999,
    gap: 7,
  },
  garagemBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: "dashed",
    padding: 32,
    alignItems: "center",
    marginTop: 12,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 21,
    fontWeight: "700",
    textAlign: "center",
  },
  emptySub: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 22,
  },
  primaryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 26,
    height: 50,
    borderRadius: 999,
  },
  primaryPillText: {
    fontSize: 15,
    fontWeight: "700",
  },
  heroCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 4,
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  veiculoIconBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  badgeRow: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 4,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  fipeMeta: {
    fontSize: 12.5,
    fontWeight: "500",
  },
  editIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  apelido: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 2,
  },
  modeloNome: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  heroMetricsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  heroMetricTile: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
  },
  metricLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  metricValue: {
    fontSize: 17.5,
    fontWeight: "800",
    marginTop: 4,
    fontVariant: ["tabular-nums"],
  },
  metricHint: {
    fontSize: 11.5,
    fontWeight: "600",
    marginTop: 3,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.9,
    textTransform: "uppercase",
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  kpiIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 3,
    fontVariant: ["tabular-nums"],
    letterSpacing: -0.3,
  },
  kpiSub: {
    fontSize: 11.5,
    fontWeight: "500",
    marginTop: 2,
  },
  sectionCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
  },
  sectionCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sectionCardTitle: {
    fontSize: 17.5,
    fontWeight: "700",
  },
  sectionCardSub: {
    fontSize: 13,
    marginTop: 2,
  },
  verTodasPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  verTodasText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  manutEmpty: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  manutEmptyTitle: {
    fontSize: 15,
    fontWeight: "700",
    marginTop: 10,
    textAlign: "center",
  },
  manutEmptySub: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 14,
  },
  smallPrimaryPill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  manutItem: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
  },
  manutItemTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  manutNome: {
    fontSize: 15,
    fontWeight: "700",
    flex: 1,
    paddingRight: 10,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  progressTrack: {
    height: 8,
    width: "100%",
    borderRadius: 999,
    overflow: "hidden",
    marginBottom: 8,
  },
  manutItemBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  manutMeta: {
    fontSize: 12.5,
    fontWeight: "500",
  },
  manutValor: {
    fontSize: 13.5,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  actionCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
  },
  actionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  actionTitle: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  actionSub: {
    fontSize: 13,
    marginTop: 2,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(2, 6, 23, 0.68)",
  },
  modalCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 16,
  },
  modalIconBadge: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  modalSub: {
    fontSize: 14.5,
    lineHeight: 21,
    marginTop: 6,
    marginBottom: 18,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 54,
    marginBottom: 20,
  },
  input: {
    flex: 1,
    fontSize: 20,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  inputSuffix: {
    fontSize: 15,
    fontWeight: "600",
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
