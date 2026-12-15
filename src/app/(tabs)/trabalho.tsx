import { Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function TrabalhoScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background p-4">
      <Text className="text-heading-1 text-text-high">Modo Trabalho</Text>
      <Text className="text-caption text-text-low mt-1">
        Faturamento, custo real/km e lucro líquido (Etapa 7).
      </Text>
    </SafeAreaView>
  );
}