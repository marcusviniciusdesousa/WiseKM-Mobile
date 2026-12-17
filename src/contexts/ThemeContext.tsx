import * as SystemUI from "expo-system-ui";
import { useColorScheme as useNativeWindColorScheme, vars } from "nativewind";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Appearance, View } from "react-native";
import { expoDb } from "../db/client";

export type ModoTema = "sistema" | "claro" | "escuro";

export interface PaletaCores {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  textHigh: string;
  textLow: string;
  primary: string;
  primarySoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  shadowColor: string;
}

const PALETA_CLARA: PaletaCores = {
  background: "#F1F5F9",
  surface: "#FFFFFF",
  surfaceAlt: "#F8FAFC",
  border: "#E2E8F0",
  textHigh: "#0F172A",
  textLow: "#475569",
  primary: "#0284C7",
  primarySoft: "#E0F2FE",
  success: "#16A34A",
  successSoft: "#DCFCE7",
  warning: "#D97706",
  warningSoft: "#FEF3C7",
  danger: "#DC2626",
  dangerSoft: "#FEE2E2",
  shadowColor: "#0F172A",
};

const PALETA_ESCURA: PaletaCores = {
  background: "#090D16",
  surface: "#111827",
  surfaceAlt: "#1E293B",
  border: "#334155",
  textHigh: "#F8FAFC",
  textLow: "#94A3B8",
  primary: "#38BDF8",
  primarySoft: "#0C354E",
  success: "#4ADE80",
  successSoft: "#0D2E20",
  warning: "#FBBF24",
  warningSoft: "#33250B",
  danger: "#F87171",
  dangerSoft: "#361518",
  shadowColor: "#000000",
};

const VARS_CLARAS = vars({
  "--color-background": "241 245 249",
  "--color-surface": "255 255 255",
  "--color-surface-alt": "248 250 252",
  "--color-border": "226 232 240",
  "--color-text-high": "15 23 42",
  "--color-text-low": "71 85 105",
  "--color-primary": "2 132 199",
  "--color-primary-10": "224 242 254",
  "--color-success": "22 163 74",
  "--color-warning": "217 119 6",
  "--color-danger": "220 38 38",
});

const VARS_ESCURAS = vars({
  "--color-background": "9 13 22",
  "--color-surface": "17 24 39",
  "--color-surface-alt": "30 41 59",
  "--color-border": "51 65 85",
  "--color-text-high": "248 250 252",
  "--color-text-low": "148 163 184",
  "--color-primary": "56 189 248",
  "--color-primary-10": "12 53 78",
  "--color-success": "74 222 128",
  "--color-warning": "251 191 36",
  "--color-danger": "248 113 113",
});

interface ThemeContextData {
  modoTema: ModoTema;
  setModoTema: (novoModo: ModoTema) => void;
  isDark: boolean;
  colors: PaletaCores;
}

const ThemeContext = createContext<ThemeContextData>({
  modoTema: "sistema",
  setModoTema: () => {},
  isDark: false,
  colors: PALETA_CLARA,
});

function garantirTabelaPreferencias() {
  try {
    expoDb.execSync(
      `CREATE TABLE IF NOT EXISTS configuracoes_app (
        chave TEXT PRIMARY KEY,
        valor TEXT NOT NULL
      );`
    );
  } catch (err) {
    console.warn("Aviso ao inicializar tabela de preferências:", err);
  }
}

function lerTemaSalvo(): ModoTema {
  try {
    garantirTabelaPreferencias();
    const row = expoDb.getFirstSync<{ valor: string }>(
      `SELECT valor FROM configuracoes_app WHERE chave = 'tema_app'`
    );
    if (
      row?.valor === "claro" ||
      row?.valor === "escuro" ||
      row?.valor === "sistema"
    ) {
      return row.valor;
    }
  } catch {
    // Fallback para sistema
  }
  return "sistema";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { colorScheme, setColorScheme } = useNativeWindColorScheme();
  const [modoTema, setModoTemaState] = useState<ModoTema>(() => lerTemaSalvo());
  const [sistemaDark, setSistemaDark] = useState<boolean>(
    () => Appearance.getColorScheme() === "dark"
  );

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme: scheme }) => {
      setSistemaDark(scheme === "dark");
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const alvo =
      modoTema === "sistema"
        ? "system"
        : modoTema === "escuro"
        ? "dark"
        : "light";
    setColorScheme(alvo);
    if (modoTema === "sistema") {
      setSistemaDark(Appearance.getColorScheme() === "dark");
    }
  }, [modoTema, setColorScheme]);

  const isDark = useMemo(() => {
    if (modoTema === "escuro") return true;
    if (modoTema === "claro") return false;
    return colorScheme ? colorScheme === "dark" : sistemaDark;
  }, [modoTema, colorScheme, sistemaDark]);

  const colors = isDark ? PALETA_ESCURA : PALETA_CLARA;

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  const setModoTema = useCallback((novoModo: ModoTema) => {
    setModoTemaState(novoModo);
    try {
      garantirTabelaPreferencias();
      expoDb.runSync(
        `INSERT OR REPLACE INTO configuracoes_app (chave, valor) VALUES ('tema_app', ?)`,
        [novoModo]
      );
    } catch (err) {
      console.warn("Não foi possível salvar o tema:", err);
    }
  }, []);

  const themeVars = isDark ? VARS_ESCURAS : VARS_CLARAS;

  return (
    <ThemeContext.Provider value={{ modoTema, setModoTema, isDark, colors }}>
      <View
        className={isDark ? "dark" : ""}
        style={[{ flex: 1, backgroundColor: colors.background }, themeVars]}
      >
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
