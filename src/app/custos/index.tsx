import { eq } from "drizzle-orm";
import { useFocusEffect, useRouter } from "expo-router";
import {
    ArrowLeft,
    Layers,
    Pencil,
    Plus,
    Trash2,
    Wrench,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../contexts/VeiculoContext";
import {
    CategoriaCusto,
    formatarNomeCategoria,
    formatarPeriodicidadeLabel,
} from "../../core/catalogoCustos";
import { db } from "../../db/client";
import { ItemCusto, itensCusto } from "../../db/schema";
import { formatarKm, formatarMoeda } from "../../utils/formatadores";

const ORDEM_CATEGORIAS: CategoriaCusto[] = [
  "MANUTENCAO",
  "COMBUSTIVEL",
  "DOCUMENTACAO",
  "CUSTOS_FIXOS",
  "OUTROS",
];

export default function CustosListaScreen() {
  const router = useRouter();
  const { veiculoAtivo } = useVeiculo();
  const [itens, setItens] = useState<ItemCusto[]>([]);

  const carregarItens = useCallback(async () => {
    if (!veiculoAtivo) {
      setItens([]);
      return;
    }
    const lista = await db
      .select()
      .from(itensCusto)
      .where(eq(itensCusto.veiculoId, veiculoAtivo.id));
    setItens(lista);
  }, [veiculoAtivo]);

  useFocusEffect(
    useCallback(() => {
      carregarItens();
    }, [carregarItens])
  );

  function confirmarExclusaoItem(item: ItemCusto) {
    Alert.alert(
      "Excluir item",
      `Deseja remover "${item.nome}" deste veículo?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            await db.delete(itensCusto).where(eq(itensCusto.id, item.id));
            carregarItens();
          },
        },
      ]
    );
  }

  function confirmarLimparTodos() {
    if (!veiculoAtivo || itens.length === 0) return;
    Alert.alert(
      "Limpar todos os custos",
      `Deseja remover todos os ${itens.length} itens cadastrados para ${veiculoAtivo.modelo}?`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Limpar Tudo",
          style: "destructive",
          onPress: async () => {
            await db
              .delete(itensCusto)
              .where(eq(itensCusto.veiculoId, veiculoAtivo.id));
            carregarItens();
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
          <Text className="text-heading-2 text-text-high">Peças & Custos</Text>
          <Text className="text-xs text-text-low">{veiculoAtivo.modelo}</Text>
        </View>
        <Pressable
          onPress={() => router.push("/custos/hub-importacao")}
          className="w-10 h-10 rounded-full items-center justify-center bg-primary"
        >
          <Plus size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {itens.length === 0 ? (
          <View className="bg-surface border border-dashed border-border rounded-md p-8 items-center mt-4">
            <View className="w-14 h-14 rounded-full bg-primary-10 items-center justify-center mb-3">
              <Wrench size={26} color="#0EA5E9" />
            </View>
            <Text className="text-heading-2 text-text-high text-center">
              Nenhuma peça ou despesa mapeada
            </Text>
            <Text className="text-caption text-text-low text-center mt-1 mb-6">
              Importe uma lista pronta via IA, use um perfil pré-definido ou cadastre itens manualmente.
            </Text>
            <Pressable
              onPress={() => router.push("/custos/hub-importacao")}
              className="bg-primary px-6 py-3.5 rounded-full flex-row items-center"
            >
              <Layers size={18} color="#FFFFFF" />
              <Text className="text-base font-semibold text-white ml-2">
                Mapear Custos Agora
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="gap-5">
            {ORDEM_CATEGORIAS.map((cat) => {
              const grupo = itens.filter((i) => i.categoria === cat);
              if (grupo.length === 0) return null;

              return (
                <View key={cat}>
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-caption font-bold text-text-high">
                      {formatarNomeCategoria(cat)}
                    </Text>
                    <Text className="text-xs text-text-low">
                      {grupo.length} {grupo.length === 1 ? "item" : "itens"}
                    </Text>
                  </View>

                  <View className="gap-2.5">
                    {grupo.map((item) => {
                      const isHibrido =
                        Boolean(item.durabilidadeKm) &&
                        Boolean(item.durabilidadeDias);

                      return (
                        <View
                          key={item.id}
                          className="bg-surface border border-border rounded-md p-4"
                        >
                          <View className="flex-row items-start justify-between">
                            <View className="flex-1 pr-3">
                              <View className="flex-row items-center gap-1.5 mb-1">
                                <View className="bg-background border border-border px-2 py-0.5 rounded-full">
                                  <Text className="text-[10px] font-semibold text-text-low">
                                    {item.origemDado}
                                  </Text>
                                </View>
                                {isHibrido && (
                                  <View className="bg-primary-10 px-2 py-0.5 rounded-full">
                                    <Text className="text-[10px] font-semibold text-primary">
                                      Híbrido KM + Tempo
                                    </Text>
                                  </View>
                                )}
                              </View>

                              <Text className="text-base font-semibold text-text-high">
                                {item.nome}
                              </Text>

                              <Text className="text-xs text-text-low mt-1">
                                {[
                                  item.durabilidadeKm
                                    ? `A cada ${formatarKm(item.durabilidadeKm)}`
                                    : null,
                                  item.durabilidadeDias
                                    ? formatarPeriodicidadeLabel(
                                        item.periodicidadeTipo,
                                        item.durabilidadeDias
                                      )
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </Text>
                            </View>

                            <Text className="text-heading-2 text-text-high">
                              {formatarMoeda(item.valorAtual)}
                            </Text>
                          </View>

                          <View className="flex-row items-center justify-between mt-3 pt-2.5 border-t border-border">
                            <Text className="text-xs text-text-low">
                              Última troca: {formatarKm(item.kmUltimaTroca)}
                            </Text>

                            <View className="flex-row gap-2">
                              <Pressable
                                onPress={() =>
                                  router.push({
                                    pathname: "/custos/form",
                                    params: { id: item.id },
                                  })
                                }
                                className="p-2 rounded-sm bg-background border border-border"
                              >
                                <Pencil size={15} color="#0F172A" />
                              </Pressable>
                              <Pressable
                                onPress={() => confirmarExclusaoItem(item)}
                                className="p-2 rounded-sm bg-danger/10 border border-danger/20"
                              >
                                <Trash2 size={15} color="#EF4444" />
                              </Pressable>
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}

            <Pressable
              onPress={confirmarLimparTodos}
              className="mt-2 py-3 rounded-full border border-danger/40 items-center"
            >
              <Text className="text-caption font-semibold text-danger">
                Limpar Todos os Custos Deste Veículo
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}