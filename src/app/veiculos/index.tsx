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
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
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
  const {
    listaVeiculos,
    veiculoAtivo,
    selecionarVeiculo,
    recarregarVeiculos,
  } = useVeiculo();

  function confirmarExclusao(id: string, nome: string) {
    Alert.alert(
      "Excluir veículo",
      `Tem certeza que deseja excluir "${nome}"? Todas as peças, manutenções e registros de rodagem desse veículo serão removidos.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: async () => {
            await db.delete(veiculos).where(eq(veiculos.id, id));
            await recarregarVeiculos();
          },
        },
      ]
    );
  }

  function renderIconeTipo(tipo: string, ativo: boolean) {
    const cor = ativo ? "#0EA5E9" : "#64748B";
    if (tipo === "MOTO") return <Bike size={22} color={cor} />;
    if (tipo === "CAMINHAO") return <Truck size={22} color={cor} />;
    return <Car size={22} color={cor} />;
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
        <Text className="text-heading-2 text-text-high">Minha Garagem</Text>
        <Pressable
          onPress={() => router.push("/veiculos/novo")}
          className="w-10 h-10 rounded-full items-center justify-center bg-primary"
        >
          <Plus size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <Text className="text-caption text-text-low mb-4">
          Toque em um veículo para ativá-lo no painel principal ({listaVeiculos.length}{" "}
          {listaVeiculos.length === 1 ? "cadastrado" : "cadastrados"}).
        </Text>

        {listaVeiculos.length === 0 ? (
          <View className="bg-surface border border-dashed border-border rounded-md p-8 items-center mt-4">
            <Car size={36} color="#0EA5E9" />
            <Text className="text-heading-2 text-text-high mt-3 text-center">
              Garagem vazia
            </Text>
            <Text className="text-caption text-text-low text-center mt-1 mb-5">
              Adicione seu primeiro carro, moto ou caminhão para começar.
            </Text>
            <Pressable
              onPress={() => router.push("/veiculos/novo")}
              className="bg-primary px-6 py-3.5 rounded-full"
            >
              <Text className="text-base font-semibold text-white">
                Cadastrar Veículo
              </Text>
            </Pressable>
          </View>
        ) : (
          <View className="gap-3">
            {listaVeiculos.map((v) => {
              const ativo = veiculoAtivo?.id === v.id;
              return (
                <Pressable
                  key={v.id}
                  onPress={() => {
                    selecionarVeiculo(v.id);
                    router.back();
                  }}
                  className={`bg-surface rounded-md p-4 border ${
                    ativo ? "border-primary border-2" : "border-border"
                  }`}
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-row items-center flex-1 pr-2">
                      <View
                        className={`w-11 h-11 rounded-full items-center justify-center ${
                          ativo ? "bg-primary-10" : "bg-background"
                        }`}
                      >
                        {renderIconeTipo(v.tipo, ativo)}
                      </View>
                      <View className="ml-3 flex-1">
                        <View className="flex-row items-center gap-2">
                          <Text className="text-xs font-semibold text-primary">
                            {labelTipoVeiculo(v.tipo)} •{" "}
                            {labelPerfilCusto(v.perfilCusto)}
                          </Text>
                        </View>
                        <Text
                          numberOfLines={1}
                          className="text-heading-2 text-text-high mt-0.5"
                        >
                          {v.apelido ? `${v.apelido} (${v.modelo})` : `${v.marca} ${v.modelo}`}
                        </Text>
                        <Text className="text-xs text-text-low mt-0.5">
                          {v.marca} • {v.ano}
                        </Text>
                      </View>
                    </View>

                    {ativo && (
                      <View className="flex-row items-center bg-primary-10 px-2.5 py-1 rounded-full">
                        <CheckCircle2 size={14} color="#0EA5E9" />
                        <Text className="text-xs font-semibold text-primary ml-1">
                          Ativo
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Métricas + Ações */}
                  <View className="flex-row items-center justify-between mt-4 pt-3 border-t border-border">
                    <View className="flex-row gap-4">
                      <View>
                        <Text className="text-xs text-text-low">Hodômetro</Text>
                        <Text className="text-caption font-semibold text-text-high">
                          {formatarKm(v.hodometroAtual)}
                        </Text>
                      </View>
                      <View>
                        <Text className="text-xs text-text-low">Valor FIPE</Text>
                        <Text className="text-caption font-semibold text-text-high">
                          {formatarMoeda(v.valorFipeAtual)}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row gap-2">
                      <Pressable
                        onPress={() => router.push(`/veiculos/editar/${v.id}`)}
                        className="p-2 rounded-sm bg-background border border-border"
                      >
                        <Pencil size={16} color="#0F172A" />
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          confirmarExclusao(v.id, `${v.marca} ${v.modelo}`)
                        }
                        className="p-2 rounded-sm bg-danger/10 border border-danger/20"
                      >
                        <Trash2 size={16} color="#EF4444" />
                      </Pressable>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}