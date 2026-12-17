import { Gauge } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

interface AnimatedSplashProps {
  visivel: boolean;
  onFinish: () => void;
}

const LARGURA_BARRA = 160;

export function AnimatedSplash({ visivel, onFinish }: AnimatedSplashProps) {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.72)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(0.75)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(16)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const progressTranslateX = useRef(new Animated.Value(-LARGURA_BARRA)).current;

  useEffect(() => {
    if (!visivel) return;

    const anim = Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          damping: 14,
          stiffness: 180,
          mass: 0.8,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(ringScale, {
          toValue: 1.28,
          duration: 620,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(ringOpacity, {
            toValue: 0.36,
            duration: 320,
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.14,
            duration: 300,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.delay(130),
          Animated.parallel([
            Animated.timing(textOpacity, {
              toValue: 1,
              duration: 300,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(textTranslateY, {
              toValue: 0,
              duration: 360,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
        ]),
        Animated.timing(progressTranslateX, {
          toValue: 0,
          duration: 840,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(120),
      Animated.parallel([
        Animated.timing(containerOpacity, {
          toValue: 0,
          duration: 280,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(containerScale, {
          toValue: 1.07,
          duration: 280,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    anim.start(({ finished }) => {
      if (finished) onFinish();
    });

    return () => anim.stop();
  }, [
    containerOpacity,
    containerScale,
    logoOpacity,
    logoScale,
    onFinish,
    progressTranslateX,
    ringOpacity,
    ringScale,
    textOpacity,
    textTranslateY,
    visivel,
  ]);

  if (!visivel) return null;

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        styles.overlay,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.glow,
          {
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.badge,
          {
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          },
        ]}
      >
        <Gauge size={50} color="#38BDF8" strokeWidth={2.2} />
      </Animated.View>

      <Animated.View
        style={{
          alignItems: "center",
          opacity: textOpacity,
          transform: [{ translateY: textTranslateY }],
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "baseline" }}>
          <Text style={styles.brandWise}>Wise</Text>
          <Text style={styles.brandKm}>KM</Text>
        </View>
        <Text style={styles.tagline}>INTELIGÊNCIA FINANCEIRA VEICULAR</Text>

        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              { transform: [{ translateX: progressTranslateX }] },
            ]}
          />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "#090D16",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 99999,
  },
  glow: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "#0EA5E9",
  },
  badge: {
    width: 94,
    height: 94,
    borderRadius: 28,
    backgroundColor: "#111827",
    borderWidth: 1.5,
    borderColor: "rgba(56, 189, 248, 0.5)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
    shadowColor: "#0EA5E9",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 14,
  },
  brandWise: {
    fontSize: 36,
    fontWeight: "800",
    color: "#F8FAFC",
    letterSpacing: -0.9,
  },
  brandKm: {
    fontSize: 36,
    fontWeight: "800",
    color: "#38BDF8",
    letterSpacing: -0.9,
  },
  tagline: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 2.2,
  },
  progressTrack: {
    marginTop: 30,
    width: LARGURA_BARRA,
    height: 3.5,
    borderRadius: 999,
    backgroundColor: "#1E293B",
    overflow: "hidden",
  },
  progressFill: {
    width: LARGURA_BARRA,
    height: "100%",
    backgroundColor: "#38BDF8",
    borderRadius: 999,
  },
});
