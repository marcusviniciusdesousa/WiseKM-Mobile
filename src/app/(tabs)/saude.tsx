import { eq } from "drizzle-orm";
import { useFocusEffect, useRouter } from "expo-router";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  Clock,
  HeartPulse,
  History,
  PiggyBank,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wrench,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../contexts/VeiculoContext";
import { formatarNomeCategoria } from "../../core/catalogoCustos";
import {
  calcularResumoSaudeVeiculo,
  excluirRegistroHistorico,
  ItemComSaude,
  listarHistoricoTrocas,
  listarMovimentacoesCofrinho,
  MovimentacaoCofrinho,
  registrarMovimentacaoCofrinho,
  registrarTrocaOuPagamento,
  RegistroHistoricoTroca,
} from "../../core/saudePecas";
import { db } from "../../db/client";
import { ItemCusto, itensCusto } from "../../db/schema";
import { formatarKm, formatarMoeda } from "../../utils/formatadores";

type AbaSaude = "ALERTAS" | "COFRINHO" | "HISTORICO";
type FiltroPecas = "TODOS" | "CRITICOS" | "HIBRIDOS";

function timestampParaDataBR(ts: number): string {
  const d = new Date(ts);
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const ano = d.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

function dataBRParaTimestamp(str: string): number | null {
  const partes = str.trim().split("/");
  if (partes.length !== 3) return null;
  const dia = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10);
  const ano = parseInt(partes[2], 10);
  if (
    isNaN(dia) ||
    isNaN(mes) ||
    isNaN(ano) ||
    dia < 1 ||
    dia > 31 ||
    mes < 1 ||
    mes > 12 ||
    ano < 1990
  ) {
    return null;
  }
  const dt = new Date(ano, mes - 1, dia, 12, 0, 0);
  if (dt.getTime() > Date.now()) return null;
  return dt.getTime();
}

export default function SaudeScreen() {
  const router = useRouter();
  const { veiculoAtivo, recarregarVeiculos } = useVeiculo();

  const [aba, setAba] = useState<AbaSaude>("ALERTAS");
  const [filtro, setFiltro] = useState<FiltroPecas>("TODOS");

  const [itens, setItens] = useState<ItemCusto[]>([]);
  const [historico, setHistorico] = useState<RegistroHistoricoTroca[]>([]);
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoCofrinho[]>(
    []
  );

  // Modal Registrar Troca / Renovação
  const [itemEmTroca, setItemEmTroca] = useState<ItemCusto | null>(null);
  const [valorTrocaStr, setValorTrocaStr] = useState("");
  const [kmTrocaStr, setKmTrocaStr] = useState("");
  const [dataTrocaStr, setDataTrocaStr] = useState("");
  const [obsTroca, setObsTroca] = useState("");
  const [abaterCofrinho, setAbaterCofrinho] = useState(false);
  const [atualizarPrecoRef, setAtualizarPrecoRef] = useState(true);
  const [salvandoTroca, setSalvandoTroca] = useState(false);

  // Modal Movimentação Cofrinho
  const [modalCofrinhoTipo, setModalCofrinhoTipo] = useState<
    "APORTE" | "RESGATE" | null
  >(null);
  const [valorCofrinhoStr, setValorCofrinhoStr] = useState("");
  const [descCofrinho, setDescCofrinho] = useState("");
  const [salvandoCofrinho, setSalvandoCofrinho] = useState(false);

  const carregarDados = useCallback(async () => {
    if (!veiculoAtivo) {
      setItens([]);
      setHistorico([]);
      setMovimentacoes([]);
      return;
    }

    const listaItens = await db
      .select()
      .from(itensCusto)
      .where(eq(itensCusto.veiculoId, veiculoAtivo.id));
    setItens(listaItens);
    setHistorico(listarHistoricoTrocas(veiculoAtivo.id));
    setMovimentacoes(listarMovimentacoesCofrinho(veiculoAtivo.id));
  }, [veiculoAtivo]);

  useFocusEffect(
    useCallback(() => {
      carregarDados();
    }, [carregarDados])
  );

  const resumo = useMemo(() => {
    if (!veiculoAtivo) return null;
    return calcularResumoSaudeVeiculo(itens, veiculoAtivo);
  }, [itens, veiculoAtivo]);

  const itensFiltrados = useMemo(() => {
    if (!resumo) return [];
    if (filtro === "CRITICOS") {
      return resumo.itensOrdenados.filter((i) => i.status !== "SAUDAVEL");
    }
    if (filtro === "HIBRIDOS") {
      return resumo.itensOrdenados.filter(
        (i) =>
          i.criterioLimitante === "HIBRIDO_KM" ||
          i.criterioLimitante === "HIBRIDO_TEMPO"
      );
    }
    return resumo.itensOrdenados;
  }, [resumo, filtro]);

  function abrirModalTroca(item: ItemCusto) {
    if (!veiculoAtivo) return;
    setItemEmTroca(item);
    setValorTrocaStr(String(item.valorAtual));
    setKmTrocaStr(String(veiculoAtivo.hodometroAtual));
    setDataTrocaStr(timestampParaDataBR(Date.now()));
    setObsTroca("");
    setAbaterCofrinho(veiculoAtivo.saldoCofrinho >= item.valorAtual);
    setAtualizarPrecoRef(true);
  }

  async function confirmarTroca() {
    if (!veiculoAtivo || !itemEmTroca || salvandoTroca) return;

    const valorNum = parseFloat(valorTrocaStr.replace(",", "."));
    const kmNum = parseInt(kmTrocaStr.replace(/\D/g, ""), 10);
    const dataTs = dataBRParaTimestamp(dataTrocaStr);

    if (isNaN(valorNum) || valorNum <= 0) {
      Alert.alert("Valor inválido", "Informe o valor pago na troca/renovação.");
      return;
    }

    if (isNaN(kmNum) || kmNum < 0) {
      Alert.alert("Hodômetro inválido", "Informe o KM do veículo na troca.");
      return;
    }

    if (!dataTs) {
      Alert.alert(
        "Data inválida",
        "Informe a data no formato DD/MM/AAAA (não futura)."
      );
      return;
    }

    setSalvandoTroca(true);
    try {
      await registrarTrocaOuPagamento({
        veiculo: veiculoAtivo,
        item: itemEmTroca,
        valorPago: valorNum,
        kmTroca: kmNum,
        dataTrocaMs: dataTs,
        observacao: obsTroca,
        abaterDoCofrinho: abaterCofrinho,
        atualizarPrecoReferencia: atualizarPrecoRef,
      });

      setItemEmTroca(null);
      await recarregarVeiculos();
      await carregarDados();
    } catch (err) {
      console.error("Erro ao registrar troca:", err);
      Alert.alert("Erro", "Não foi possível registrar a manutenção.");
    } finally {
      setSalvandoTroca(false);
    }
  }

  async function confirmarMovimentacaoCofrinho() {
    if (!veiculoAtivo || !modalCofrinhoTipo || salvandoCofrinho) return;
    const valorNum = parseFloat(valorCofrinhoStr.replace(",", "."));
    if (isNaN(valorNum) || valorNum <= 0) {
      Alert.alert("Valor inválido", "Informe um valor maior que zero.");
      return;
    }

    setSalvandoCofrinho(true);
    try {
      await registrarMovimentacaoCofrinho({
        veiculo: veiculoAtivo,
        tipo: modalCofrinhoTipo,
        valor: valorNum,
        descricao: descCofrinho,
      });
      setModalCofrinhoTipo(null);
      setValorCofrinhoStr("");
      setDescCofrinho("");
      await recarregarVeiculos();
      await carregarDados();
    } finally {
      setSalvandoCofrinho(false);
    }
  }

  async function aporteRapido(valor: number, descricao: string) {
    if (!veiculoAtivo || valor <= 0) return;
    await registrarMovimentacaoCofrinho({
      veiculo: veiculoAtivo,
      tipo: "APORTE",
      valor,
      descricao,
    });
    await recarregarVeiculos();
    await carregarDados();
  }

  function confirmarExcluirHistorico(reg: RegistroHistoricoTroca) {
    Alert.alert(
      "Excluir registro",
      `Remover "${reg.nomeItem}" (${formatarMoeda(reg.valorPago)}) do histórico?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => {
            excluirRegistroHistorico(reg.id);
            carregarDados();
          },
        },
      ]
    );
  }

  if (!veiculoAtivo || !resumo) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center p-6">
        <HeartPulse size={36} color="#0EA5E9" />
        <Text className="text-heading-2 text-text-high mt-3 text-center">
          Nenhum veículo ativo
        </Text>
        <Text className="text-caption text-text-low text-center mt-1 mb-5">
          Cadastre um veículo na garagem para acompanhar a saúde das peças e o cofrinho.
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

  const totalInvestidoHistorico = historico.reduce(
    (acc, h) => acc + h.valorPago,
    0
  );

  function renderCardPeca(info: ItemComSaude) {
    const corBarra =
      info.status === "VENCIDO"
        ? "#EF4444"
        : info.status === "ATENCAO"
        ? "#F59E0B"
        : "#22C55E";

    const badgeBg =
      info.status === "VENCIDO"
        ? "bg-danger/10"
        : info.status === "ATENCAO"
        ? "bg-warning/10"
        : "bg-success/10";

    const badgeTexto =
      info.status === "VENCIDO"
        ? "text-danger"
        : info.status === "ATENCAO"
        ? "text-warning"
        : "text-success";

    const labelStatus =
      info.status === "VENCIDO"
        ? "Vencido"
        : info.status === "ATENCAO"
        ? "Atenção"
        : `${Math.round(info.saudeRestantePct)}% útil`;

    const isHibrido =
      info.criterioLimitante === "HIBRIDO_KM" ||
      info.criterioLimitante === "HIBRIDO_TEMPO";

    return (
      <View
        key={info.item.id}
        className={`bg-surface border rounded-md p-4 ${
          info.status === "VENCIDO"
            ? "border-danger/50"
            : info.status === "ATENCAO"
            ? "border-warning/50"
            : "border-border"
        }`}
      >
        <View className="flex-row items-start justify-between mb-2">
          <View className="flex-1 pr-2">
            <View className="flex-row items-center flex-wrap gap-1.5 mb-1">
              <Text className="text-[11px] font-semibold text-primary">
                {formatarNomeCategoria(info.item.categoria)}
              </Text>
              {isHibrido && (
                <View className="bg-primary-10 px-2 py-0.5 rounded-full">
                  <Text className="text-[10px] font-semibold text-primary">
                    Híbrido (
                    {info.criterioLimitante === "HIBRIDO_KM"
                      ? "KM vence antes"
                      : "Tempo vence antes"}
                    )
                  </Text>
                </View>
              )}
            </View>
            <Text className="text-base font-bold text-text-high">
              {info.item.nome}
            </Text>
          </View>

          <View className={`px-2.5 py-1 rounded-full ${badgeBg}`}>
            <Text className={`text-xs font-bold ${badgeTexto}`}>
              {labelStatus}
            </Text>
          </View>
        </View>

        {/* Barra de Vida Útil Restante */}
        <View className="h-2.5 w-full rounded-full bg-background overflow-hidden my-2">
          <View
            style={{
              width: `${Math.max(info.saudeRestantePct, 4)}%`,
              backgroundColor: corBarra,
            }}
            className="h-full rounded-full"
          />
        </View>

        {/* Detalhes de KM e Tempo */}
        <View className="flex-row flex-wrap justify-between gap-2 mt-1">
          {info.kmRestantes !== null && (
            <Text className="text-xs text-text-low">
              {info.kmRestantes >= 0
                ? `Faltam ${formatarKm(info.kmRestantes)}`
                : `Passou ${formatarKm(Math.abs(info.kmRestantes))}`}
            </Text>
          )}

          {info.diasRestantes !== null && (
            <Text className="text-xs text-text-low">
              {info.diasRestantes >= 0
                ? `Faltam ${info.diasRestantes} ${
                    info.diasRestantes === 1 ? "dia" : "dias"
                  }`
                : `Venceu há ${Math.abs(info.diasRestantes)} ${
                    Math.abs(info.diasRestantes) === 1 ? "dia" : "dias"
                  }`}
            </Text>
          )}

          {info.kmRestantes !== null &&
            info.diasRestantes === null &&
            info.diasEstimadosAteVencer !== null && (
              <Text className="text-xs text-text-low">
                {info.diasEstimadosAteVencer >= 0
                  ? `~${info.diasEstimadosAteVencer}d pela média`
                  : "Troca imediata"}
              </Text>
            )}
        </View>

        {/* Rodapé com Custo Estimado e Ação de Troca */}
        <View className="flex-row items-center justify-between mt-3 pt-3 border-t border-border">
          <View>
            <Text className="text-[11px] text-text-low">Custo estimado</Text>
            <Text className="text-caption font-bold text-text-high">
              {formatarMoeda(info.item.valorAtual)}
            </Text>
          </View>

          <Pressable
            onPress={() =>
              router.push({
                pathname: "../manutencoes/nova",
                params: { itemId: info.item.id },
              })
            }
            className="bg-primary-10 border border-primary/30 px-3.5 py-2 rounded-full flex-row items-center"
          >
            <RefreshCw size={14} color="#0EA5E9" />
            <Text className="text-xs font-bold text-primary ml-1.5">
              Registrar Troca
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-4 pt-3 pb-3 bg-surface border-b border-border">
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-1 pr-2">
            <Text className="text-heading-1 text-text-high">
              Saúde & Reserva
            </Text>
            <Text numberOfLines={1} className="text-xs text-text-low">
              {veiculoAtivo.marca} {veiculoAtivo.modelo} •{" "}
              {formatarKm(veiculoAtivo.hodometroAtual)}
            </Text>
          </View>

          <View className="bg-primary-10 px-3 py-1.5 rounded-full">
            <Text className="text-xs font-bold text-primary">
              Cofrinho: {formatarMoeda(veiculoAtivo.saldoCofrinho)}
            </Text>
          </View>
        </View>

        {/* Seletor das 3 Abas */}
        <View className="flex-row bg-background p-1 rounded-full border border-border">
          {[
            {
              id: "ALERTAS" as AbaSaude,
              label: `Saúde (${resumo.qtdVencidos + resumo.qtdAtencao})`,
              Icon: HeartPulse,
            },
            {
              id: "COFRINHO" as AbaSaude,
              label: "Cofrinho",
              Icon: PiggyBank,
            },
            {
              id: "HISTORICO" as AbaSaude,
              label: `Histórico (${historico.length})`,
              Icon: History,
            },
          ].map(({ id, label, Icon }) => {
            const ativo = aba === id;
            return (
              <Pressable
                key={id}
                onPress={() => setAba(id)}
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
      {/* ABA 1: SAÚDE DAS PEÇAS & ALERTAS HÍBRIDOS                           */}
      {/* =================================================================== */}
      {aba === "ALERTAS" && (
        <ScrollView
          className="flex-1 px-4 pt-4"
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          {resumo.totalItens === 0 ? (
            <View className="bg-surface border border-dashed border-border rounded-md p-8 items-center mt-2">
              <Wrench size={32} color="#0EA5E9" />
              <Text className="text-heading-2 text-text-high text-center mt-3">
                Nenhum componente monitorado
              </Text>
              <Text className="text-caption text-text-low text-center mt-1 mb-5">
                Cadastre óleo, pneus, filtros, IPVA e seguro para acompanhar a vida útil por KM e tempo.
              </Text>
              <Pressable
                onPress={() => router.push("/custos/hub-importacao")}
                className="bg-primary px-6 py-3.5 rounded-full"
              >
                <Text className="text-base font-bold text-white">
                  Mapear Peças & Despesas
                </Text>
              </Pressable>
            </View>
          ) : (
            <View className="gap-4">
              {/* Card Score Geral */}
              <View className="bg-surface border border-border rounded-md p-4">
                <View className="flex-row items-center justify-between mb-3">
                  <View className="flex-row items-center">
                    {resumo.qtdVencidos > 0 ? (
                      <ShieldAlert size={24} color="#EF4444" />
                    ) : resumo.qtdAtencao > 0 ? (
                      <AlertTriangle size={24} color="#F59E0B" />
                    ) : (
                      <ShieldCheck size={24} color="#22C55E" />
                    )}
                    <View className="ml-3">
                      <Text className="text-xs text-text-low">
                        Índice Geral de Saúde
                      </Text>
                      <Text className="text-heading-1 text-text-high">
                        {resumo.scoreGeralPct}%
                      </Text>
                    </View>
                  </View>

                  <View className="items-end">
                    <Text className="text-[11px] text-text-low">
                      Próximas trocas (≥75%)
                    </Text>
                    <Text className="text-base font-bold text-text-high">
                      {formatarMoeda(resumo.custoProximasTrocas)}
                    </Text>
                  </View>
                </View>

                <View className="flex-row gap-2 pt-3 border-t border-border">
                  <View className="flex-1 bg-danger/10 rounded-sm p-2.5 items-center">
                    <Text className="text-base font-bold text-danger">
                      {resumo.qtdVencidos}
                    </Text>
                    <Text className="text-[11px] text-text-low">Vencidos</Text>
                  </View>
                  <View className="flex-1 bg-warning/10 rounded-sm p-2.5 items-center">
                    <Text className="text-base font-bold text-warning">
                      {resumo.qtdAtencao}
                    </Text>
                    <Text className="text-[11px] text-text-low">Atenção</Text>
                  </View>
                  <View className="flex-1 bg-success/10 rounded-sm p-2.5 items-center">
                    <Text className="text-base font-bold text-success">
                      {resumo.qtdSaudaveis}
                    </Text>
                    <Text className="text-[11px] text-text-low">Saudáveis</Text>
                  </View>
                </View>
              </View>

              {/* Filtros */}
              <View className="flex-row gap-2">
                {[
                  { id: "TODOS" as FiltroPecas, label: "Todos" },
                  { id: "CRITICOS" as FiltroPecas, label: "Atenção / Vencidos" },
                  { id: "HIBRIDOS" as FiltroPecas, label: "Híbridos KM+Tempo" },
                ].map((f) => {
                  const ativo = filtro === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setFiltro(f.id)}
                      className={`px-3.5 py-2 rounded-full border ${
                        ativo
                          ? "bg-primary border-primary"
                          : "bg-surface border-border"
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          ativo ? "text-white" : "text-text-low"
                        }`}
                      >
                        {f.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Lista de Componentes */}
              {itensFiltrados.length === 0 ? (
                <View className="bg-surface border border-border rounded-md p-6 items-center">
                  <CheckCircle2 size={28} color="#22C55E" />
                  <Text className="text-caption font-semibold text-text-high mt-2">
                    Nenhum item neste filtro!
                  </Text>
                </View>
              ) : (
                <View className="gap-3">
                  {itensFiltrados.map((info) => renderCardPeca(info))}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* =================================================================== */}
      {/* ABA 2: COFRINHO DE MANUTENÇÃO                                       */}
      {/* =================================================================== */}
      {aba === "COFRINHO" && (
        <ScrollView
          className="flex-1 px-4 pt-4"
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          {/* Card Principal do Saldo */}
          <View className="bg-surface border border-border rounded-md p-5 mb-4">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-xs font-bold text-primary uppercase">
                Reserva Acumulada do Veículo
              </Text>
              <PiggyBank size={22} color="#0EA5E9" />
            </View>

            <Text className="text-display text-text-high">
              {formatarMoeda(veiculoAtivo.saldoCofrinho)}
            </Text>

            <Text className="text-xs text-text-low mt-1">
              Provisionamento mensal recomendado:{" "}
              <Text className="font-bold text-text-high">
                {formatarMoeda(resumo.reservaMensalSugerida)}/mês
              </Text>
            </Text>

            {/* Cobertura das próximas trocas */}
            {resumo.custoProximasTrocas > 0 && (
              <View className="mt-4 pt-3 border-t border-border">
                <View className="flex-row justify-between mb-1.5">
                  <Text className="text-xs text-text-low">
                    Cobertura p/ trocas próximas (
                    {formatarMoeda(resumo.custoProximasTrocas)})
                  </Text>
                  <Text className="text-xs font-bold text-primary">
                    {Math.min(
                      100,
                      Math.round(
                        (veiculoAtivo.saldoCofrinho /
                          resumo.custoProximasTrocas) *
                          100
                      )
                    )}
                    %
                  </Text>
                </View>
                <View className="h-2.5 w-full rounded-full bg-background overflow-hidden">
                  <View
                    style={{
                      width: `${Math.min(
                        100,
                        (veiculoAtivo.saldoCofrinho /
                          resumo.custoProximasTrocas) *
                          100
                      )}%`,
                    }}
                    className="h-full bg-success rounded-full"
                  />
                </View>
              </View>
            )}

            {/* Botões Aporte / Resgate */}
            <View className="flex-row gap-3 mt-5">
              <Pressable
                onPress={() => {
                  setValorCofrinhoStr("");
                  setDescCofrinho("");
                  setModalCofrinhoTipo("APORTE");
                }}
                className="flex-1 bg-primary py-3.5 rounded-full flex-row items-center justify-center"
              >
                <Plus size={18} color="#FFFFFF" />
                <Text className="text-caption font-bold text-white ml-1.5">
                  Guardar Valor
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setValorCofrinhoStr("");
                  setDescCofrinho("");
                  setModalCofrinhoTipo("RESGATE");
                }}
                className="flex-1 bg-background border border-border py-3.5 rounded-full flex-row items-center justify-center"
              >
                <Text className="text-caption font-bold text-text-high">
                  Retirar
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Aportes Rápidos em 1 Toque */}
          <Text className="text-caption font-semibold text-text-high mb-2">
            Depósito Rápido
          </Text>
          <View className="flex-row flex-wrap gap-2 mb-5">
            {[50, 100, 250].map((v) => (
              <Pressable
                key={v}
                onPress={() => aporteRapido(v, `Aporte rápido +R$ ${v}`)}
                className="bg-surface border border-border px-4 py-2.5 rounded-full"
              >
                <Text className="text-xs font-bold text-primary">
                  + {formatarMoeda(v)}
                </Text>
              </Pressable>
            ))}

            {resumo.reservaMensalSugerida > 0 && (
              <Pressable
                onPress={() =>
                  aporteRapido(
                    Math.round(resumo.reservaMensalSugerida),
                    "Aporte da meta mensal recomendada"
                  )
                }
                className="bg-primary-10 border border-primary/30 px-4 py-2.5 rounded-full"
              >
                <Text className="text-xs font-bold text-primary">
                  + Meta Mensal (
                  {formatarMoeda(Math.round(resumo.reservaMensalSugerida))})
                </Text>
              </Pressable>
            )}
          </View>

          {/* Extrato do Cofrinho */}
          <Text className="text-caption font-semibold text-text-high mb-2">
            Últimas Movimentações
          </Text>
          {movimentacoes.length === 0 ? (
            <View className="bg-surface border border-border rounded-md p-6 items-center">
              <Text className="text-xs text-text-low text-center">
                Nenhuma movimentação registrada ainda. Guarde uma fração mensal para nunca ser pego de surpresa na revisão!
              </Text>
            </View>
          ) : (
            <View className="gap-2">
              {movimentacoes.map((m) => {
                const isAporte = m.tipo === "APORTE";
                return (
                  <View
                    key={m.id}
                    className="bg-surface border border-border rounded-sm p-3.5 flex-row items-center justify-between"
                  >
                    <View className="flex-row items-center flex-1 pr-2">
                      {isAporte ? (
                        <ArrowUpCircle size={20} color="#22C55E" />
                      ) : (
                        <ArrowDownCircle size={20} color="#EF4444" />
                      )}
                      <View className="ml-2.5 flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-caption font-semibold text-text-high"
                        >
                          {m.descricao}
                        </Text>
                        <Text className="text-[11px] text-text-low">
                          {timestampParaDataBR(m.dataMovimentacao)}
                        </Text>
                      </View>
                    </View>
                    <Text
                      className={`text-caption font-bold ${
                        isAporte ? "text-success" : "text-danger"
                      }`}
                    >
                      {isAporte ? "+" : "-"} {formatarMoeda(m.valor)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* =================================================================== */}
      {/* ABA 3: HISTÓRICO REAL DE TROCAS & MANUTENÇÕES                       */}
      {/* =================================================================== */}
      {aba === "HISTORICO" && (
        <ScrollView
          className="flex-1 px-4 pt-4"
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          {/* Resumo Acumulado */}
          <View className="flex-row gap-3 mb-4">
            <View className="flex-1 bg-surface border border-border rounded-md p-4">
              <Text className="text-[11px] font-bold text-text-low uppercase">
                Total Investido
              </Text>
              <Text className="text-heading-2 text-text-high mt-1">
                {formatarMoeda(totalInvestidoHistorico)}
              </Text>
            </View>
            <View className="flex-1 bg-surface border border-border rounded-md p-4">
              <Text className="text-[11px] font-bold text-text-low uppercase">
                Serviços / Renovações
              </Text>
              <Text className="text-heading-2 text-primary mt-1">
                {historico.length}
              </Text>
            </View>
          </View>

          {historico.length === 0 ? (
            <View className="bg-surface border border-dashed border-border rounded-md p-8 items-center">
              <Clock size={30} color="#0EA5E9" />
              <Text className="text-heading-2 text-text-high text-center mt-3">
                Histórico vazio
              </Text>
              <Text className="text-caption text-text-low text-center mt-1">
                Sempre que você clicar em "Registrar Troca" na aba Saúde, o serviço ficará salvo aqui com data, KM e valor pago.
              </Text>
            </View>
          ) : (
            <View className="gap-2.5">
              {historico.map((reg) => (
                <View
                  key={reg.id}
                  className="bg-surface border border-border rounded-md p-4"
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="text-[11px] font-semibold text-primary">
                        {formatarNomeCategoria(reg.categoria)} •{" "}
                        {timestampParaDataBR(reg.dataTroca)}
                      </Text>
                      <Text className="text-base font-bold text-text-high mt-0.5">
                        {reg.nomeItem}
                      </Text>
                      <Text className="text-xs text-text-low mt-0.5">
                        Realizado com {formatarKm(reg.kmTroca)}
                      </Text>
                      {reg.observacao ? (
                        <Text className="text-xs text-text-high italic mt-1.5">
                          "{reg.observacao}"
                        </Text>
                      ) : null}
                      {reg.descontadoCofrinho > 0 && (
                        <Text className="text-[11px] font-semibold text-success mt-1">
                          Abatido do Cofrinho:{" "}
                          {formatarMoeda(reg.descontadoCofrinho)}
                        </Text>
                      )}
                    </View>

                    <View className="items-end justify-between">
                      <Text className="text-heading-2 text-text-high">
                        {formatarMoeda(reg.valorPago)}
                      </Text>
                      <Pressable
                        onPress={() => confirmarExcluirHistorico(reg)}
                        className="mt-3 p-1.5 rounded-sm bg-danger/10"
                      >
                        <Trash2 size={14} color="#EF4444" />
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* =================================================================== */}
      {/* MODAL: REGISTRAR TROCA / RENOVAÇÃO REAL                             */}
      {/* =================================================================== */}
      <Modal
        visible={itemEmTroca !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setItemEmTroca(null)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-surface rounded-t-xl p-5">
            <Text className="text-heading-2 text-text-high">
              Registrar Troca / Renovação
            </Text>
            <Text className="text-caption text-primary font-semibold mb-4">
              {itemEmTroca?.nome}
            </Text>

            <View className="gap-3 mb-4">
              <View>
                <Text className="text-xs text-text-low mb-1">
                  Valor Pago (R$) *
                </Text>
                <TextInput
                  value={valorTrocaStr}
                  onChangeText={setValorTrocaStr}
                  keyboardType="numeric"
                  className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-base font-bold text-text-high"
                />
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-xs text-text-low mb-1">
                    Hodômetro na Troca (km) *
                  </Text>
                  <TextInput
                    value={kmTrocaStr}
                    onChangeText={setKmTrocaStr}
                    keyboardType="number-pad"
                    className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-base text-text-high"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-xs text-text-low mb-1">
                    Data (DD/MM/AAAA) *
                  </Text>
                  <TextInput
                    value={dataTrocaStr}
                    onChangeText={setDataTrocaStr}
                    className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-base text-text-high"
                  />
                </View>
              </View>

              <View>
                <Text className="text-xs text-text-low mb-1">
                  Observação / Oficina — Opcional
                </Text>
                <TextInput
                  value={obsTroca}
                  onChangeText={setObsTroca}
                  placeholder="Ex.: Oficina Central, marca da peça, garantia..."
                  placeholderTextColor="#94A3B8"
                  className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-caption text-text-high"
                />
              </View>

              {veiculoAtivo.saldoCofrinho > 0 && (
                <View className="flex-row items-center justify-between pt-2 border-t border-border">
                  <View className="flex-1 pr-2">
                    <Text className="text-xs font-semibold text-text-high">
                      Abater do Cofrinho (
                      {formatarMoeda(veiculoAtivo.saldoCofrinho)})
                    </Text>
                    <Text className="text-[11px] text-text-low">
                      Desconta o valor pago da sua reserva acumulada
                    </Text>
                  </View>
                  <Switch
                    value={abaterCofrinho}
                    onValueChange={setAbaterCofrinho}
                    trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
                  />
                </View>
              )}

              <View className="flex-row items-center justify-between pt-2 border-t border-border">
                <View className="flex-1 pr-2">
                  <Text className="text-xs font-semibold text-text-high">
                    Atualizar valor base para simulações futuras
                  </Text>
                </View>
                <Switch
                  value={atualizarPrecoRef}
                  onValueChange={setAtualizarPrecoRef}
                  trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
                />
              </View>
            </View>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setItemEmTroca(null)}
                className="flex-1 py-3.5 rounded-full bg-background border border-border items-center"
              >
                <Text className="text-caption font-semibold text-text-low">
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                onPress={confirmarTroca}
                disabled={salvandoTroca}
                className="flex-1 py-3.5 rounded-full bg-primary items-center"
              >
                <Text className="text-caption font-bold text-white">
                  {salvandoTroca ? "Registrando..." : "Confirmar Troca"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* =================================================================== */}
      {/* MODAL: MOVIMENTAÇÃO DO COFRINHO                                     */}
      {/* =================================================================== */}
      <Modal
        visible={modalCofrinhoTipo !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setModalCofrinhoTipo(null)}
      >
        <View className="flex-1 bg-black/50 justify-center px-6">
          <View className="bg-surface rounded-md p-6">
            <Text className="text-heading-2 text-text-high mb-1">
              {modalCofrinhoTipo === "APORTE"
                ? "Guardar no Cofrinho"
                : "Retirar do Cofrinho"}
            </Text>
            <Text className="text-caption text-text-low mb-4">
              Saldo atual: {formatarMoeda(veiculoAtivo.saldoCofrinho)}
            </Text>

            <TextInput
              value={valorCofrinhoStr}
              onChangeText={setValorCofrinhoStr}
              keyboardType="numeric"
              placeholder="Valor (R$)"
              placeholderTextColor="#94A3B8"
              autoFocus
              className="border border-border rounded-sm px-4 py-3 bg-background text-heading-2 text-text-high mb-3"
            />

            <TextInput
              value={descCofrinho}
              onChangeText={setDescCofrinho}
              placeholder="Descrição opcional (ex.: Reserva IPVA)"
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-4 py-2.5 bg-background text-caption text-text-high mb-5"
            />

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setModalCofrinhoTipo(null)}
                className="flex-1 py-3 rounded-full bg-background border border-border items-center"
              >
                <Text className="text-caption font-semibold text-text-low">
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                onPress={confirmarMovimentacaoCofrinho}
                disabled={salvandoCofrinho}
                className="flex-1 py-3 rounded-full bg-primary items-center"
              >
                <Text className="text-caption font-bold text-white">
                  {salvandoCofrinho ? "Salvando..." : "Confirmar"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
