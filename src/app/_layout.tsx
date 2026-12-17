import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import migrations from "../../drizzle/migrations";
import { AnimatedSplash } from "../components/AnimatedSplash";
import { ConfirmProvider } from "../components/ConfirmProvider";
import { ToastProvider } from "../components/ToastProvider";
import { ThemeProvider, useTheme } from "../contexts/ThemeContext";
import { VeiculoProvider } from "../contexts/VeiculoContext";
import { db } from "../db/client";
import "../global.css";

SplashScreen.preventAutoHideAsync().catch(() => {});

function AppContent() {
  const { isDark, colors } = useTheme();
  const { success, error } = useMigrations(db, migrations);
  const [splashFinalizada, setSplashFinalizada] = useState(false);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  if (error) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Text
          style={{
            fontSize: 18,
            fontWeight: "700",
            color: colors.danger,
            marginBottom: 8,
          }}
        >
          Erro ao inicializar banco de dados
        </Text>
        <Text
          style={{
            fontSize: 14,
            color: colors.textLow,
            textAlign: "center",
          }}
        >
          {error.message}
        </Text>
      </View>
    );
  }

  if (!success) {
    return <View style={{ flex: 1, backgroundColor: "#090D16" }} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="veiculos/index" />
        <Stack.Screen name="veiculos/novo" />
        <Stack.Screen name="veiculos/editar/[id]" />
        <Stack.Screen name="custos/index" />
        <Stack.Screen name="custos/hub-importacao" />
        <Stack.Screen name="custos/form" />
        <Stack.Screen name="manutencoes/index" />
        <Stack.Screen name="manutencoes/nova" />
        <Stack.Screen name="configuracoes/index" />
        <Stack.Screen name="configuracoes/backup" />
      </Stack>

      <AnimatedSplash
        visivel={!splashFinalizada}
        onFinish={() => setSplashFinalizada(true)}
      />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ToastProvider>
          <ConfirmProvider>
            <VeiculoProvider>
              <AppContent />
            </VeiculoProvider>
          </ConfirmProvider>
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
