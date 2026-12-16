import { eq } from "drizzle-orm";
import { useFocusEffect, useRouter } from "expo-router";
import {
  ArrowLeftRight,
  Calculator,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Scale,
  Share2,
  Trophy,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../contexts/VeiculoContext";
import {
  CategoriaCusto,
  formatarNomeCategoria,
} from "../../core/catalogoCustos";
import {
  calcularAnaliseFinanceira,
  PERIODOS_CONFIG,
  PeriodoSimulacao,
} from "../../core/motorMatematico";
import {
  calcularResumoRotina,
  carregarRotinaVeiculo,
  DiaRotina,
  salvarRotinaVeiculo,
} from "../../core/rotinaSemanal";
import { db } from "../../db/client";
import { ItemCusto, itensCusto, veiculos } from "../../db/schema";
import { formatarKm, formatarMoeda } from "../../utils/formatadores";

type AbaInterna = "SIMULADOR" | "ROTINA" | "COMPARADOR";

const CORES_CATEGORIA: Record<CategoriaCusto, string> = {
  MANUTENCAO: "#0EA5E9",
  COMBUSTIVEL: "#F59E0B",
  DOCUMENTACAO: "#22C55E",
  CUSTOS_FIXOS: "#8B5CF6",
  OUTROS: "#64748B",
};

export default function SimuladorScreen() {
  const router = useRouter();
  const { listaVeiculos, veiculoAtivo, recarregarVeiculos } = useVeiculo();

  const [abaInterna, setAbaInterna] = useState<AbaInterna>("SIMULADOR");
  const [custosAtivo, setCustosAtivo] = useState<ItemCusto[]>([]);

  // ── Estados Aba 1: Simulador Multi-Período ──────────────────────────────
  const [periodo, setPeriodo] = useState<PeriodoSimulacao>("MENSAL");
  const [diasPersonalizadosStr, setDiasPersonalizadosStr] = useState("15");
  const [modoEntrada, setModoEntrada] = useState<"KM" | "ORCAMENTO">("KM");
  const [kmInputStr, setKmInputStr] = useState("1000");
  const [orcamentoInputStr, setOrcamentoInputStr] = useState("");
  const [categoriasAbertas, setCategoriasAbertas] = useState<
    Record<string, boolean>
  >({});

  // ── Estados Aba 2: Rotina Semanal Seg–Dom ───────────────────────────────
  const [rotinaDias, setRotinaDias] = useState<DiaRotina[]>([]);
  const [rotinaSalvaFeedback, setRotinaSalvaFeedback] = useState(false);

  // ── Estados Aba 3: Comparador Multi-Veículos ────────────────────────────
  const [veiculoAId, setVeiculoAId] = useState<string>("");
  const [veiculoBId, setVeiculoBId] = useState<string>("");
  const [kmComparacaoStr, setKmComparacaoStr] = useState("1200");
  const [todosCustosMapa, setTodosCustosMapa] = useState<
    Record<string, ItemCusto[]>
  >({});

  const carregarDadosTela = useCallback(async () => {
    if (!veiculoAtivo) {
      setCustosAtivo([]);
      return;
    }

    const itens = await db
      .select()
      .from(itensCusto)
      .where(eq(itensCusto.veiculoId, veiculoAtivo.id));
    setCustosAtivo(itens);

    // Se o veículo tem média mensal e o input ainda está padrão, sincroniza
    if (veiculoAtivo.kmMediaMensal && veiculoAtivo.kmMediaMensal > 0) {
      setKmInputStr(String(veiculoAtivo.kmMediaMensal));
    }

    // Carrega rotina semanal do veículo ativo
    setRotinaDias(carregarRotinaVeiculo(veiculoAtivo.id));

    // Carrega custos de todos os veículos para o Comparador
    const todosItens = await db.select().from(itensCusto);
    const agrupado: Record<string, ItemCusto[]> = {};
    todosItens.forEach((it) => {
      if (!agrupado[it.veiculoId]) agrupado[it.veiculoId] = [];
      agrupado[it.veiculoId].push(it);
    });
    setTodosCustosMapa(agrupado);

    // Define seleção inicial do comparador
    if (listaVeiculos.length >= 1) {
      setVeiculoAId((prev) =>
        listaVeiculos.some((v) => v.id === prev) ? prev : veiculoAtivo.id
      );
    }
    if (listaVeiculos.length >= 2) {
      setVeiculoBId((prev) => {
        if (listaVeiculos.some((v) => v.id === prev) && prev !== veiculoAtivo.id) {
          return prev;
        }
        const outro = listaVeiculos.find((v) => v.id !== veiculoAtivo.id);
        return outro ? outro.id : listaVeiculos[0].id;
      });
    }
  }, [veiculoAtivo, listaVeiculos]);

  useFocusEffect(
    useCallback(() => {
      carregarDadosTela();
    }, [carregarDadosTela])
  );

  // ── Cálculo Aba 1: Simulador ────────────────────────────────────────────
  const diasAtivosPeriodo = useMemo(() => {
    if (periodo === "PERSONALIZADO") {
      const n = parseInt(diasPersonalizadosStr.replace(/\D/g, ""), 10);
      return n && n > 0 ? n : 1;
    }
    return PERIODOS_CONFIG.find((p) => p.id === periodo)?.diasPadrao ?? 30;
  }, [periodo, diasPersonalizadosStr]);

  const analise = useMemo(() => {
    const kmNum = parseFloat(kmInputStr.replace(",", "."));
    const orcNum = parseFloat(orcamentoInputStr.replace(",", "."));

    return calcularAnaliseFinanceira({
      custos: custosAtivo,
      diasPeriodo: diasAtivosPeriodo,
      kmInformadoPeriodo:
        modoEntrada === "KM" ? (isNaN(kmNum) ? 0 : kmNum) : null,
      orcamentoInformadoPeriodo:
        modoEntrada === "ORCAMENTO" ? (isNaN(orcNum) ? 0 : orcNum) : null,
    });
  }, [
    custosAtivo,
    diasAtivosPeriodo,
    modoEntrada,
    kmInputStr,
    orcamentoInputStr,
  ]);

  function trocarPeriodo(novoPeriodo: PeriodoSimulacao) {
    const diasAntigos = diasAtivosPeriodo;
    const diasNovos =
      novoPeriodo === "PERSONALIZADO"
        ? Math.max(1, parseInt(diasPersonalizadosStr.replace(/\D/g, ""), 10) || 15)
        : PERIODOS_CONFIG.find((p) => p.id === novoPeriodo)?.diasPadrao ?? 30;

    // Ajusta proporcionalmente o KM ou Orçamento digitado ao trocar de período
    if (modoEntrada === "KM") {
      const kmAtual = parseFloat(kmInputStr.replace(",", ".")) || 0;
      const kmAjustado = Math.round((kmAtual / diasAntigos) * diasNovos);
      setKmInputStr(String(kmAjustado));
    } else {
      const orcAtual = parseFloat(orcamentoInputStr.replace(",", ".")) || 0;
      if (orcAtual > 0) {
        const orcAjustado = ((orcAtual / diasAntigos) * diasNovos).toFixed(2);
        setOrcamentoInputStr(orcAjustado);
      }
    }

    setPeriodo(novoPeriodo);
  }

  async function compartilharResumo() {
    if (!veiculoAtivo) return;
    const labelPeriodo =
      periodo === "PERSONALIZADO"
        ? `${diasAtivosPeriodo} dias`
        : PERIODOS_CONFIG.find((p) => p.id === periodo)?.label ?? "Mensal";

    let msg = `📊 *WISEKM — SIMULAÇÃO FINANCEIRA*\n`;
    msg += `🚘 Veículo: ${veiculoAtivo.marca} ${veiculoAtivo.modelo} (${veiculoAtivo.ano})\n`;
    msg += `⏱️ Período: ${labelPeriodo} (${Math.round(analise.kmSimuladoPeriodo).toLocaleString("pt-BR")} km)\n\n`;
    msg += `💰 *RESUMO DE CUSTOS*\n`;
    msg += `• Custo Variável/KM: ${formatarMoeda(analise.custoVariavelPorKm)}/km\n`;
    msg += `• Custo Efetivo Total/KM: ${formatarMoeda(analise.custoEfetivoPorKm)}/km\n`;
    msg += `• Custos Variáveis: ${formatarMoeda(analise.custoVariavelNoPeriodo)}\n`;
    msg += `• Custos Fixos/Temporais: ${formatarMoeda(analise.custoFixoNoPeriodo)}\n`;
    msg += `• *TOTAL NO PERÍODO: ${formatarMoeda(analise.custoTotalNoPeriodo)}*\n\n`;

    if (analise.categorias.length > 0) {
      msg += `🗂️ *POR CATEGORIA*\n`;
      analise.categorias.forEach((c) => {
        msg += `• ${formatarNomeCategoria(c.categoria)}: ${formatarMoeda(
          c.totalNoPeriodo
        )} (${c.percentual.toFixed(0)}%)\n`;
      });
    }

    await Share.share({ message: msg });
  }

  // ── Cálculo Aba 2: Rotina Semanal ───────────────────────────────────────
  const resumoRotina = useMemo(
    () => calcularResumoRotina(rotinaDias),
    [rotinaDias]
  );

  const analiseRotinaMensal = useMemo(
    () =>
      calcularAnaliseFinanceira({
        custos: custosAtivo,
        diasPeriodo: 30,
        kmInformadoPeriodo: resumoRotina.kmMensalProjetado,
      }),
    [custosAtivo, resumoRotina.kmMensalProjetado]
  );

  function atualizarDiaRotina(
    diaSemana: number,
    campo: "km" | "descricao",
    valor: string
  ) {
    setRotinaSalvaFeedback(false);
    setRotinaDias((prev) =>
      prev.map((d) => {
        if (d.diaSemana !== diaSemana) return d;
        if (campo === "km") {
          const num = parseFloat(valor.replace(",", "."));
          return { ...d, km: isNaN(num) || num < 0 ? 0 : num };
        }
        return { ...d, descricao: valor };
      })
    );
  }

  function replicarSegundaParaUteis() {
    const segunda = rotinaDias.find((d) => d.diaSemana === 0);
    if (!segunda) return;
    setRotinaSalvaFeedback(false);
    setRotinaDias((prev) =>
      prev.map((d) =>
        d.diaSemana >= 1 && d.diaSemana <= 4
          ? { ...d, km: segunda.km, descricao: segunda.descricao }
          : d
      )
    );
  }

  async function handleSalvarRotina(aplicarMediaNoVeiculo: boolean) {
    if (!veiculoAtivo) return;
    salvarRotinaVeiculo(veiculoAtivo.id, rotinaDias);

    if (aplicarMediaNoVeiculo) {
      const mediaArredondada = Math.round(resumoRotina.kmMensalProjetado);
      await db
        .update(veiculos)
        .set({
          kmMediaMensal: mediaArredondada > 0 ? mediaArredondada : null,
          atualizadoEm: Date.now(),
        })
        .where(eq(veiculos.id, veiculoAtivo.id));
      await recarregarVeiculos();
      setKmInputStr(String(mediaArredondada));
      Alert.alert(
        "Rotina e Média Salvas",
        `Sua rotina semanal foi salva e a média mensal de ${formatarKm(
          mediaArredondada
        )}/mês foi vinculada ao veículo.`
      );
    } else {
      setRotinaSalvaFeedback(true);
    }
  }

  // ── Cálculo Aba 3: Comparador Multi-Veículos ────────────────────────────
  const dadosComparador = useMemo(() => {
    const kmComp = Math.max(0, parseFloat(kmComparacaoStr.replace(",", ".")) || 0);
    const vA = listaVeiculos.find((v) => v.id === veiculoAId) ?? null;
    const vB = listaVeiculos.find((v) => v.id === veiculoBId) ?? null;

    if (!vA || !vB) return null;

    const analiseA = calcularAnaliseFinanceira({
      custos: todosCustosMapa[vA.id] ?? [],
      diasPeriodo: 30,
      kmInformadoPeriodo: kmComp,
    });

    const analiseB = calcularAnaliseFinanceira({
      custos: todosCustosMapa[vB.id] ?? [],
      diasPeriodo: 30,
      kmInformadoPeriodo: kmComp,
    });

    const diffMensal = Math.abs(
      analiseA.custoTotalNoPeriodo - analiseB.custoTotalNoPeriodo
    );
    const maisEconomico =
      analiseA.custoTotalNoPeriodo < analiseB.custoTotalNoPeriodo
        ? "A"
        : analiseB.custoTotalNoPeriodo < analiseA.custoTotalNoPeriodo
        ? "B"
        : "EMPATE";

    return {
      kmComp,
      vA,
      vB,
      analiseA,
      analiseB,
      diffMensal,
      diffAnual: diffMensal * 12,
      maisEconomico,
    };
  }, [kmComparacaoStr, listaVeiculos, veiculoAId, veiculoBId, todosCustosMapa]);

  if (!veiculoAtivo) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center p-6">
        <Calculator size={36} color="#0EA5E9" />
        <Text className="text-heading-2 text-text-high mt-3 text-center">
          Nenhum veículo ativo
        </Text>
        <Text className="text-caption text-text-low text-center mt-1 mb-5">
          Cadastre um veículo na garagem para usar o simulador financeiro.
        </Text>
        <Pressable
          onPress={() => router.push("/veiculos/novo")}
          className="bg-primary px-6 py-3.5 rounded-full"
        >
          <Text className="text-base font-semibold text-white">
            Cadastrar Veículo
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const sufixoAtual =
    periodo === "PERSONALIZADO"
      ? `/${diasAtivosPeriodo}d`
      : PERIODOS_CONFIG.find((p) => p.id === periodo)?.sufixo ?? "/mês";

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Cabeçalho */}
      <View className="px-4 pt-3 pb-3 bg-surface border-b border-border">
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-1 pr-2">
            <Text className="text-heading-1 text-text-high">Simulador</Text>
            <Text numberOfLines={1} className="text-xs text-text-low">
              {veiculoAtivo.marca} {veiculoAtivo.modelo} •{" "}
              {custosAtivo.length}{" "}
              {custosAtivo.length === 1 ? "item mapeado" : "itens mapeados"}
            </Text>
          </View>

          {custosAtivo.length === 0 && (
            <Pressable
              onPress={() => router.push("/custos/hub-importacao")}
              className="bg-primary px-3.5 py-2 rounded-full"
            >
              <Text className="text-xs font-bold text-white">
                Mapear Custos
              </Text>
            </Pressable>
          )}
        </View>

        {/* Seletor das 3 Ferramentas */}
        <View className="flex-row bg-background p-1 rounded-full border border-border">
          {[
            { id: "SIMULADOR" as AbaInterna, label: "Multi-Período", Icon: Calculator },
            { id: "ROTINA" as AbaInterna, label: "Rotina Seg–Dom", Icon: CalendarRange },
            { id: "COMPARADOR" as AbaInterna, label: "Comparador", Icon: Scale },
          ].map(({ id, label, Icon }) => {
            const ativo = abaInterna === id;
            return (
              <Pressable
                key={id}
                onPress={() => setAbaInterna(id)}
                className={`flex-1 py-2 rounded-full flex-row items-center justify-center ${
                  ativo ? "bg-primary" : ""
                }`}
              >
                <Icon size={14} color={ativo ? "#FFFFFF" : "#64748B"} />
                <Text
                  className={`text-xs font-semibold ml-1.5 ${
                    ativo ? "text-white" : "text-text-low"
                  }`}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* =================================================================== */}
      {/* ABA 1: SIMULADOR MULTI-PERÍODO & ORÇAMENTO                          */}
      {/* =================================================================== */}
      {abaInterna === "SIMULADOR" && (
        <ScrollView
          className="flex-1 px-4 pt-4"
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {custosAtivo.length === 0 ? (
            <View className="bg-surface border border-dashed border-border rounded-md p-7 items-center mt-2">
              <Layers size={32} color="#0EA5E9" />
              <Text className="text-heading-2 text-text-high text-center mt-3">
                Faltam peças e despesas mapeadas
              </Text>
              <Text className="text-caption text-text-low text-center mt-1 mb-5">
                Importe um perfil pronto ou cadastre combustível, seguro e revisões para simular com precisão.
              </Text>
              <Pressable
                onPress={() => router.push("/custos/hub-importacao")}
                className="bg-primary px-6 py-3.5 rounded-full"
              >
                <Text className="text-base font-bold text-white">
                  Importar Custos Agora
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="gap-4">
              {/* Seletor de Horizonte Temporal */}
              <View className="bg-surface border border-border rounded-md p-4">
                <Text className="text-xs font-bold text-text-low uppercase mb-2.5">
                  1. Horizonte de Simulação
                </Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {PERIODOS_CONFIG.map((p) => {
                    const ativo = periodo === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        onPress={() => trocarPeriodo(p.id)}
                        className={`px-3 py-2 rounded-full border ${
                          ativo
                            ? "bg-primary border-primary"
                            : "bg-background border-border"
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            ativo ? "text-white" : "text-text-high"
                          }`}
                        >
                          {p.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {periodo === "PERSONALIZADO" && (
                  <View className="mt-3 flex-row items-center gap-2">
                    <Text className="text-caption text-text-low">
                      Quantidade de dias:
                    </Text>
                    <TextInput
                      value={diasPersonalizadosStr}
                      onChangeText={setDiasPersonalizadosStr}
                      keyboardType="number-pad"
                      className="border border-border rounded-sm px-3 py-1.5 bg-background text-base font-bold text-text-high w-24 text-center"
                    />
                  </View>
                )}

                {/* Alternador KM vs Orçamento */}
                <Text className="text-xs font-bold text-text-low uppercase mt-4 mb-2">
                  2. Base do Cálculo
                </Text>
                <View className="flex-row gap-2 mb-3">
                  <Pressable
                    onPress={() => setModoEntrada("KM")}
                    className={`flex-1 py-2.5 rounded-sm border items-center ${
                      modoEntrada === "KM"
                        ? "bg-primary-10 border-primary"
                        : "bg-background border-border"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        modoEntrada === "KM" ? "text-primary" : "text-text-low"
                      }`}
                    >
                      Por Distância (KM)
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setModoEntrada("ORCAMENTO")}
                    className={`flex-1 py-2.5 rounded-sm border items-center ${
                      modoEntrada === "ORCAMENTO"
                        ? "bg-primary-10 border-primary"
                        : "bg-background border-border"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        modoEntrada === "ORCAMENTO"
                          ? "text-primary"
                          : "text-text-low"
                      }`}
                    >
                      Por Orçamento (R$)
                    </Text>
                  </Pressable>
                </View>

                {modoEntrada === "KM" ? (
                  <View>
                    <View className="flex-row items-center border border-border rounded-sm bg-background px-3.5 py-2.5">
                      <TextInput
                        value={kmInputStr}
                        onChangeText={setKmInputStr}
                        keyboardType="numeric"
                        placeholder="Ex.: 1000"
                        placeholderTextColor="#94A3B8"
                        className="flex-1 text-heading-2 text-text-high"
                      />
                      <Text className="text-caption font-bold text-text-low">
                        km {sufixoAtual}
                      </Text>
                    </View>
                    {resumoRotina.kmSemanal > 0 && (
                      <Pressable
                        onPress={() => {
                          const kmRotinaNoPeriodo = Math.round(
                            (resumoRotina.kmSemanal / 7) * diasAtivosPeriodo
                          );
                          setKmInputStr(String(kmRotinaNoPeriodo));
                        }}
                        className="mt-2 self-start bg-primary-10 px-3 py-1 rounded-full"
                      >
                        <Text className="text-xs font-semibold text-primary">
                          Usar minha rotina semanal (
                          {Math.round(
                            (resumoRotina.kmSemanal / 7) * diasAtivosPeriodo
                          )}{" "}
                          km)
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ) : (
                  <View className="flex-row items-center border border-border rounded-sm bg-background px-3.5 py-2.5">
                    <Text className="text-caption font-bold text-text-low mr-2">
                      R$
                    </Text>
                    <TextInput
                      value={orcamentoInputStr}
                      onChangeText={setOrcamentoInputStr}
                      keyboardType="numeric"
                      placeholder="Ex.: 950.00"
                      placeholderTextColor="#94A3B8"
                      className="flex-1 text-heading-2 text-text-high"
                    />
                    <Text className="text-caption font-bold text-text-low">
                      {sufixoAtual}
                    </Text>
                  </View>
                )}

                {analise.alertaOrcamento && (
                  <View className="mt-3 bg-danger/10 border border-danger/30 rounded-sm p-3">
                    <Text className="text-xs font-semibold text-danger">
                      {analise.alertaOrcamento}
                    </Text>
                  </View>
                )}
              </View>

              {/* Cards KPI */}
              <View className="flex-row gap-3">
                <View className="flex-1 bg-surface border border-border rounded-md p-4">
                  <Text className="text-[11px] font-bold text-text-low uppercase">
                    Custo Variável / KM
                  </Text>
                  <Text className="text-heading-2 text-text-high mt-1">
                    {formatarMoeda(analise.custoVariavelPorKm)}
                    <Text className="text-xs text-text-low">/km</Text>
                  </Text>
                  <Text className="text-[11px] text-text-low mt-1">
                    Efetivo c/ fixos: {formatarMoeda(analise.custoEfetivoPorKm)}/km
                  </Text>
                </View>

                <View className="flex-1 bg-primary-10 border border-primary/30 rounded-md p-4">
                  <Text className="text-[11px] font-bold text-primary uppercase">
                    {modoEntrada === "ORCAMENTO"
                      ? "Distância Alcançável"
                      : `Total (${diasAtivosPeriodo} ${
                          diasAtivosPeriodo === 1 ? "dia" : "dias"
                        })`}
                  </Text>
                  <Text className="text-heading-2 text-primary mt-1">
                    {modoEntrada === "ORCAMENTO"
                      ? formatarKm(analise.kmSimuladoPeriodo)
                      : formatarMoeda(analise.custoTotalNoPeriodo)}
                  </Text>
                  <Text className="text-[11px] text-text-high mt-1">
                    Equiv.: {formatarMoeda(analise.custoTotalMensalEquivalente)}/mês
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1 bg-surface border border-border rounded-md p-3.5">
                  <Text className="text-[11px] text-text-low">
                    Parcela Variável (Uso)
                  </Text>
                  <Text className="text-base font-bold text-text-high mt-0.5">
                    {formatarMoeda(analise.custoVariavelNoPeriodo)}
                  </Text>
                </View>
                <View className="flex-1 bg-surface border border-border rounded-md p-3.5">
                  <Text className="text-[11px] text-text-low">
                    Parcela Fixa / Temporal
                  </Text>
                  <Text className="text-base font-bold text-text-high mt-0.5">
                    {formatarMoeda(analise.custoFixoNoPeriodo)}
                  </Text>
                </View>
              </View>

              {/* Composição Visual por Categoria */}
              <View className="bg-surface border border-border rounded-md p-4">
                <Text className="text-caption font-bold text-text-high mb-3">
                  Composição dos Custos ({diasAtivosPeriodo}{" "}
                  {diasAtivosPeriodo === 1 ? "dia" : "dias"})
                </Text>

                {/* Barra Empilhada */}
                <View className="h-4 w-full rounded-full bg-background overflow-hidden flex-row mb-4">
                  {analise.categorias.map((cat) => (
                    <View
                      key={cat.categoria}
                      style={{
                        width: `${Math.max(cat.percentual, 2)}%`,
                        backgroundColor:
                          CORES_CATEGORIA[cat.categoria] || "#64748B",
                      }}
                    />
                  ))}
                </View>

                {/* Detalhamento Expansível por Categoria */}
                <View className="gap-2.5">
                  {analise.categorias.map((cat) => {
                    const aberta = !!categoriasAbertas[cat.categoria];
                    return (
                      <View
                        key={cat.categoria}
                        className="border border-border rounded-sm overflow-hidden"
                      >
                        <Pressable
                          onPress={() =>
                            setCategoriasAbertas((prev) => ({
                              ...prev,
                              [cat.categoria]: !prev[cat.categoria],
                            }))
                          }
                          className="p-3 bg-background/60 flex-row items-center justify-between"
                        >
                          <View className="flex-row items-center flex-1 pr-2">
                            <View
                              className="w-3 h-3 rounded-full mr-2.5"
                              style={{
                                backgroundColor:
                                  CORES_CATEGORIA[cat.categoria] || "#64748B",
                              }}
                            />
                            <View className="flex-1">
                              <Text className="text-caption font-bold text-text-high">
                                {formatarNomeCategoria(cat.categoria)}
                              </Text>
                              <Text className="text-[11px] text-text-low">
                                {cat.percentual.toFixed(1)}% do custo total
                              </Text>
                            </View>
                          </View>

                          <View className="flex-row items-center gap-2">
                            <Text className="text-caption font-bold text-text-high">
                              {formatarMoeda(cat.totalNoPeriodo)}
                            </Text>
                            {aberta ? (
                              <ChevronUp size={16} color="#64748B" />
                            ) : (
                              <ChevronDown size={16} color="#64748B" />
                            )}
                          </View>
                        </Pressable>

                        {aberta && (
                          <View className="p-3 bg-surface border-t border-border gap-2">
                            {cat.itens.map((it) => (
                              <View
                                key={it.id}
                                className="flex-row items-center justify-between py-1 border-b border-border/40 last:border-0"
                              >
                                <View className="flex-1 pr-2">
                                  <Text className="text-xs font-semibold text-text-high">
                                    {it.nome}
                                  </Text>
                                  <Text className="text-[10px] text-text-low">
                                    {it.criterioDominante === "HIBRIDO_TEMPO"
                                      ? "Vencendo por tempo nesta rodagem"
                                      : it.criterioDominante === "HIBRIDO_KM"
                                      ? "Vencendo por KM nesta rodagem"
                                      : it.criterioDominante === "TEMPO"
                                      ? "Custo fixo temporal"
                                      : `${formatarMoeda(it.custoPorKmPuro)}/km`}
                                  </Text>
                                </View>
                                <Text className="text-xs font-bold text-text-high">
                                  {formatarMoeda(it.custoTotalNoPeriodo)}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* Compartilhar Relatório */}
              <Pressable
                onPress={compartilharResumo}
                className="bg-success py-4 rounded-full flex-row items-center justify-center"
              >
                <Share2 size={18} color="#FFFFFF" />
                <Text className="text-base font-bold text-white ml-2">
                  Compartilhar Resumo (WhatsApp)
                </Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      )}

      {/* =================================================================== */}
      {/* ABA 2: ROTINA SEMANAL PERSONALIZADA (SEG–DOM)                       */}
      {/* =================================================================== */}
      {abaInterna === "ROTINA" && (
        <ScrollView
          className="flex-1 px-4 pt-4"
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="bg-surface border border-border rounded-md p-4 mb-4">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="text-heading-2 text-text-high">
                Sua Semana Padrão
              </Text>
              <Pressable
                onPress={replicarSegundaParaUteis}
                className="flex-row items-center bg-primary-10 px-3 py-1.5 rounded-full"
              >
                <Copy size={12} color="#0EA5E9" />
                <Text className="text-xs font-semibold text-primary ml-1">
                  Replicar Seg → Sex
                </Text>
              </Pressable>
            </View>
            <Text className="text-xs text-text-low mb-4">
              Informe quantos quilômetros você costuma rodar em cada dia da semana para projetar seu custo real.
            </Text>

            <View className="gap-2.5">
              {rotinaDias.map((dia) => (
                <View
                  key={dia.diaSemana}
                  className="flex-row items-center gap-2.5 bg-background border border-border rounded-sm p-2.5"
                >
                  <View className="w-11 h-11 rounded-sm bg-primary-10 items-center justify-center">
                    <Text className="text-caption font-bold text-primary">
                      {dia.sigla}
                    </Text>
                  </View>

                  <View className="flex-1">
                    <TextInput
                      value={dia.descricao}
                      onChangeText={(txt) =>
                        atualizarDiaRotina(dia.diaSemana, "descricao", txt)
                      }
                      placeholder={dia.nomeCompleto}
                      placeholderTextColor="#94A3B8"
                      className="text-xs text-text-high py-0.5"
                    />
                  </View>

                  <View className="flex-row items-center bg-surface border border-border rounded-sm px-2.5 py-1.5 w-28">
                    <TextInput
                      value={dia.km > 0 ? String(dia.km) : ""}
                      onChangeText={(txt) =>
                        atualizarDiaRotina(dia.diaSemana, "km", txt)
                      }
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor="#94A3B8"
                      className="flex-1 text-base font-bold text-text-high text-right pr-1"
                    />
                    <Text className="text-xs text-text-low">km</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* Projeções da Rotina */}
          <View className="bg-surface border border-border rounded-md p-4 mb-4">
            <Text className="text-caption font-bold text-text-high mb-3">
              Projeção Baseada na Rotina
            </Text>

            <View className="flex-row gap-3 mb-3">
              <View className="flex-1 bg-background rounded-sm p-3 border border-border">
                <Text className="text-[11px] text-text-low">Total Semanal</Text>
                <Text className="text-heading-2 text-text-high mt-0.5">
                  {formatarKm(resumoRotina.kmSemanal)}
                </Text>
                <Text className="text-xs font-semibold text-primary mt-0.5">
                  {formatarMoeda(
                    analiseRotinaMensal.custoTotalNoPeriodo * (7 / 30)
                  )}
                  /sem
                </Text>
              </View>

              <View className="flex-1 bg-primary-10 rounded-sm p-3 border border-primary/30">
                <Text className="text-[11px] text-primary font-semibold">
                  Projeção Mensal (30d)
                </Text>
                <Text className="text-heading-2 text-primary mt-0.5">
                  {formatarKm(resumoRotina.kmMensalProjetado)}
                </Text>
                <Text className="text-xs font-bold text-text-high mt-0.5">
                  {formatarMoeda(analiseRotinaMensal.custoTotalNoPeriodo)}/mês
                </Text>
              </View>
            </View>

            <View className="flex-row justify-between pt-2.5 border-t border-border">
              <Text className="text-xs text-text-low">
                Projeção Anual ({formatarKm(resumoRotina.kmAnualProjetado)}):
              </Text>
              <Text className="text-xs font-bold text-text-high">
                {formatarMoeda(analiseRotinaMensal.custoTotalAnualEquivalente)}
                /ano
              </Text>
            </View>
          </View>

          <View className="gap-2.5">
            <Pressable
              onPress={() => handleSalvarRotina(true)}
              className="bg-primary py-4 rounded-full items-center"
            >
              <Text className="text-base font-bold text-white">
                Salvar e Definir como Média Mensal do Veículo
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleSalvarRotina(false)}
              className="bg-surface border border-border py-3.5 rounded-full flex-row items-center justify-center"
            >
              {rotinaSalvaFeedback && <Check size={16} color="#22C55E" />}
              <Text className="text-caption font-semibold text-text-high ml-1.5">
                {rotinaSalvaFeedback
                  ? "Rotina Salva Localmente!"
                  : "Apenas Salvar Rotina"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      )}

      {/* =================================================================== */}
      {/* ABA 3: COMPARADOR FINANCEIRO MULTI-VEÍCULOS                         */}
      {/* =================================================================== */}
      {abaInterna === "COMPARADOR" && (
        <ScrollView
          className="flex-1 px-4 pt-4"
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {listaVeiculos.length < 2 ? (
            <View className="bg-surface border border-dashed border-border rounded-md p-8 items-center">
              <ArrowLeftRight size={32} color="#0EA5E9" />
              <Text className="text-heading-2 text-text-high text-center mt-3">
                Cadastre um 2º veículo para comparar
              </Text>
              <Text className="text-caption text-text-low text-center mt-1 mb-5">
                Compare carro vs moto, ou dois modelos diferentes para descobrir qual gera mais economia na sua rotina.
              </Text>
              <Pressable
                onPress={() => router.push("/veiculos/novo")}
                className="bg-primary px-6 py-3.5 rounded-full"
              >
                <Text className="text-base font-bold text-white">
                  Adicionar 2º Veículo
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="gap-4">
              {/* Configuração da Comparação */}
              <View className="bg-surface border border-border rounded-md p-4 gap-3">
                <Text className="text-xs font-bold text-text-low uppercase">
                  Rodagem Mensal Base da Comparação
                </Text>
                <View className="flex-row items-center border border-border rounded-sm bg-background px-3.5 py-2.5">
                  <TextInput
                    value={kmComparacaoStr}
                    onChangeText={setKmComparacaoStr}
                    keyboardType="numeric"
                    className="flex-1 text-heading-2 text-text-high"
                  />
                  <Text className="text-caption font-bold text-text-low">
                    km/mês
                  </Text>
                </View>

                {/* Seletor Veículo A */}
                <View>
                  <Text className="text-xs font-semibold text-primary mb-1.5">
                    Veículo A
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View className="flex-row gap-2">
                      {listaVeiculos.map((v) => {
                        const sel = v.id === veiculoAId;
                        return (
                          <Pressable
                            key={v.id}
                            onPress={() => setVeiculoAId(v.id)}
                            className={`px-3.5 py-2 rounded-full border ${
                              sel
                                ? "bg-primary border-primary"
                                : "bg-background border-border"
                            }`}
                          >
                            <Text
                              className={`text-xs font-semibold ${
                                sel ? "text-white" : "text-text-high"
                              }`}
                            >
                              {v.apelido || `${v.marca} ${v.modelo}`}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>

                {/* Seletor Veículo B */}
                <View>
                  <Text className="text-xs font-semibold text-warning mb-1.5">
                    Veículo B
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View className="flex-row gap-2">
                      {listaVeiculos.map((v) => {
                        const sel = v.id === veiculoBId;
                        return (
                          <Pressable
                            key={v.id}
                            onPress={() => setVeiculoBId(v.id)}
                            className={`px-3.5 py-2 rounded-full border ${
                              sel
                                ? "bg-warning border-warning"
                                : "bg-background border-border"
                            }`}
                          >
                            <Text
                              className={`text-xs font-semibold ${
                                sel ? "text-white" : "text-text-high"
                              }`}
                            >
                              {v.apelido || `${v.marca} ${v.modelo}`}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </ScrollView>
                </View>
              </View>

              {/* Veredito de Economia */}
              {dadosComparador && (
                <>
                  {dadosComparador.maisEconomico !== "EMPATE" && (
                    <View className="bg-success/10 border border-success/30 rounded-md p-4 flex-row items-center">
                      <View className="w-10 h-10 rounded-full bg-success/20 items-center justify-center mr-3">
                        <Trophy size={20} color="#22C55E" />
                      </View>
                      <View className="flex-1">
                        <Text className="text-caption font-bold text-text-high">
                          {dadosComparador.maisEconomico === "A"
                            ? dadosComparador.vA.apelido ||
                              `${dadosComparador.vA.marca} ${dadosComparador.vA.modelo}`
                            : dadosComparador.vB.apelido ||
                              `${dadosComparador.vB.marca} ${dadosComparador.vB.modelo}`}{" "}
                          é mais econômico!
                        </Text>
                        <Text className="text-xs text-text-low mt-0.5">
                          Economia de{" "}
                          <Text className="font-bold text-success">
                            {formatarMoeda(dadosComparador.diffMensal)}/mês
                          </Text>{" "}
                          ({formatarMoeda(dadosComparador.diffAnual)}/ano) rodando{" "}
                          {formatarKm(dadosComparador.kmComp)}/mês.
                        </Text>
                      </View>
                    </View>
                  )}

                  {/* Tabela Comparativa Lado a Lado */}
                  <View className="bg-surface border border-border rounded-md overflow-hidden">
                    {/* Cabeçalho Colunas */}
                    <View className="flex-row bg-background border-b border-border p-3">
                      <View className="flex-1">
                        <Text className="text-xs font-bold text-text-low">
                          Métrica
                        </Text>
                      </View>
                      <View className="flex-1 items-end pr-2">
                        <Text
                          numberOfLines={1}
                          className="text-xs font-bold text-primary"
                        >
                          {dadosComparador.vA.apelido ||
                            dadosComparador.vA.modelo}
                        </Text>
                      </View>
                      <View className="flex-1 items-end">
                        <Text
                          numberOfLines={1}
                          className="text-xs font-bold text-warning"
                        >
                          {dadosComparador.vB.apelido ||
                            dadosComparador.vB.modelo}
                        </Text>
                      </View>
                    </View>

                    {[
                      {
                        label: "Custo Variável/KM",
                        valA: `${formatarMoeda(
                          dadosComparador.analiseA.custoVariavelPorKm
                        )}/km`,
                        valB: `${formatarMoeda(
                          dadosComparador.analiseB.custoVariavelPorKm
                        )}/km`,
                      },
                      {
                        label: "Custo Efetivo/KM",
                        valA: `${formatarMoeda(
                          dadosComparador.analiseA.custoEfetivoPorKm
                        )}/km`,
                        valB: `${formatarMoeda(
                          dadosComparador.analiseB.custoEfetivoPorKm
                        )}/km`,
                      },
                      {
                        label: "Custos Fixos/Mês",
                        valA: formatarMoeda(
                          dadosComparador.analiseA.custoFixoNoPeriodo
                        ),
                        valB: formatarMoeda(
                          dadosComparador.analiseB.custoFixoNoPeriodo
                        ),
                      },
                      {
                        label: "Custos Variáveis/Mês",
                        valA: formatarMoeda(
                          dadosComparador.analiseA.custoVariavelNoPeriodo
                        ),
                        valB: formatarMoeda(
                          dadosComparador.analiseB.custoVariavelNoPeriodo
                        ),
                      },
                      {
                        label: "TOTAL MENSAL",
                        valA: formatarMoeda(
                          dadosComparador.analiseA.custoTotalNoPeriodo
                        ),
                        valB: formatarMoeda(
                          dadosComparador.analiseB.custoTotalNoPeriodo
                        ),
                        destaque: true,
                      },
                      {
                        label: "TOTAL ANUAL",
                        valA: formatarMoeda(
                          dadosComparador.analiseA.custoTotalAnualEquivalente
                        ),
                        valB: formatarMoeda(
                          dadosComparador.analiseB.custoTotalAnualEquivalente
                        ),
                      },
                    ].map((linha) => (
                      <View
                        key={linha.label}
                        className={`flex-row p-3.5 border-b border-border/50 last:border-0 ${
                          linha.destaque ? "bg-primary-10/50" : ""
                        }`}
                      >
                        <View className="flex-1 justify-center">
                          <Text
                            className={`text-xs ${
                              linha.destaque
                                ? "font-bold text-text-high"
                                : "text-text-low"
                            }`}
                          >
                            {linha.label}
                          </Text>
                        </View>
                        <View className="flex-1 items-end pr-2 justify-center">
                          <Text
                            className={`text-xs ${
                              linha.destaque
                                ? "font-bold text-primary"
                                : "font-semibold text-text-high"
                            }`}
                          >
                            {linha.valA}
                          </Text>
                        </View>
                        <View className="flex-1 items-end justify-center">
                          <Text
                            className={`text-xs ${
                              linha.destaque
                                ? "font-bold text-warning"
                                : "font-semibold text-text-high"
                            }`}
                          >
                            {linha.valB}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </>
              )}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
