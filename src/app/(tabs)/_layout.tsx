import { Tabs } from "expo-router";
import {
  Briefcase,
  Calculator,
  CalendarDays,
  HeartPulse,
  LayoutDashboard,
} from "lucide-react-native";
import { useTheme } from "../../contexts/ThemeContext";

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textLow,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 68,
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Visão Geral",
          tabBarIcon: ({ color }) => (
            <LayoutDashboard color={color} size={23} />
          ),
        }}
      />
      <Tabs.Screen
        name="saude"
        options={{
          title: "Saúde",
          tabBarIcon: ({ color }) => <HeartPulse color={color} size={23} />,
        }}
      />
      <Tabs.Screen
        name="simulador"
        options={{
          title: "Simulador",
          tabBarIcon: ({ color }) => <Calculator color={color} size={23} />,
        }}
      />
      <Tabs.Screen
        name="diario"
        options={{
          title: "Diário",
          tabBarIcon: ({ color }) => <CalendarDays color={color} size={23} />,
        }}
      />
      <Tabs.Screen
        name="trabalho"
        options={{
          title: "Trabalho",
          tabBarIcon: ({ color }) => <Briefcase color={color} size={23} />,
        }}
      />
    </Tabs>
  );
}
