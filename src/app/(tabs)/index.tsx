import { eq } from "drizzle-orm";
import { Href, useFocusEffect, useRouter } from "expo-router";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bike,
  Calculator,
  CalendarDays,
  Car,
  ChevronRight,
  Database,
  FileText,
  Gauge,
  HeartPulse,
  Pencil,
  Plus,
  Truck,
  Wrench,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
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
  const { listaVeiculos, veiculoAtivo, recarregarVeiculos } = useVeiculo();

  const [custosVeiculo, setCustosVeiculo] = useState<ItemCusto[]>([]);

  // Modal rápido de atualização de hodômetro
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

  const resumoFinanceiro = useMemo(() => {
    const kmRef =
      veiculoAtivo?.kmMediaMensal && veiculoAtivo.kmMediaMensal > 0
        ? veiculoAtivo.kmMediaMensal
        : 1000;
    return calcularAnaliseFinanceira({
      custos: custosVeiculo,
      diasPeriodo: 30,
      kmInformadoPeriodo: kmRef,
    });
  }, [custosVeiculo, veiculoAtivo]);

  const resumoSaude = useMemo(() => {
    if (!veiculoAtivo) return null;
    return calcularResumoSaudeVeiculo(custosVeiculo, veiculoAtivo);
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
      Alert.alert("Valor inválido", "Informe uma quilometragem válida.");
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
    } catch {
      Alert.alert("Erro", "Não foi possível atualizar o hodômetro.");
    } finally {
      setSalvandoKm(false);
    }
  }

  function renderIconeVeiculo(tipo: string) {
    if (tipo === "MOTO") return <Bike size={24} color="#0EA5E9" />;
    if (tipo === "CAMINHAO") return <Truck size={24} color="#0EA5E9" />;
    return <Car size={24} color="#0EA5E9" />;
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* Top Bar */}
        <View className="flex-row items-center justify-between mb-6">
          <View>
            <Text className="text-heading-1 text-text-high">WiseKM</Text>
            <Text className="text-caption text-text-low">
              Gestão Financeira Veicular
            </Text>
          </View>

          <View className="flex-row items-center gap-2">
            <Pressable
              onPress={() => router.push("/configuracoes/backup" as Href)}
              className="bg-surface border border-border w-10 h-10 rounded-full items-center justify-center"
            >
              <Database size={16} color="#0F172A" />
            </Pressable>

            <Pressable
              onPress={() => router.push("/veiculos")}
              className="bg-surface border border-border px-3.5 py-2 rounded-full flex-row items-center"
            >
              <ArrowLeftRight size={15} color="#0EA5E9" />
              <Text className="text-caption font-semibold text-text-high ml-1.5">
                Garagem ({listaVeiculos.length})
              </Text>
            </Pressable>
          </View>
        </View>

        {!veiculoAtivo ? (
          <View className="bg-surface border border-dashed border-border rounded-md p-8 items-center mt-2">
            <View className="w-16 h-16 rounded-full bg-primary-10 items-center justify-center mb-4">
              <Car size={32} color="#0EA5E9" />
            </View>
            <Text className="text-heading-1 text-text-high text-center mb-2">
              Nenhum veículo na garagem
            </Text>
            <Text className="text-base text-text-low text-center mb-6">
              Cadastre seu primeiro carro, moto ou caminhão via Tabela FIPE ou manualmente para calcular seus custos reais por KM.
            </Text>
            <Pressable
              onPress={() => router.push("/veiculos/novo")}
              className="bg-primary px-7 py-4 rounded-full flex-row items-center"
            >
              <Plus size={20} color="#FFFFFF" />
              <Text className="text-base font-bold text-white ml-2">
                Cadastrar meu veículo
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="gap-4">
            {/* Card Principal do Veículo */}
            <View className="bg-surface border border-border rounded-md p-5">
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center gap-2">
                  <View className="w-10 h-10 rounded-full bg-primary-10 items-center justify-center">
                    {renderIconeVeiculo(veiculoAtivo.tipo)}
                  </View>
                  <View>
                    <Text className="text-xs font-semibold text-primary">
                      {labelTipoVeiculo(veiculoAtivo.tipo)} •{" "}
                      {labelPerfilCusto(veiculoAtivo.perfilCusto)}
                    </Text>
                    <Text className="text-xs text-text-low">
                      FIPE: {veiculoAtivo.codigoFipe}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() =>
                    router.push(`/veiculos/editar/${veiculoAtivo.id}`)
                  }
                  className="p-2 rounded-full bg-background border border-border"
                >
                  <Pencil size={16} color="#0F172A" />
                </Pressable>
              </View>

              {veiculoAtivo.apelido ? (
                <Text className="text-caption font-semibold text-primary mb-0.5">
                  {veiculoAtivo.apelido}
                </Text>
              ) : null}

              <Text className="text-heading-1 text-text-high">
                {veiculoAtivo.marca} {veiculoAtivo.modelo}
              </Text>
              <Text className="text-caption text-text-low mt-0.5">
                Ano/Modelo: {veiculoAtivo.ano}
              </Text>

              {/* Métricas do Veículo */}
              <View className="flex-row gap-3 mt-5 pt-4 border-t border-border">
                <Pressable
                  onPress={abrirModalKm}
                  className="flex-1 bg-background border border-border rounded-sm p-3"
                >
                  <View className="flex-row items-center justify-between">
                    <Text className="text-xs text-text-low">Hodômetro</Text>
                    <Gauge size={14} color="#0EA5E9" />
                  </View>
                  <Text className="text-heading-2 text-text-high mt-1">
                    {formatarKm(veiculoAtivo.hodometroAtual)}
                  </Text>
                  <Text className="text-xs text-primary font-medium mt-0.5">
                    Toque para atualizar
                  </Text>
                </Pressable>

                <View className="flex-1 bg-background border border-border rounded-sm p-3">
                  <Text className="text-xs text-text-low">Valor FIPE</Text>
                  <Text className="text-heading-2 text-text-high mt-1">
                    {formatarMoeda(veiculoAtivo.valorFipeAtual)}
                  </Text>
                  <Text className="text-xs text-text-low mt-0.5">
                    {veiculoAtivo.kmMediaMensal
                      ? `Média: ${formatarKm(veiculoAtivo.kmMediaMensal)}/mês`
                      : "Média: 1.000 km (padrão)"}
                  </Text>
                </View>
              </View>

              {/* Indicadores Financeiros Calculados */}
              {custosVeiculo.length > 0 && (
                <View className="flex-row gap-2.5 mt-3 pt-3 border-t border-border">
                  <View className="flex-1 bg-primary-10 rounded-sm p-2.5">
                    <Text className="text-[10px] font-bold text-primary uppercase">
                      Custo Variável
                    </Text>
                    <Text className="text-base font-bold text-text-high mt-0.5">
                      {formatarMoeda(resumoFinanceiro.custoVariavelPorKm)}/km
                    </Text>
                  </View>
                  <View className="flex-1 bg-background border border-border rounded-sm p-2.5">
                    <Text className="text-[10px] font-bold text-text-low uppercase">
                      Fixo Mensal
                    </Text>
                    <Text className="text-base font-bold text-text-high mt-0.5">
                      {formatarMoeda(resumoFinanceiro.custoFixoNoPeriodo)}
                    </Text>
                  </View>
                  <View className="flex-1 bg-background border border-border rounded-sm p-2.5">
                    <Text className="text-[10px] font-bold text-text-low uppercase">
                      Total Estimado
                    </Text>
                    <Text className="text-base font-bold text-primary mt-0.5">
                      {formatarMoeda(resumoFinanceiro.custoTotalNoPeriodo)}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Banner Preventivo de Saúde */}
            {resumoSaude &&
              resumoSaude.qtdVencidos + resumoSaude.qtdAtencao > 0 && (
                <Pressable
                  onPress={() => router.push("/(tabs)/saude")}
                  className={`border rounded-md p-4 flex-row items-center justify-between ${
                    resumoSaude.qtdVencidos > 0
                      ? "bg-danger/10 border-danger/40"
                      : "bg-warning/10 border-warning/40"
                  }`}
                >
                  <View className="flex-row items-center flex-1 pr-2">
                    <AlertTriangle
                      size={20}
                      color={
                        resumoSaude.qtdVencidos > 0 ? "#EF4444" : "#F59E0B"
                      }
                    />
                    <View className="ml-3 flex-1">
                      <Text className="text-caption font-bold text-text-high">
                        {resumoSaude.qtdVencidos > 0
                          ? `${resumoSaude.qtdVencidos} item(ns) vencido(s)`
                          : `${resumoSaude.qtdAtencao} item(ns) em atenção`}
                      </Text>
                      <Text className="text-xs text-text-low">
                        Saúde geral em {resumoSaude.scoreGeralPct}% • Toque para ver ou registrar troca
                      </Text>
                    </View>
                  </View>
                </Pressable>
              )}

            {/* Atalhos Rápidos */}
            <Text className="text-caption font-semibold text-text-high mt-2">
              Ações Rápidas
            </Text>
            <View className="flex-row gap-3">
              <Pressable
                onPress={() => router.push("/custos")}
                className="flex-1 bg-surface border border-primary/40 rounded-md p-4 items-center"
              >
                <View className="w-10 h-10 rounded-full bg-primary-10 items-center justify-center mb-2">
                  <Wrench size={20} color="#0EA5E9" />
                </View>
                <Text className="text-caption font-semibold text-text-high text-center">
                  Peças & Custos
                </Text>
              </Pressable>

              <Pressable
                onPress={() => router.push("/(tabs)/simulador")}
                className="flex-1 bg-surface border border-border rounded-md p-4 items-center"
              >
                <View className="w-10 h-10 rounded-full bg-primary-10 items-center justify-center mb-2">
                  <Calculator size={20} color="#0EA5E9" />
                </View>
                <Text className="text-caption font-semibold text-text-high text-center">
                  Simular Custos
                </Text>
              </Pressable>
            </View>

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => router.push("/(tabs)/saude")}
                className="flex-1 bg-surface border border-border rounded-md p-4 items-center"
              >
                <View className="w-10 h-10 rounded-full bg-success/10 items-center justify-center mb-2">
                  <HeartPulse size={20} color="#22C55E" />
                </View>
                <Text className="text-caption font-semibold text-text-high text-center">
                  Saúde & Cofrinho
                </Text>
              </Pressable>

              <Pressable
                onPress={() => router.push("/(tabs)/diario")}
                className="flex-1 bg-surface border border-border rounded-md p-4 items-center"
              >
                <View className="w-10 h-10 rounded-full bg-warning/10 items-center justify-center mb-2">
                  <CalendarDays size={20} color="#F59E0B" />
                </View>
                <Text className="text-caption font-semibold text-text-high text-center">
                  Diário de KM
                </Text>
              </Pressable>
            </View>

            {/* Acesso Direto ao Histórico Documental & Dossiê PDF */}
            <Pressable
              onPress={() => router.push("/manutencoes" as Href)}
              className="bg-surface border border-border rounded-md p-4 flex-row items-center justify-between"
            >
              <View className="flex-row items-center flex-1 pr-2">
                <View className="w-10 h-10 rounded-full bg-primary-10 items-center justify-center mr-3">
                  <FileText size={20} color="#0EA5E9" />
                </View>
                <View className="flex-1">
                  <Text className="text-caption font-bold text-text-high">
                    Histórico de Manutenções & Dossiê PDF
                  </Text>
                  <Text className="text-xs text-text-low">
                    Comprovantes com fotos e relatório para revenda
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color="#64748B" />
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Modal Atualização Rápida de Hodômetro */}
      <Modal
        visible={modalKmAberto}
        transparent
        animationType="fade"
        onRequestClose={() => setModalKmAberto(false)}
      >
        <View className="flex-1 bg-black/50 justify-center px-6">
          <View className="bg-surface rounded-md p-6">
            <Text className="text-heading-2 text-text-high mb-1">
              Atualizar Hodômetro
            </Text>
            <Text className="text-caption text-text-low mb-4">
              Informe a quilometragem atual exibida no painel do veículo.
            </Text>

            <TextInput
              value={novoKmStr}
              onChangeText={setNovoKmStr}
              keyboardType="number-pad"
              autoFocus
              className="border border-border rounded-sm px-4 py-3 bg-background text-heading-2 text-text-high mb-5"
            />

            <View className="flex-row gap-3">
              <Pressable
                onPress={() => setModalKmAberto(false)}
                className="flex-1 py-3 rounded-full bg-background border border-border items-center"
              >
                <Text className="text-caption font-semibold text-text-low">
                  Cancelar
                </Text>
              </Pressable>
              <Pressable
                onPress={handleSalvarKmRapido}
                disabled={salvandoKm}
                className="flex-1 py-3 rounded-full bg-primary items-center"
              >
                <Text className="text-caption font-semibold text-white">
                  {salvandoKm ? "Salvando..." : "Salvar KM"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
