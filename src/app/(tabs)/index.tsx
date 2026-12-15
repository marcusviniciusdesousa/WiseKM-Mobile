import { Car } from "lucide-react-native";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../contexts/VeiculoContext";

export default function DashboardScreen() {
  const { listaVeiculos, veiculoAtivo } = useVeiculo();

  return (
    <SafeAreaView className="flex-1 bg-background px-4 pt-4">
      <View className="flex-row items-center justify-between mb-6">
        <View>
          <Text className="text-heading-1 text-text-high">WiseKM</Text>
          <Text className="text-caption text-text-low">
            Gestão Financeira Veicular
          </Text>
        </View>
        <View className="bg-primary-10 px-3 py-1.5 rounded-full flex-row items-center">
          <Car size={16} color="#0EA5E9" />
          <Text className="text-caption font-semibold text-primary ml-1.5">
            {listaVeiculos.length} na garagem
          </Text>
        </View>
      </View>

      <View className="bg-surface border border-border rounded-md p-6 items-center">
        <View className="w-14 h-14 rounded-full bg-primary-10 items-center justify-center mb-3">
          <Car size={28} color="#0EA5E9" />
        </View>
        <Text className="text-heading-2 text-text-high text-center mb-1">
          {veiculoAtivo
            ? `${veiculoAtivo.marca} ${veiculoAtivo.modelo}`
            : "Nenhum veículo cadastrado"}
        </Text>
        <Text className="text-caption text-text-low text-center">
          Base SQLite, Drizzle ORM e Design System operacionais. Pronto para a Etapa 2 (Garagem & FIPE).
        </Text>
      </View>
    </SafeAreaView>
  );
}