import { eq } from "drizzle-orm";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
    Alert,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../../contexts/VeiculoContext";
import { db } from "../../../db/client";
import { veiculos } from "../../../db/schema";

export default function EditarVeiculoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { listaVeiculos, recarregarVeiculos } = useVeiculo();

  const veiculo = listaVeiculos.find((v) => v.id === id);

  const [apelido, setApelido] = useState("");
  const [hodometroStr, setHodometroStr] = useState("");
  const [kmMediaStr, setKmMediaStr] = useState("");
  const [valorFipeStr, setValorFipeStr] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (veiculo) {
      setApelido(veiculo.apelido ?? "");
      setHodometroStr(String(veiculo.hodometroAtual));
      setKmMediaStr(
        veiculo.kmMediaMensal ? String(veiculo.kmMediaMensal) : ""
      );
      setValorFipeStr(String(veiculo.valorFipeAtual));
    }
  }, [veiculo]);

  if (!veiculo) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center p-6">
        <Text className="text-heading-2 text-text-high">
          Veículo não encontrado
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

  async function handleSalvar() {
    if (salvando || !veiculo) return;

    const hodometroNum = parseInt(hodometroStr.replace(/\D/g, ""), 10);
    const valorNum = parseFloat(valorFipeStr.replace(",", "."));
    const kmMediaNum = kmMediaStr.trim()
      ? parseInt(kmMediaStr.replace(/\D/g, ""), 10)
      : null;

    if (isNaN(hodometroNum) || hodometroNum < 0) {
      Alert.alert("Hodômetro inválido", "Informe um valor maior ou igual a 0.");
      return;
    }

    if (isNaN(valorNum) || valorNum <= 0) {
      Alert.alert("Valor inválido", "Informe um valor FIPE válido.");
      return;
    }

    setSalvando(true);
    try {
      await db
        .update(veiculos)
        .set({
          apelido: apelido.trim() || null,
          hodometroAtual: hodometroNum,
          kmMediaMensal:
            kmMediaNum && !isNaN(kmMediaNum) && kmMediaNum > 0
              ? kmMediaNum
              : null,
          valorFipeAtual: valorNum,
          atualizadoEm: Date.now(),
        })
        .where(eq(veiculos.id, veiculo.id));

      await recarregarVeiculos();
      router.back();
    } catch (error) {
      console.error("Erro ao atualizar veículo:", error);
      Alert.alert("Erro", "Não foi possível salvar as alterações.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-4 py-3 bg-surface border-b border-border">
        <Pressable
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full items-center justify-center bg-background"
        >
          <ArrowLeft size={20} color="#0F172A" />
        </Pressable>
        <Text className="text-heading-2 text-text-high">Editar Veículo</Text>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        keyboardShouldPersistTaps="handled"
      >
        <View className="bg-surface border border-border rounded-md p-4 mb-4">
          <Text className="text-xs font-semibold text-primary">
            {veiculo.marca} • {veiculo.ano}
          </Text>
          <Text className="text-heading-2 text-text-high mt-0.5">
            {veiculo.modelo}
          </Text>
        </View>

        <View className="bg-surface border border-border rounded-md p-4 gap-4 mb-6">
          <View>
            <Text className="text-xs text-text-low mb-1">
              Apelido na Garagem
            </Text>
            <TextInput
              value={apelido}
              onChangeText={setApelido}
              placeholder="Ex.: Gol Trabalho"
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>

          <View>
            <Text className="text-xs text-text-low mb-1">
              Hodômetro Atual (km) *
            </Text>
            <TextInput
              value={hodometroStr}
              onChangeText={setHodometroStr}
              keyboardType="number-pad"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>

          <View>
            <Text className="text-xs text-text-low mb-1">
              Rodagem Média Mensal (km/mês)
            </Text>
            <TextInput
              value={kmMediaStr}
              onChangeText={setKmMediaStr}
              keyboardType="number-pad"
              placeholder="Opcional"
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>

          <View>
            <Text className="text-xs text-text-low mb-1">
              Valor FIPE / Venal (R$) *
            </Text>
            <TextInput
              value={valorFipeStr}
              onChangeText={setValorFipeStr}
              keyboardType="numeric"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>
        </View>

        <Pressable
          onPress={handleSalvar}
          disabled={salvando}
          className="py-4 rounded-full bg-primary items-center"
        >
          <Text className="text-base font-bold text-white">
            {salvando ? "Salvando..." : "Salvar Alterações"}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}