import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Trash2,
} from "lucide-react-native";
import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "../contexts/ThemeContext";

export type VarianteConfirmacao = "danger" | "warning" | "info" | "primary";

export interface OpcoesConfirmacao {
  titulo: string;
  mensagem: string;
  detalhes?: string[];
  textoConfirmar?: string;
  textoCancelar?: string;
  variante?: VarianteConfirmacao;
  onConfirm: () => void | Promise<void>;
}

interface ConfirmContextData {
  confirmar: (opcoes: OpcoesConfirmacao) => void;
}

const ConfirmContext = createContext<ConfirmContextData>({
  confirmar: () => {},
});

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const [opcoes, setOpcoes] = useState<OpcoesConfirmacao | null>(null);
  const [executando, setExecutando] = useState(false);
  const [pressionado, setPressionado] = useState<"cancel" | "confirm" | null>(
    null
  );

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.92)).current;
  const cardTranslateY = useRef(new Animated.Value(18)).current;

  const animarEntrada = useCallback(() => {
    backdropOpacity.setValue(0);
    cardScale.setValue(0.92);
    cardTranslateY.setValue(18);
    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(cardScale, {
        toValue: 1,
        damping: 20,
        stiffness: 260,
        mass: 0.8,
        useNativeDriver: true,
      }),
      Animated.timing(cardTranslateY, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, cardScale, cardTranslateY]);

  const fecharComAnimacao = useCallback(
    (aoFechar?: () => void) => {
      setPressionado(null);
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardScale, {
          toValue: 0.94,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        setOpcoes(null);
        setExecutando(false);
        aoFechar?.();
      });
    },
    [backdropOpacity, cardScale]
  );

  const confirmar = useCallback(
    (novasOpcoes: OpcoesConfirmacao) => {
      setPressionado(null);
      setOpcoes(novasOpcoes);
      requestAnimationFrame(() => {
        animarEntrada();
      });
    },
    [animarEntrada]
  );

  async function handleConfirmar() {
    if (!opcoes || executando) return;
    setExecutando(true);
    setPressionado(null);
    try {
      await opcoes.onConfirm();
      fecharComAnimacao();
    } catch {
      setExecutando(false);
    }
  }

  function handleCancelar() {
    if (executando) return;
    fecharComAnimacao();
  }

  function obterVisual(variante: VarianteConfirmacao) {
    switch (variante) {
      case "danger":
        return {
          cor: colors.danger,
          fundo: colors.dangerSoft,
          icone: <Trash2 size={24} color={colors.danger} />,
          corTextoBotao: "#FFFFFF",
        };
      case "warning":
        return {
          cor: colors.warning,
          fundo: colors.warningSoft,
          icone: <AlertTriangle size={24} color={colors.warning} />,
          corTextoBotao: "#0F172A",
        };
      case "info":
        return {
          cor: colors.primary,
          fundo: colors.primarySoft,
          icone: <Info size={24} color={colors.primary} />,
          corTextoBotao: isDark ? "#090D16" : "#FFFFFF",
        };
      default:
        return {
          cor: colors.primary,
          fundo: colors.primarySoft,
          icone: <CheckCircle2 size={24} color={colors.primary} />,
          corTextoBotao: isDark ? "#090D16" : "#FFFFFF",
        };
    }
  }

  const visual = opcoes ? obterVisual(opcoes.variante ?? "primary") : null;

  return (
    <ConfirmContext.Provider value={{ confirmar }}>
      {children}

      <Modal
        visible={opcoes !== null}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={handleCancelar}
      >
        <View style={styles.root}>
          <Animated.View
            style={[styles.backdrop, { opacity: backdropOpacity }]}
          >
            <Pressable style={styles.backdropPress} onPress={handleCancelar} />
          </Animated.View>

          {opcoes && visual && (
            <Animated.View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  shadowColor: colors.shadowColor,
                  opacity: backdropOpacity,
                  transform: [
                    { translateY: cardTranslateY },
                    { scale: cardScale },
                  ],
                },
              ]}
            >
              <View
                style={[styles.iconBadge, { backgroundColor: visual.fundo }]}
              >
                {visual.icone}
              </View>

              <Text style={[styles.titulo, { color: colors.textHigh }]}>
                {opcoes.titulo}
              </Text>

              <Text style={[styles.mensagem, { color: colors.textLow }]}>
                {opcoes.mensagem}
              </Text>

              {opcoes.detalhes && opcoes.detalhes.length > 0 && (
                <View
                  style={[
                    styles.detalhesBox,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  {opcoes.detalhes.map((linha, idx) => (
                    <Text
                      key={`${linha}-${idx}`}
                      style={[
                        styles.detalheTexto,
                        { color: colors.textHigh },
                        idx > 0 ? { marginTop: 4 } : null,
                      ]}
                    >
                      • {linha}
                    </Text>
                  ))}
                </View>
              )}

              <View style={styles.acoesRow}>
                <Pressable
                  onPress={handleCancelar}
                  onPressIn={() => setPressionado("cancel")}
                  onPressOut={() => setPressionado(null)}
                  disabled={executando}
                  style={styles.btnWrapper}
                >
                  <View
                    style={[
                      styles.btn,
                      styles.btnCancelar,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        opacity:
                          pressionado === "cancel" || executando ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.btnTexto, { color: colors.textHigh }]}
                    >
                      {opcoes.textoCancelar ?? "Cancelar"}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  onPress={handleConfirmar}
                  onPressIn={() => setPressionado("confirm")}
                  onPressOut={() => setPressionado(null)}
                  disabled={executando}
                  style={styles.btnWrapper}
                >
                  <View
                    style={[
                      styles.btn,
                      {
                        backgroundColor: visual.cor,
                        opacity:
                          pressionado === "confirm" || executando ? 0.85 : 1,
                      },
                    ]}
                  >
                    {executando ? (
                      <ActivityIndicator
                        size="small"
                        color={visual.corTextoBotao}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.btnTexto,
                          { color: visual.corTextoBotao, fontWeight: "700" },
                        ]}
                      >
                        {opcoes.textoConfirmar ?? "Confirmar"}
                      </Text>
                    )}
                  </View>
                </Pressable>
              </View>
            </Animated.View>
          )}
        </View>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  return useContext(ConfirmContext);
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(2, 6, 23, 0.68)",
  },
  backdropPress: {
    flex: 1,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 16,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  titulo: {
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  mensagem: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
  },
  detalhesBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginTop: 16,
  },
  detalheTexto: {
    fontSize: 13.5,
    fontWeight: "500",
  },
  acoesRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 22,
  },
  btnWrapper: {
    flex: 1,
  },
  btn: {
    width: "100%",
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  btnCancelar: {
    borderWidth: 1,
  },
  btnTexto: {
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
});
