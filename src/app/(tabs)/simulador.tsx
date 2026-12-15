import { Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function SimuladorScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background p-4">
      <Text className="text-heading-1 text-text-high">Simulador</Text>
      <Text className="text-caption text-text-low mt-1">
        Simulador multi-período, rotina semanal e comparador (Etapa 4).
      </Text>
    </SafeAreaView>
  );
}