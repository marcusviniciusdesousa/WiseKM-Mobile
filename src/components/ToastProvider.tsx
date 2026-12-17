import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from "lucide-react-native";
import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../contexts/ThemeContext";

export type TipoToast = "sucesso" | "erro" | "aviso" | "info";

export interface OpcoesToast {
  tipo?: TipoToast;
  titulo: string;
  mensagem?: string;
  duracao?: number;
}

interface ToastContextData {
  showToast: (opcoes: OpcoesToast) => void;
  toast: {
    sucesso: (titulo: string, mensagem?: string) => void;
    erro: (titulo: string, mensagem?: string) => void;
    aviso: (titulo: string, mensagem?: string) => void;
    info: (titulo: string, mensagem?: string) => void;
  };
}

const ToastContext = createContext<ToastContextData>({
  showToast: () => {},
  toast: {
    sucesso: () => {},
    erro: () => {},
    aviso: () => {},
    info: () => {},
  },
});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();

  const [ativo, setAtivo] = useState<Required<OpcoesToast> | null>(null);
  const translateY = useRef(new Animated.Value(-100)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.95)).current;
  const progresso = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ocultarToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -90,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 0.94,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setAtivo(null);
    });
  }, [opacity, scale, translateY]);

  const showToast = useCallback(
    (opcoes: OpcoesToast) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      const completo: Required<OpcoesToast> = {
        tipo: opcoes.tipo ?? "info",
        titulo: opcoes.titulo,
        mensagem: opcoes.mensagem ?? "",
        duracao: opcoes.duracao ?? 3200,
      };

      setAtivo(completo);
      translateY.setValue(-90);
      opacity.setValue(0);
      scale.setValue(0.95);
      progresso.setValue(1);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          damping: 18,
          stiffness: 240,
          mass: 0.8,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          damping: 18,
          stiffness: 260,
          useNativeDriver: true,
        }),
        Animated.timing(progresso, {
          toValue: 0,
          duration: completo.duracao,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]).start();

      timerRef.current = setTimeout(() => {
        ocultarToast();
      }, completo.duracao);
    },
    [ocultarToast, opacity, progresso, scale, translateY]
  );

  const toastHelpers = useRef({
    sucesso: (titulo: string, mensagem?: string) =>
      showToast({ tipo: "sucesso", titulo, mensagem }),
    erro: (titulo: string, mensagem?: string) =>
      showToast({ tipo: "erro", titulo, mensagem, duracao: 4000 }),
    aviso: (titulo: string, mensagem?: string) =>
      showToast({ tipo: "aviso", titulo, mensagem, duracao: 3600 }),
    info: (titulo: string, mensagem?: string) =>
      showToast({ tipo: "info", titulo, mensagem }),
  }).current;

  function obterVisualTipo(tipo: TipoToast) {
    switch (tipo) {
      case "sucesso":
        return {
          corDestaque: colors.success,
          fundoIcone: colors.successSoft,
          icone: <CheckCircle2 size={20} color={colors.success} />,
        };
      case "erro":
        return {
          corDestaque: colors.danger,
          fundoIcone: colors.dangerSoft,
          icone: <XCircle size={20} color={colors.danger} />,
        };
      case "aviso":
        return {
          corDestaque: colors.warning,
          fundoIcone: colors.warningSoft,
          icone: <AlertTriangle size={20} color={colors.warning} />,
        };
      default:
        return {
          corDestaque: colors.primary,
          fundoIcone: colors.primarySoft,
          icone: <Info size={20} color={colors.primary} />,
        };
    }
  }

  const visual = ativo ? obterVisualTipo(ativo.tipo) : null;

  return (
    <ToastContext.Provider value={{ showToast, toast: toastHelpers }}>
      {children}

      {ativo && visual && (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            top: insets.top + 10,
            left: 16,
            right: 16,
            zIndex: 9999,
          }}
        >
          <Animated.View
            style={[
              styles.container,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.shadowColor,
                shadowOpacity: isDark ? 0.5 : 0.16,
                opacity,
                transform: [{ translateY }, { scale }],
              },
            ]}
          >
            <Pressable onPress={ocultarToast} style={styles.contentRow}>
              <View style={styles.leftRow}>
                <View
                  style={[
                    styles.iconWrap,
                    { backgroundColor: visual.fundoIcone },
                  ]}
                >
                  {visual.icone}
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[styles.titulo, { color: colors.textHigh }]}
                    numberOfLines={1}
                  >
                    {ativo.titulo}
                  </Text>
                  {ativo.mensagem ? (
                    <Text
                      style={[styles.mensagem, { color: colors.textLow }]}
                      numberOfLines={2}
                    >
                      {ativo.mensagem}
                    </Text>
                  ) : null}
                </View>
              </View>

              <X size={18} color={colors.textLow} />
            </Pressable>

            <View
              style={[
                styles.track,
                { backgroundColor: colors.surfaceAlt },
              ]}
            >
              <Animated.View
                style={[
                  styles.bar,
                  {
                    backgroundColor: visual.corDestaque,
                    transform: [{ scaleX: progresso }],
                  },
                ]}
              />
            </View>
          </Animated.View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 18,
    elevation: 10,
  },
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  leftRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    paddingRight: 10,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  titulo: {
    fontSize: 15,
    fontWeight: "700",
  },
  mensagem: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },
  track: {
    height: 3,
    width: "100%",
    overflow: "hidden",
  },
  bar: {
    height: "100%",
    width: "100%",
  },
});
