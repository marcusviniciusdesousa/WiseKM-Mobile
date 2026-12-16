import { useFocusEffect, useRouter } from "expo-router";
import {
  CalendarDays,
  CheckCircle2,
  Droplets,
  Fuel,
  Gauge,
  Navigation,
  Plus,
  RefreshCw,
  Trash2,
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
import {
  aplicarMediaMensalRealAoVeiculo,
  calcularResumoDiario,
  excluirRegistroDiario,
  labelTagDiario,
  listarRegistrosDiario,
  registrarEntradaDiario,
  RegistroDiario,
  TagDiario,
} from "../../services/diarioService";
import { formatarKm, formatarMoeda } from "../../utils/formatadores";

const TAGS_DISPONIVEIS: TagDiario[] = [
  "ROTINA",
  "TRABALHO",
  "VIAGEM",
  "ABASTECIMENTO",
];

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

export default function DiarioScreen() {
  const router = useRouter();
  const { veiculoAtivo, recarregarVeiculos } = useVeiculo();

  const [registros, setRegistros] = useState<RegistroDiario[]>([]);
  const [aplicandoMedia, setAplicandoMedia] = useState(false);

  // Modal Novo Registro
  const [modalAberto, setModalAberto] = useState(false);
  const [modoEntrada, setModoEntrada] = useState<"DISTANCIA" | "HODOMETRO">(
    "DISTANCIA"
  );
  const [valorKmStr, setValorKmStr] = useState("");
  const [dataStr, setDataStr] = useState("");
  const [tag, setTag] = useState<TagDiario>("ROTINA");
  const [incluirAbastecimento, setIncluirAbastecimento] = useState(false);
  const [litrosStr, setLitrosStr] = useState("");
  const [valorAbastecimentoStr, setValorAbastecimentoStr] = useState("");
  const [tanqueCheio, setTanqueCheio] = useState(true);
  const [observacao, setObservacao] = useState("");
  const [atualizarHodometro, setAtualizarHodometro] = useState(true);
  const [salvando, setSalvando] = useState(false);

  const carregarDados = useCallback(() => {
    if (!veiculoAtivo) {
      setRegistros([]);
      return;
    }
    setRegistros(listarRegistrosDiario(veiculoAtivo.id));
  }, [veiculoAtivo]);

  useFocusEffect(
    useCallback(() => {
      carregarDados();
    }, [carregarDados])
  );

  const resumo = useMemo(() => calcularResumoDiario(registros), [registros]);

  function abrirModalRegistro(presetAbastecimento = false) {
    if (!veiculoAtivo) return;
    setModoEntrada("DISTANCIA");
    setValorKmStr("");
    setDataStr(timestampParaDataBR(Date.now()));
    setTag(presetAbastecimento ? "ABASTECIMENTO" : "ROTINA");
    setIncluirAbastecimento(presetAbastecimento);
    setLitrosStr("");
    setValorAbastecimentoStr("");
    setTanqueCheio(true);
    setObservacao("");
    setAtualizarHodometro(true);
    setModalAberto(true);
  }

  async function handleSalvarRegistro() {
    if (!veiculoAtivo || salvando) return;

    const valorNum = parseInt(valorKmStr.replace(/\D/g, ""), 10);
    if (isNaN(valorNum) || valorNum <= 0) {
      Alert.alert(
        "Quilometragem inválida",
        modoEntrada === "DISTANCIA"
          ? "Informe quantos quilômetros foram percorridos."
          : "Informe a leitura atual do hodômetro."
      );
      return;
    }

    if (
      modoEntrada === "HODOMETRO" &&
      valorNum < veiculoAtivo.hodometroAtual
    ) {
      Alert.alert(
        "Hodômetro menor que o atual",
        `O hodômetro atual do veículo é ${formatarKm(
          veiculoAtivo.hodometroAtual
        )}. Informe um valor igual ou superior.`
      );
      return;
    }

    const dataTs = dataBRParaTimestamp(dataStr);
    if (!dataTs) {
      Alert.alert(
        "Data inválida",
        "Informe a data no formato DD/MM/AAAA (não pode ser futura)."
      );
      return;
    }

    const litrosNum = incluirAbastecimento
      ? parseFloat(litrosStr.replace(",", "."))
      : undefined;
    const valorAbastNum = incluirAbastecimento
      ? parseFloat(valorAbastecimentoStr.replace(",", "."))
      : undefined;

    if (incluirAbastecimento) {
      if (
        (!litrosNum || isNaN(litrosNum) || litrosNum <= 0) &&
        (!valorAbastNum || isNaN(valorAbastNum) || valorAbastNum <= 0)
      ) {
        Alert.alert(
          "Dados do abastecimento",
          "Informe os litros abastecidos ou o valor pago."
        );
        return;
      }
    }

    setSalvando(true);
    try {
      await registrarEntradaDiario({
        veiculo: veiculoAtivo,
        modoEntrada,
        valorInformado: valorNum,
        dataRegistroMs: dataTs,
        tag,
        incluirAbastecimento,
        litrosAbastecidos: litrosNum,
        valorAbastecimento: valorAbastNum,
        tanqueCheio,
        observacao,
        atualizarHodometroVeiculo: atualizarHodometro,
      });

      setModalAberto(false);
      await recarregarVeiculos();
      carregarDados();
    } catch (err) {
      console.error("Erro ao salvar no diário:", err);
      Alert.alert("Erro", "Não foi possível salvar o registro no diário.");
    } finally {
      setSalvando(false);
    }
  }

  async function handleAplicarMediaReal() {
    if (!veiculoAtivo || resumo.mediaMensalRealEstimada <= 0 || aplicandoMedia)
      return;

    setAplicandoMedia(true);
    try {
      await aplicarMediaMensalRealAoVeiculo(
        veiculoAtivo.id,
        resumo.mediaMensalRealEstimada
      );
      await recarregarVeiculos();
      Alert.alert(
        "Média atualizada",
        `A projeção mensal do ${veiculoAtivo.modelo} foi calibrada para ${formatarKm(
          resumo.mediaMensalRealEstimada
        )}/mês.`
      );
    } finally {
      setAplicandoMedia(false);
    }
  }

  function confirmarExclusao(reg: RegistroDiario) {
    Alert.alert(
      "Excluir registro",
      `Deseja remover o registro de ${formatarKm(
        reg.kmPercorridos
      )} (${timestampParaDataBR(reg.dataRegistro)})?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => {
            excluirRegistroDiario(reg.id);
            carregarDados();
          },
        },
      ]
    );
  }

  if (!veiculoAtivo) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center p-6">
        <CalendarDays size={36} color="#0EA5E9" />
        <Text className="text-heading-2 text-text-high mt-3 text-center">
          Nenhum veículo ativo
        </Text>
        <Text className="text-caption text-text-low text-center mt-1 mb-5">
          Cadastre um veículo na garagem para registrar sua rodagem diária e abastecimentos.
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

  const mediaAtualConfigurada = veiculoAtivo.kmMediaMensal ?? 1000;
  const diferencaMedia = Math.abs(
    resumo.mediaMensalRealEstimada - mediaAtualConfigurada
  );
  const mostrarSugestaoCalibragem =
    resumo.mediaMensalRealEstimada > 0 && diferencaMedia >= 100;

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="px-4 pt-3 pb-3 bg-surface border-b border-border flex-row items-center justify-between">
        <View className="flex-1 pr-2">
          <Text className="text-heading-1 text-text-high">Diário de KM</Text>
          <Text numberOfLines={1} className="text-xs text-text-low">
            {veiculoAtivo.marca} {veiculoAtivo.modelo} • Atual:{" "}
            {formatarKm(veiculoAtivo.hodometroAtual)}
          </Text>
        </View>

        <Pressable
          onPress={() => abrirModalRegistro(false)}
          className="bg-primary px-4 py-2.5 rounded-full flex-row items-center"
        >
          <Plus size={16} color="#FFFFFF" />
          <Text className="text-xs font-bold text-white ml-1">Registrar</Text>
        </Pressable>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* KPIs de Rodagem & Eficiência */}
        <View className="flex-row gap-3 mb-3">
          <View className="flex-1 bg-surface border border-border rounded-md p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-[11px] font-bold text-text-low uppercase">
                Últimos 30 dias
              </Text>
              <Navigation size={14} color="#0EA5E9" />
            </View>
            <Text className="text-heading-2 text-text-high mt-1">
              {formatarKm(resumo.kmUltimos30Dias)}
            </Text>
            <Text className="text-[11px] text-text-low mt-0.5">
              Neste mês: {formatarKm(resumo.kmMesAtual)}
            </Text>
          </View>

          <View className="flex-1 bg-surface border border-border rounded-md p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-[11px] font-bold text-text-low uppercase">
                Consumo Real
              </Text>
              <Fuel size={14} color="#F59E0B" />
            </View>
            <Text className="text-heading-2 text-text-high mt-1">
              {resumo.mediaKmPorLitro !== null
                ? `${resumo.mediaKmPorLitro.toFixed(1).replace(".", ",")} km/L`
                : "—"}
            </Text>
            <Text className="text-[11px] text-text-low mt-0.5">
              {resumo.custoRealCombustivelPorKm !== null
                ? `${formatarMoeda(resumo.custoRealCombustivelPorKm)}/km em comb.`
                : "Registre abastecimentos"}
            </Text>
          </View>
        </View>

        {/* Banner de Calibragem Inteligente da Média Mensal */}
        {mostrarSugestaoCalibragem && (
          <View className="bg-primary-10 border border-primary/30 rounded-md p-4 mb-4">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-2">
                <Text className="text-xs font-bold text-primary uppercase">
                  Calibragem de Projeção
                </Text>
                <Text className="text-caption font-semibold text-text-high mt-0.5">
                  Seu ritmo real está em{" "}
                  {formatarKm(resumo.mediaMensalRealEstimada)}/mês
                </Text>
                <Text className="text-xs text-text-low mt-0.5">
                  Hoje o veículo usa {formatarKm(mediaAtualConfigurada)}/mês nos
                  cálculos financeiros e alertas de saúde.
                </Text>
              </View>
            </View>

            <Pressable
              onPress={handleAplicarMediaReal}
              disabled={aplicandoMedia}
              className="mt-3 bg-primary py-2.5 px-4 rounded-full flex-row items-center justify-center"
            >
              <RefreshCw size={14} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white ml-1.5">
                {aplicandoMedia
                  ? "Aplicando..."
                  : `Atualizar média para ${formatarKm(
                      resumo.mediaMensalRealEstimada
                    )}/mês`}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Atalhos Rápidos de Lançamento */}
        <View className="flex-row gap-3 mb-5">
          <Pressable
            onPress={() => abrirModalRegistro(false)}
            className="flex-1 bg-surface border border-border rounded-md p-3.5 flex-row items-center justify-center"
          >
            <Gauge size={18} color="#0EA5E9" />
            <Text className="text-xs font-bold text-text-high ml-2">
              + Lançar Rodagem
            </Text>
          </Pressable>

          <Pressable
            onPress={() => abrirModalRegistro(true)}
            className="flex-1 bg-surface border border-border rounded-md p-3.5 flex-row items-center justify-center"
          >
            <Fuel size={18} color="#F59E0B" />
            <Text className="text-xs font-bold text-text-high ml-2">
              + Abastecimento
            </Text>
          </Pressable>
        </View>

        {/* Lista Cronológica */}
        <Text className="text-caption font-semibold text-text-high mb-2.5">
          Histórico de Rodagem ({registros.length})
        </Text>

        {registros.length === 0 ? (
          <View className="bg-surface border border-dashed border-border rounded-md p-8 items-center">
            <CalendarDays size={32} color="#0EA5E9" />
            <Text className="text-heading-2 text-text-high text-center mt-3">
              Nenhum trajeto registrado
            </Text>
            <Text className="text-caption text-text-low text-center mt-1 mb-6">
              Anote seus deslocamentos diários ou abastecimentos para manter o hodômetro sempre em dia e descobrir sua média real de km/L e km/mês.
            </Text>
            <Pressable
              onPress={() => abrirModalRegistro(false)}
              className="bg-primary px-6 py-3.5 rounded-full flex-row items-center"
            >
              <Plus size={18} color="#FFFFFF" />
              <Text className="text-base font-bold text-white ml-1.5">
                Fazer Primeiro Registro
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="gap-2.5">
            {registros.map((reg) => {
              const isAbastecimento =
                reg.litrosAbastecidos !== null ||
                reg.valorAbastecimento !== null;

              return (
                <View
                  key={reg.id}
                  className="bg-surface border border-border rounded-md p-4"
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-2">
                      <View className="flex-row items-center gap-2 mb-1">
                        <Text className="text-[11px] font-semibold text-primary">
                          {timestampParaDataBR(reg.dataRegistro)}
                        </Text>
                        <View
                          className={`px-2 py-0.5 rounded-full ${
                            isAbastecimento ? "bg-warning/10" : "bg-primary-10"
                          }`}
                        >
                          <Text
                            className={`text-[10px] font-bold ${
                              isAbastecimento ? "text-warning" : "text-primary"
                            }`}
                          >
                            {labelTagDiario(reg.tag)}
                          </Text>
                        </View>
                      </View>

                      <Text className="text-base font-bold text-text-high">
                        +{formatarKm(reg.kmPercorridos)}
                      </Text>

                      <Text className="text-xs text-text-low mt-0.5">
                        Hodômetro: {formatarKm(reg.hodometroInicial)} →{" "}
                        {formatarKm(reg.hodometroFinal)}
                      </Text>

                      {isAbastecimento && (
                        <View className="flex-row flex-wrap items-center gap-2 mt-2 bg-background px-2.5 py-1.5 rounded-sm">
                          <Droplets size={13} color="#F59E0B" />
                          {reg.litrosAbastecidos !== null && (
                            <Text className="text-xs font-semibold text-text-high">
                              {reg.litrosAbastecidos
                                .toFixed(2)
                                .replace(".", ",")}{" "}
                              L
                            </Text>
                          )}
                          {reg.valorAbastecimento !== null && (
                            <Text className="text-xs font-bold text-text-high">
                              • {formatarMoeda(reg.valorAbastecimento)}
                            </Text>
                          )}
                          {reg.tanqueCheio && (
                            <View className="flex-row items-center">
                              <CheckCircle2 size={11} color="#22C55E" />
                              <Text className="text-[10px] font-semibold text-success ml-0.5">
                                Tanque cheio
                              </Text>
                            </View>
                          )}
                        </View>
                      )}

                      {reg.observacao ? (
                        <Text className="text-xs text-text-high italic mt-1.5">
                          "{reg.observacao}"
                        </Text>
                      ) : null}
                    </View>

                    <Pressable
                      onPress={() => confirmarExclusao(reg)}
                      className="p-2 rounded-sm bg-danger/10"
                    >
                      <Trash2 size={14} color="#EF4444" />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* =================================================================== */}
      {/* MODAL: NOVO REGISTRO NO DIÁRIO DE KM                                */}
      {/* =================================================================== */}
      <Modal
        visible={modalAberto}
        transparent
        animationType="slide"
        onRequestClose={() => setModalAberto(false)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <ScrollView
            className="bg-surface rounded-t-xl max-h-[90%]"
            contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
            keyboardShouldPersistTaps="handled"
          >
            <Text className="text-heading-2 text-text-high">
              Registrar no Diário
            </Text>
            <Text className="text-caption text-text-low mb-4">
              Hodômetro atual: {formatarKm(veiculoAtivo.hodometroAtual)}
            </Text>

            {/* Modo de Entrada */}
            <View className="flex-row bg-background p-1 rounded-full border border-border mb-4">
              <Pressable
                onPress={() => {
                  setModoEntrada("DISTANCIA");
                  setValorKmStr("");
                }}
                className={`flex-1 py-2 rounded-full items-center ${
                  modoEntrada === "DISTANCIA" ? "bg-primary" : ""
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    modoEntrada === "DISTANCIA" ? "text-white" : "text-text-low"
                  }`}
                >
                  KM Percorridos
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setModoEntrada("HODOMETRO");
                  setValorKmStr(String(veiculoAtivo.hodometroAtual));
                }}
                className={`flex-1 py-2 rounded-full items-center ${
                  modoEntrada === "HODOMETRO" ? "bg-primary" : ""
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    modoEntrada === "HODOMETRO" ? "text-white" : "text-text-low"
                  }`}
                >
                  Leitura do Painel
                </Text>
              </Pressable>
            </View>

            <View className="gap-3.5 mb-5">
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-xs text-text-low mb-1">
                    {modoEntrada === "DISTANCIA"
                      ? "Distância (km) *"
                      : "Hodômetro Final (km) *"}
                  </Text>
                  <TextInput
                    value={valorKmStr}
                    onChangeText={setValorKmStr}
                    keyboardType="number-pad"
                    placeholder={
                      modoEntrada === "DISTANCIA" ? "Ex.: 65" : "Ex.: 45280"
                    }
                    placeholderTextColor="#94A3B8"
                    autoFocus
                    className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-base font-bold text-text-high"
                  />
                </View>

                <View className="flex-1">
                  <Text className="text-xs text-text-low mb-1">
                    Data (DD/MM/AAAA) *
                  </Text>
                  <TextInput
                    value={dataStr}
                    onChangeText={setDataStr}
                    placeholder="DD/MM/AAAA"
                    placeholderTextColor="#94A3B8"
                    className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-base text-text-high"
                  />
                </View>
              </View>

              {/* Tags de Uso */}
              {!incluirAbastecimento && (
                <View>
                  <Text className="text-xs text-text-low mb-1.5">
                    Tipo de Uso
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {TAGS_DISPONIVEIS.filter((t) => t !== "ABASTECIMENTO").map(
                      (t) => {
                        const ativo = tag === t;
                        return (
                          <Pressable
                            key={t}
                            onPress={() => setTag(t)}
                            className={`px-3 py-1.5 rounded-full border ${
                              ativo
                                ? "bg-primary border-primary"
                                : "bg-background border-border"
                            }`}
                          >
                            <Text
                              className={`text-xs font-semibold ${
                                ativo ? "text-white" : "text-text-low"
                              }`}
                            >
                              {labelTagDiario(t)}
                            </Text>
                          </Pressable>
                        );
                      }
                    )}
                  </View>
                </View>
              )}

              {/* Switch Abastecimento */}
              <View className="flex-row items-center justify-between pt-2 border-t border-border">
                <View className="flex-1 pr-2">
                  <Text className="text-xs font-semibold text-text-high">
                    Houve abastecimento neste registro?
                  </Text>
                  <Text className="text-[11px] text-text-low">
                    Calcula média de km/L e gasto com combustível
                  </Text>
                </View>
                <Switch
                  value={incluirAbastecimento}
                  onValueChange={setIncluirAbastecimento}
                  trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
                />
              </View>

              {incluirAbastecimento && (
                <View className="bg-background border border-border rounded-sm p-3 gap-3">
                  <View className="flex-row gap-3">
                    <View className="flex-1">
                      <Text className="text-xs text-text-low mb-1">
                        Litros (L)
                      </Text>
                      <TextInput
                        value={litrosStr}
                        onChangeText={setLitrosStr}
                        keyboardType="numeric"
                        placeholder="Ex.: 35.5"
                        placeholderTextColor="#94A3B8"
                        className="border border-border rounded-sm px-3 py-2 bg-surface text-base text-text-high"
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="text-xs text-text-low mb-1">
                        Valor Pago (R$)
                      </Text>
                      <TextInput
                        value={valorAbastecimentoStr}
                        onChangeText={setValorAbastecimentoStr}
                        keyboardType="numeric"
                        placeholder="Ex.: 210.00"
                        placeholderTextColor="#94A3B8"
                        className="border border-border rounded-sm px-3 py-2 bg-surface text-base text-text-high"
                      />
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs font-semibold text-text-high">
                      Completou o tanque (Tanque Cheio)
                    </Text>
                    <Switch
                      value={tanqueCheio}
                      onValueChange={setTanqueCheio}
                      trackColor={{ true: "#22C55E", false: "#CBD5E1" }}
                    />
                  </View>
                </View>
              )}

              <View>
                <Text className="text-xs text-text-low mb-1">
                  Observação — Opcional
                </Text>
                <TextInput
                  value={observacao}
                  onChangeText={setObservacao}
                  placeholder="Ex.: Turno manhã, Posto Shell Centro, viagem..."
                  placeholderTextColor="#94A3B8"
                  className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-caption text-text-high"
                />
              </View>

              <View className="flex-row items-center justify-between pt-2 border-t border-border">
                <View className="flex-1 pr-2">
                  <Text className="text-xs font-semibold text-text-high">
                    Atualizar hodômetro do veículo
                  </Text>
                  <Text className="text-[11px] text-text-low">
                    Sincroniza o KM atual na Home e nos alertas de peças
                  </Text>
                </View>
                <Switch
                  value={atualizarHodometro}
                  onValueChange={setAtualizarHodometro}
                  trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
                />
              </View>
            </View>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setModalAberto(false)}
                className="flex-1 py-3.5 rounded-full bg-background border border-border items-center"
              >
                <Text className="text-caption font-semibold text-text-low">
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSalvarRegistro}
                disabled={salvando}
                className="flex-1 py-3.5 rounded-full bg-primary items-center"
              >
                <Text className="text-caption font-bold text-white">
                  {salvando ? "Salvando..." : "Salvar Registro"}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
