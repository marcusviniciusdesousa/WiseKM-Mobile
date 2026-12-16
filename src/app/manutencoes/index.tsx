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
    Alert,
    Image,
    Modal,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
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
    const totalInvestido = lista.reduce((acc, m) => acc + m.valorPago, 0);
    let somaPrevisto = 0;
    let somaRealComPrevisao = 0;

    lista.forEach((m) => {
      if (m.valorPrevistoEpoca !== null && m.valorPrevistoEpoca > 0) {
        somaPrevisto += m.valorPrevistoEpoca;
        somaRealComPrevisao += m.valorPago;
      }
    });

    return {
      totalInvestido,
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
      Alert.alert(
        "Erro ao gerar PDF",
        "Não foi possível montar o arquivo PDF neste dispositivo."
      );
    } finally {
      setGerandoPdf(false);
    }
  }

  function confirmarExclusao(reg: ManutencaoDetalhada) {
    Alert.alert(
      "Excluir manutenção",
      `Deseja remover "${reg.titulo}" (${formatarMoeda(
        reg.valorPago
      )}) do histórico?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            await excluirManutencao(reg);
            carregar();
          },
        },
      ]
    );
  }

  if (!veiculoAtivo) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center p-6">
        <Text className="text-heading-2 text-text-high">
          Nenhum veículo selecionado
        </Text>
        <Pressable
          onPress={() => router.back()}
          className="mt-4 px-5 py-2.5 rounded-full bg-primary"
        >
          <Text className="text-caption font-semibold text-white">Voltar</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-surface border-b border-border">
        <Pressable
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full items-center justify-center bg-background"
        >
          <ArrowLeft size={20} color="#0F172A" />
        </Pressable>
        <View className="items-center">
          <Text className="text-heading-2 text-text-high">
            Histórico & Dossiê
          </Text>
          <Text className="text-xs text-text-low">{veiculoAtivo.modelo}</Text>
        </View>
        <Pressable
          onPress={() => router.push("/manutencoes/nova" as Href)}
          className="w-10 h-10 rounded-full items-center justify-center bg-primary"
        >
          <Plus size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* KPIs de Investimento & Comparativo */}
        <View className="flex-row gap-3 mb-3">
          <View className="flex-1 bg-surface border border-border rounded-md p-4">
            <Text className="text-[11px] font-bold text-text-low uppercase">
              Total Investido
            </Text>
            <Text className="text-heading-2 text-text-high mt-1">
              {formatarMoeda(resumoFinanceiro.totalInvestido)}
            </Text>
            <Text className="text-[11px] text-text-low mt-0.5">
              {lista.length} {lista.length === 1 ? "serviço" : "serviços"}
            </Text>
          </View>

          <View className="flex-1 bg-surface border border-border rounded-md p-4">
            <Text className="text-[11px] font-bold text-text-low uppercase">
              Previsto vs. Real
            </Text>
            <Text
              className={`text-heading-2 mt-1 ${
                resumoFinanceiro.somaPrevisto === 0
                  ? "text-text-high"
                  : resumoFinanceiro.diferenca >= 0
                  ? "text-success"
                  : "text-danger"
              }`}
            >
              {resumoFinanceiro.somaPrevisto === 0
                ? "—"
                : `${
                    resumoFinanceiro.diferenca >= 0 ? "Economia " : "+"
                  }${formatarMoeda(Math.abs(resumoFinanceiro.diferenca))}`}
            </Text>
            <Text className="text-[11px] text-text-low mt-0.5">
              Nos itens monitorados
            </Text>
          </View>
        </View>

        {/* Botão Exportar Dossiê PDF para Revenda */}
        <Pressable
          onPress={handleExportarPdf}
          disabled={gerandoPdf}
          className="bg-text-high py-3.5 px-5 rounded-full flex-row items-center justify-center mb-5"
        >
          {gerandoPdf ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <FileText size={18} color="#FFFFFF" />
          )}
          <Text className="text-caption font-bold text-white ml-2">
            {gerandoPdf
              ? "Gerando Dossiê PDF..."
              : "Exportar Dossiê PDF para Revenda"}
          </Text>
        </Pressable>

        {/* Lista Cronológica */}
        {lista.length === 0 ? (
          <View className="bg-surface border border-dashed border-border rounded-md p-8 items-center">
            <Wrench size={32} color="#0EA5E9" />
            <Text className="text-heading-2 text-text-high text-center mt-3">
              Nenhuma manutenção documentada
            </Text>
            <Text className="text-caption text-text-low text-center mt-1 mb-6">
              Registre revisões, trocas de peças e anexe fotos de notas fiscais para comprovar a procedência do veículo na revenda.
            </Text>
            <Pressable
              onPress={() => router.push("/manutencoes/nova" as Href)}
              className="bg-primary px-6 py-3.5 rounded-full flex-row items-center"
            >
              <Plus size={18} color="#FFFFFF" />
              <Text className="text-base font-bold text-white ml-1.5">
                Registrar Primeira Manutenção
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="gap-3">
            {lista.map((reg) => {
              const diffItem =
                reg.valorPrevistoEpoca !== null
                  ? reg.valorPrevistoEpoca - reg.valorPago
                  : null;

              return (
                <View
                  key={reg.id}
                  className="bg-surface border border-border rounded-md p-4"
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-2">
                      <Text className="text-[11px] font-semibold text-primary">
                        {formatarDataBR(reg.dataManutencao)} •{" "}
                        {formatarKm(reg.hodometroNaTroca)} •{" "}
                        {formatarNomeCategoria(reg.categoria)}
                      </Text>

                      <Text className="text-base font-bold text-text-high mt-0.5">
                        {reg.titulo}
                      </Text>

                      {reg.localOficina ? (
                        <View className="flex-row items-center mt-1">
                          <MapPin size={12} color="#64748B" />
                          <Text className="text-xs text-text-low ml-1">
                            {reg.localOficina}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View className="items-end">
                      <Text className="text-heading-2 text-text-high">
                        {formatarMoeda(reg.valorPago)}
                      </Text>

                      {diffItem !== null && diffItem !== 0 && (
                        <Text
                          className={`text-[10px] font-bold mt-0.5 ${
                            diffItem > 0 ? "text-success" : "text-danger"
                          }`}
                        >
                          {diffItem > 0
                            ? `-${formatarMoeda(diffItem)} vs previsto`
                            : `+${formatarMoeda(Math.abs(diffItem))} vs previsto`}
                        </Text>
                      )}
                    </View>
                  </View>

                  {reg.observacoes ? (
                    <Text className="text-xs text-text-high italic mt-2 bg-background p-2.5 rounded-sm">
                      "{reg.observacoes}"
                    </Text>
                  ) : null}

                  {/* Miniaturas das Fotos Anexadas */}
                  {reg.fotosUris.length > 0 && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      className="mt-3"
                    >
                      <View className="flex-row gap-2">
                        {reg.fotosUris.map((uri, i) => (
                          <Pressable
                            key={`${uri}-${i}`}
                            onPress={() => setFotoAmpliadaUri(uri)}
                          >
                            <Image
                              source={{ uri }}
                              className="w-20 h-20 rounded-sm bg-background border border-border"
                            />
                          </Pressable>
                        ))}
                      </View>
                    </ScrollView>
                  )}

                  <View className="flex-row justify-end mt-3 pt-2 border-t border-border">
                    <Pressable
                      onPress={() => confirmarExclusao(reg)}
                      className="flex-row items-center px-2.5 py-1 rounded-sm bg-danger/10"
                    >
                      <Trash2 size={13} color="#EF4444" />
                      <Text className="text-xs font-semibold text-danger ml-1">
                        Excluir
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modal Visualização Ampliada da Foto */}
      <Modal
        visible={fotoAmpliadaUri !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setFotoAmpliadaUri(null)}
      >
        <View className="flex-1 bg-black/90 items-center justify-center p-4">
          <Pressable
            onPress={() => setFotoAmpliadaUri(null)}
            className="absolute top-12 right-5 z-10 w-10 h-10 rounded-full bg-white/20 items-center justify-center"
          >
            <X size={22} color="#FFFFFF" />
          </Pressable>

          {fotoAmpliadaUri && (
            <Image
              source={{ uri: fotoAmpliadaUri }}
              resizeMode="contain"
              className="w-full h-4/5"
            />
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}
