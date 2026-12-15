import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import migrations from "../../drizzle/migrations";
import { VeiculoProvider } from "../contexts/VeiculoContext";
import { db } from "../db/client";
import "../global.css";

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-background p-6">
        <Text className="text-heading-2 text-danger mb-2">
          Erro ao inicializar banco de dados
        </Text>
        <Text className="text-caption text-text-low text-center">
          {error.message}
        </Text>
      </View>
    );
  }

  if (!success) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator size="large" color="#0EA5E9" />
        <Text className="text-caption text-text-low mt-3">
          Preparando banco local WiseKM...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <VeiculoProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="veiculos/index" />
          <Stack.Screen name="veiculos/novo" />
          <Stack.Screen name="veiculos/editar/[id]" />
          <Stack.Screen name="custos/index" />
          <Stack.Screen name="custos/hub-importacao" />
          <Stack.Screen name="custos/form" />
        </Stack>
      </VeiculoProvider>
    </SafeAreaProvider>
  );
}