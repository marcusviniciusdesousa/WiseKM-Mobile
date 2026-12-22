import * as Crypto from "expo-crypto";
import { useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Car,
  Check,
  ChevronDown,
  Search,
  Truck,
  WifiOff,
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScalePressable } from "../../components/Motion";
import { useToast } from "../../components/ToastProvider";
import { useTheme } from "../../contexts/ThemeContext";
import { useVeiculo } from "../../contexts/VeiculoContext";
import {
  inferirMotorizacaoPeloTexto,
  OPCOES_CAMBIO,
  OPCOES_MOTORIZACAO,
  PerfilCustoTipo,
  PERFIS_POR_TIPO,
  TipoCambio,
  TipoMotorizacao,
} from "../../core/perfisVeiculos";
import { db } from "../../db/client";
import { veiculos } from "../../db/schema";
import {
  FipeAno,
  FipeMarca,
  FipeModelo,
  getAnos,
  getMarcas,
  getModelos,
  getValorFipe,
  parseFipeValor,
  TipoVeiculoApp,
} from "../../services/fipe";
import {
  normalizarMesReferencia,
  registrarSnapshotFipe,
  sincronizarHistoricoCompletoFipe,
} from "../../services/fipeHistorico";
import { formatarMoeda } from "../../utils/formatadores";

const TOTAL_PASSOS = 4;
const TITULOS_PASSOS = [
  "Tipo e Identificação",
  "Câmbio e Motorização",
  "Uso e Quilometragem",
  "Perfil de Manutenção",
];

export default function NovoVeiculoWizardScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { toast } = useToast();
  const { recarregarVeiculos, selecionarVeiculo } = useVeiculo();

  const [passo, setPasso] = useState(1);
  const [erroInline, setErroInline] = useState("");
  const slideX = useRef(new Animated.Value(0)).current;
  const fadeOp = useRef(new Animated.Value(1)).current;

  // Passo 1 — Tipo & FIPE / Manual
  const [tipo, setTipo] = useState<TipoVeiculoApp>("CARRO");
  const [modoManual, setModoManual] = useState(false);
  const [erroFipe, setErroFipe] = useState(false);

  const [marcas, setMarcas] = useState<FipeMarca[]>([]);
  const [marcaSel, setMarcaSel] = useState<FipeMarca | null>(null);
  const [loadingMarcas, setLoadingMarcas] = useState(false);

  const [modelos, setModelos] = useState<FipeModelo[]>([]);
  const [modeloSel, setModeloSel] = useState<FipeModelo | null>(null);
  const [loadingModelos, setLoadingModelos] = useState(false);

  const [anos, setAnos] = useState<FipeAno[]>([]);
  const [anoSel, setAnoSel] = useState<FipeAno | null>(null);
  const [loadingAnos, setLoadingAnos] = useState(false);

  const [codigoFipe, setCodigoFipe] = useState("");
  const [valorFipeFloat, setValorFipeFloat] = useState(0);
  const [mesRefBruto, setMesRefBruto] = useState("");
  const [loadingValor, setLoadingValor] = useState(false);

  const [marcaManual, setMarcaManual] = useState("");
  const [modeloManual, setModeloManual] = useState("");
  const [anoManual, setAnoManual] = useState("");
  const [valorManualStr, setValorManualStr] = useState("");

  // Passo 2 — Especificação Técnica
  const [tipoCambio, setTipoCambio] = useState<TipoCambio>("MANUAL");
  const [tipoMotorizacao, setTipoMotorizacao] =
    useState<TipoMotorizacao>("FLEX");

  // Passo 3 — Quilometragem & Apelido
  const [hodometroStr, setHodometroStr] = useState("");
  const [kmMediaStr, setKmMediaStr] = useState("");
  const [apelido, setApelido] = useState("");

  // Passo 4 — Perfil
  const [perfilCusto, setPerfilCusto] = useState<PerfilCustoTipo>("POPULAR");
  const [salvando, setSalvando] = useState(false);

  // Modal de busca FIPE
  const [modalTipo, setModalTipo] = useState<"MARCA" | "MODELO" | "ANO" | null>(
    null
  );
  const [busca, setBusca] = useState("");

  const linhasMotorizacao = useMemo(() => {
    const linhas: (typeof OPCOES_MOTORIZACAO)[number][][] = [];
    for (let i = 0; i < OPCOES_MOTORIZACAO.length; i += 2) {
      linhas.push(OPCOES_MOTORIZACAO.slice(i, i + 2));
    }
    return linhas;
  }, []);

  function animarTrocaPasso(proximo: number) {
    const direcao = proximo > passo ? 1 : -1;
    setErroInline("");
    setPasso(proximo);
    slideX.setValue(direcao * 36);
    fadeOp.setValue(0.2);

    Animated.parallel([
      Animated.timing(slideX, {
        toValue: 0,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(fadeOp, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  }

  useEffect(() => {
    if (modoManual) return;
    let ativo = true;
    setMarcaSel(null);
    setModeloSel(null);
    setAnoSel(null);
    setModelos([]);
    setAnos([]);
    setValorFipeFloat(0);
    setCodigoFipe("");
    setMesRefBruto("");
    setErroFipe(false);
    setLoadingMarcas(true);

    getMarcas(tipo)
      .then((lista) => {
        if (ativo) setMarcas(lista);
      })
      .catch(() => {
        if (ativo) {
          setErroFipe(true);
          setMarcas([]);
        }
      })
      .finally(() => {
        if (ativo) setLoadingMarcas(false);
      });

    return () => {
      ativo = false;
    };
  }, [tipo, modoManual]);

  useEffect(() => {
    if (tipo === "MOTO") {
      setTipoCambio("MANUAL");
      setTipoMotorizacao("FLEX");
    } else if (tipo === "CAMINHAO") {
      setTipoMotorizacao("DIESEL");
    }

    const perfis = PERFIS_POR_TIPO[tipo];
    if (perfis.length > 0) {
      setPerfilCusto((prev) =>
        perfis.some((p) => p.id === prev) ? prev : perfis[0].id
      );
    }
  }, [tipo]);

  async function aoEscolherMarca(item: FipeMarca) {
    setMarcaSel(item);
    setModeloSel(null);
    setAnoSel(null);
    setAnos([]);
    setValorFipeFloat(0);
    setModalTipo(null);
    setBusca("");
    setLoadingModelos(true);

    try {
      const lista = await getModelos(tipo, item.codigo);
      setModelos(lista);
    } catch {
      setErroFipe(true);
    } finally {
      setLoadingModelos(false);
    }
  }

  async function aoEscolherModelo(item: FipeModelo) {
    if (!marcaSel) return;
    setModeloSel(item);
    setAnoSel(null);
    setValorFipeFloat(0);
    setModalTipo(null);
    setBusca("");
    setLoadingAnos(true);

    try {
      const lista = await getAnos(tipo, marcaSel.codigo, item.codigo);
      setAnos(lista);
    } catch {
      setErroFipe(true);
    } finally {
      setLoadingAnos(false);
    }
  }

  async function aoEscolherAno(item: FipeAno) {
    if (!marcaSel || !modeloSel) return;
    setAnoSel(item);
    setModalTipo(null);
    setBusca("");
    setLoadingValor(true);

    try {
      const res = await getValorFipe(
        tipo,
        marcaSel.codigo,
        modeloSel.codigo,
        item.codigo
      );
      setCodigoFipe(res.CodigoFipe || "FIPE");
      setValorFipeFloat(parseFipeValor(res.Valor));
      setMesRefBruto(res.MesReferencia || "");

      const motorDetectado = inferirMotorizacaoPeloTexto(
        `${res.Combustivel ?? ""} ${item.nome}`
      );
      setTipoMotorizacao(motorDetectado);
    } catch {
      setErroFipe(true);
    } finally {
      setLoadingValor(false);
    }
  }

  const opcoesFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (modalTipo === "MARCA") {
      return marcas
        .filter((m) => m.nome.toLowerCase().includes(termo))
        .map((m) => ({ key: m.codigo, label: m.nome, raw: m }));
    }
    if (modalTipo === "MODELO") {
      return modelos
        .filter((m) => m.nome.toLowerCase().includes(termo))
        .map((m) => ({ key: String(m.codigo), label: m.nome, raw: m }));
    }
    if (modalTipo === "ANO") {
      return anos
        .filter((a) => a.nome.toLowerCase().includes(termo))
        .map((a) => ({ key: a.codigo, label: a.nome, raw: a }));
    }
    return [];
  }, [modalTipo, busca, marcas, modelos, anos]);

  function validarEAvancar() {
    if (passo === 1) {
      if (modoManual) {
        const valorNum = parseFloat(valorManualStr.replace(",", "."));
        if (!marcaManual.trim() || !modeloManual.trim() || !anoManual.trim()) {
          setErroInline("Preencha marca, modelo e ano do veículo.");
          return;
        }
        if (isNaN(valorNum) || valorNum <= 0) {
          setErroInline("Informe um valor venal maior que zero.");
          return;
        }
      } else {
        if (!marcaSel || !modeloSel || !anoSel || valorFipeFloat <= 0) {
          setErroInline(
            "Selecione marca, modelo e ano pela FIPE ou alterne para manual."
          );
          return;
        }
      }
      animarTrocaPasso(2);
      return;
    }

    if (passo === 2) {
      animarTrocaPasso(3);
      return;
    }

    if (passo === 3) {
      const hodo = parseInt(hodometroStr.replace(/\D/g, ""), 10);
      if (isNaN(hodo) || hodo < 0) {
        setErroInline("Informe o hodômetro atual (zero ou maior).");
        return;
      }
      animarTrocaPasso(4);
    }
  }

  async function salvarVeiculo() {
    if (salvando) return;
    setSalvando(true);
    setErroInline("");

    try {
      const marcaFinal = modoManual ? marcaManual.trim() : marcaSel!.nome;
      const modeloFinal = modoManual ? modeloManual.trim() : modeloSel!.nome;
      const anoFinal = modoManual ? anoManual.trim() : anoSel!.nome;
      const valorFinal = modoManual
        ? parseFloat(valorManualStr.replace(",", "."))
        : valorFipeFloat;
      const hodometroNum = parseInt(hodometroStr.replace(/\D/g, ""), 10) || 0;
      const kmMediaNum = kmMediaStr.trim()
        ? parseInt(kmMediaStr.replace(/\D/g, ""), 10)
        : null;

      const novoId = Crypto.randomUUID();
      const agora = Date.now();
      const { mesFormatado } = normalizarMesReferencia(mesRefBruto);
      const codFipeFinal = modoManual ? "MANUAL" : codigoFipe || "FIPE";

      await db.insert(veiculos).values({
        id: novoId,
        apelido: apelido.trim() || null,
        tipo,
        perfilCusto,
        tipoCambio,
        tipoMotorizacao,
        codigoFipe: codFipeFinal,
        fipeMarcaCodigo: modoManual ? null : marcaSel?.codigo ?? null,
        fipeModeloCodigo: modoManual ? null : String(modeloSel?.codigo ?? ""),
        fipeAnoCodigo: modoManual ? null : anoSel?.codigo ?? null,
        fipeMesReferencia: mesFormatado,
        fipeAtualizadoEm: agora,
        marca: marcaFinal,
        modelo: modeloFinal,
        ano: anoFinal,
        valorFipeAtual: valorFinal,
        hodometroAtual: hodometroNum,
        kmMediaMensal:
          kmMediaNum && !isNaN(kmMediaNum) && kmMediaNum > 0
            ? kmMediaNum
            : null,
        saldoCofrinho: 0,
        criadoEm: agora,
        atualizadoEm: agora,
      });

      registrarSnapshotFipe({
        veiculoId: novoId,
        codigoFipe: codFipeFinal,
        valor: valorFinal,
        mesReferenciaBruto: mesRefBruto,
        origem: modoManual ? "MANUAL" : "API",
      });

      if (!modoManual) {
        sincronizarHistoricoCompletoFipe({
          id: novoId,
          codigoFipe: codFipeFinal,
          tipo,
          fipeMarcaCodigo: marcaSel?.codigo ?? null,
          fipeModeloCodigo: String(modeloSel?.codigo ?? ""),
          fipeAnoCodigo: anoSel?.codigo ?? null,
          ano: anoFinal,
        }).catch((err) => {
          console.warn("Sincronização inicial de histórico FIPE falhou:", err);
        });
      }


      await recarregarVeiculos();
      selecionarVeiculo(novoId);
      toast.sucesso("Veículo cadastrado!", `${marcaFinal} ${modeloFinal}`);
      router.replace("/(tabs)");
    } catch (err) {
      console.error("Erro ao cadastrar veículo:", err);
      setErroInline("Não foi possível salvar o veículo no banco local.");
    } finally {
      setSalvando(false);
    }
  }

  const textoBotaoPrimario = isDark ? "#090D16" : "#FFFFFF";
  const perfisAtuais = PERFIS_POR_TIPO[tipo];

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      {/* Topo */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <ScalePressable
          onPress={() =>
            passo > 1 ? animarTrocaPasso(passo - 1) : router.back()
          }
          style={[
            styles.iconBtn,
            { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
          ]}
        >
          <ArrowLeft size={20} color={colors.textHigh} />
        </ScalePressable>

        <View style={{ alignItems: "center", flex: 1, paddingHorizontal: 8 }}>
          <Text style={[styles.headerTitle, { color: colors.textHigh }]}>
            Novo Veículo
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.headerSub, { color: colors.textLow }]}
          >
            Passo {passo} de {TOTAL_PASSOS} — {TITULOS_PASSOS[passo - 1]}
          </Text>
        </View>

        <View style={{ width: 42 }} />
      </View>

      {/* Barra de progresso */}
      <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${(passo / TOTAL_PASSOS) * 100}%`,
              backgroundColor: colors.primary,
            },
          ]}
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={{
            opacity: fadeOp,
            transform: [{ translateX: slideX }],
          }}
        >
          {passo === 1 && (
            <View style={{ gap: 18 }}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.textHigh }]}>
                  Que tipo de veículo você vai cadastrar?
                </Text>
                <View style={styles.tipoRow}>
                  {[
                    { id: "CARRO" as TipoVeiculoApp, label: "Carro", Icon: Car },
                    { id: "MOTO" as TipoVeiculoApp, label: "Moto", Icon: Bike },
                    {
                      id: "CAMINHAO" as TipoVeiculoApp,
                      label: "Caminhão",
                      Icon: Truck,
                    },
                  ].map(({ id, label, Icon }) => {
                    const ativo = tipo === id;
                    return (
                      <View key={id} style={{ flex: 1, minWidth: 0 }}>
                        <ScalePressable
                          onPress={() => setTipo(id)}
                          style={[
                            styles.tipoCard,
                            {
                              backgroundColor: ativo
                                ? colors.primarySoft
                                : colors.surface,
                              borderColor: ativo
                                ? colors.primary
                                : colors.border,
                              borderWidth: ativo ? 2 : 1,
                            },
                          ]}
                        >
                          <Icon
                            size={28}
                            color={ativo ? colors.primary : colors.textLow}
                          />
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            style={[
                              styles.tipoLabel,
                              {
                                color: ativo ? colors.primary : colors.textHigh,
                              },
                            ]}
                          >
                            {label}
                          </Text>
                        </ScalePressable>
                      </View>
                    );
                  })}
                </View>
              </View>

              <View>
                <View style={styles.rowBetween}>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textHigh }]}
                  >
                    {modoManual ? "Preenchimento Manual" : "Consulta Tabela FIPE"}
                  </Text>
                  <ScalePressable
                    onPress={() => {
                      setErroInline("");
                      setModoManual((prev) => !prev);
                    }}
                    style={[
                      styles.togglePill,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Text
                      style={[styles.toggleText, { color: colors.primary }]}
                    >
                      {modoManual ? "Usar FIPE" : "Digitar manual"}
                    </Text>
                  </ScalePressable>
                </View>

                {erroFipe && !modoManual && (
                  <View
                    style={[
                      styles.warningBanner,
                      {
                        backgroundColor: colors.warningSoft,
                        borderColor: colors.warning,
                      },
                    ]}
                  >
                    <WifiOff size={18} color={colors.warning} />
                    <Text
                      style={[styles.warningText, { color: colors.textHigh }]}
                    >
                      FIPE indisponível no momento. Use o botão “Digitar manual”
                      acima.
                    </Text>
                  </View>
                )}

                {!modoManual ? (
                  <View
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View>
                      <Text style={[styles.label, { color: colors.textLow }]}>
                        Marca
                      </Text>
                      <Pressable
                        onPress={() => {
                          if (!loadingMarcas && marcas.length > 0) {
                            setBusca("");
                            setModalTipo("MARCA");
                          }
                        }}
                        style={[
                          styles.selectBox,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.selectText,
                            {
                              flex: 1,
                              marginRight: 8,
                              color: marcaSel
                                ? colors.textHigh
                                : colors.textLow,
                            },
                          ]}
                        >
                          {loadingMarcas
                            ? "Carregando marcas..."
                            : marcaSel?.nome ?? "Toque para escolher a marca"}
                        </Text>
                        {loadingMarcas ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.primary}
                          />
                        ) : (
                          <ChevronDown size={18} color={colors.textLow} />
                        )}
                      </Pressable>
                    </View>

                    <View>
                      <Text style={[styles.label, { color: colors.textLow }]}>
                        Modelo
                      </Text>
                      <Pressable
                        disabled={!marcaSel}
                        onPress={() => {
                          if (!loadingModelos && modelos.length > 0) {
                            setBusca("");
                            setModalTipo("MODELO");
                          }
                        }}
                        style={[
                          styles.selectBox,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                            opacity: marcaSel ? 1 : 0.55,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.selectText,
                            {
                              flex: 1,
                              marginRight: 8,
                              color: modeloSel
                                ? colors.textHigh
                                : colors.textLow,
                            },
                          ]}
                        >
                          {loadingModelos
                            ? "Carregando modelos..."
                            : modeloSel?.nome ?? "Toque para escolher o modelo"}
                        </Text>
                        {loadingModelos ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.primary}
                          />
                        ) : (
                          <ChevronDown size={18} color={colors.textLow} />
                        )}
                      </Pressable>
                    </View>

                    <View>
                      <Text style={[styles.label, { color: colors.textLow }]}>
                        Ano / Versão
                      </Text>
                      <Pressable
                        disabled={!modeloSel}
                        onPress={() => {
                          if (!loadingAnos && anos.length > 0) {
                            setBusca("");
                            setModalTipo("ANO");
                          }
                        }}
                        style={[
                          styles.selectBox,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                            opacity: modeloSel ? 1 : 0.55,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.selectText,
                            {
                              flex: 1,
                              marginRight: 8,
                              color: anoSel ? colors.textHigh : colors.textLow,
                            },
                          ]}
                        >
                          {loadingAnos
                            ? "Carregando anos..."
                            : anoSel?.nome ?? "Toque para escolher o ano"}
                        </Text>
                        {loadingAnos ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.primary}
                          />
                        ) : (
                          <ChevronDown size={18} color={colors.textLow} />
                        )}
                      </Pressable>
                    </View>

                    {loadingValor && (
                      <View
                        style={{ alignItems: "center", paddingVertical: 10 }}
                      >
                        <ActivityIndicator
                          size="small"
                          color={colors.primary}
                        />
                        <Text
                          style={[
                            styles.hint,
                            { color: colors.textLow, marginTop: 6 },
                          ]}
                        >
                          Buscando valor venal atualizado...
                        </Text>
                      </View>
                    )}

                    {valorFipeFloat > 0 && !loadingValor && (
                      <View
                        style={[
                          styles.fipeResult,
                          {
                            backgroundColor: colors.primarySoft,
                            borderColor: colors.primary,
                          },
                        ]}
                      >
                        <View style={styles.rowBetween}>
                          <Text
                            style={{
                              fontSize: 12.5,
                              fontWeight: "700",
                              color: colors.primary,
                            }}
                          >
                            FIPE: {codigoFipe}
                          </Text>
                          {mesRefBruto ? (
                            <Text
                              style={{ fontSize: 12, color: colors.textLow }}
                            >
                              Ref.:{" "}
                              {
                                normalizarMesReferencia(mesRefBruto)
                                  .mesFormatado
                              }
                            </Text>
                          ) : null}
                        </View>
                        <Text
                          style={[styles.fipeValor, { color: colors.textHigh }]}
                        >
                          {formatarMoeda(valorFipeFloat)}
                        </Text>
                      </View>
                    )}
                  </View>
                ) : (
                  <View
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View>
                      <Text style={[styles.label, { color: colors.textLow }]}>
                        Marca *
                      </Text>
                      <TextInput
                        value={marcaManual}
                        onChangeText={setMarcaManual}
                        placeholder="Ex.: Volkswagen, Honda..."
                        placeholderTextColor={colors.textLow}
                        style={[
                          styles.input,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                            color: colors.textHigh,
                          },
                        ]}
                      />
                    </View>
                    <View>
                      <Text style={[styles.label, { color: colors.textLow }]}>
                        Modelo *
                      </Text>
                      <TextInput
                        value={modeloManual}
                        onChangeText={setModeloManual}
                        placeholder="Ex.: Onix 1.0 Turbo, CG 160..."
                        placeholderTextColor={colors.textLow}
                        style={[
                          styles.input,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                            color: colors.textHigh,
                          },
                        ]}
                      />
                    </View>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.label, { color: colors.textLow }]}>
                          Ano *
                        </Text>
                        <TextInput
                          value={anoManual}
                          onChangeText={setAnoManual}
                          placeholder="2022 Flex"
                          placeholderTextColor={colors.textLow}
                          style={[
                            styles.input,
                            {
                              backgroundColor: colors.surfaceAlt,
                              borderColor: colors.border,
                              color: colors.textHigh,
                            },
                          ]}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.label, { color: colors.textLow }]}>
                          Valor (R$) *
                        </Text>
                        <TextInput
                          value={valorManualStr}
                          onChangeText={setValorManualStr}
                          keyboardType="numeric"
                          placeholder="55000"
                          placeholderTextColor={colors.textLow}
                          style={[
                            styles.input,
                            {
                              backgroundColor: colors.surfaceAlt,
                              borderColor: colors.border,
                              color: colors.textHigh,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                )}
              </View>
            </View>
          )}

          {passo === 2 && (
            <View style={{ gap: 22 }}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.textHigh }]}>
                  Tipo de câmbio
                </Text>
                <Text style={[styles.hint, { color: colors.textLow }]}>
                  Evita sugerir fluido de câmbio automático em veículos manuais.
                </Text>
                <View style={{ gap: 10, marginTop: 10 }}>
                  {OPCOES_CAMBIO.map((op) => {
                    const ativo = tipoCambio === op.id;
                    return (
                      <ScalePressable
                        key={op.id}
                        onPress={() => setTipoCambio(op.id)}
                        style={[
                          styles.optionCard,
                          {
                            backgroundColor: ativo
                              ? colors.primarySoft
                              : colors.surface,
                            borderColor: ativo ? colors.primary : colors.border,
                            borderWidth: ativo ? 2 : 1,
                          },
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 12 }}>
                          <Text
                            style={[
                              styles.optionTitle,
                              {
                                color: ativo ? colors.primary : colors.textHigh,
                              },
                            ]}
                          >
                            {op.titulo}
                          </Text>
                          <Text
                            style={[
                              styles.optionDesc,
                              { color: colors.textLow },
                            ]}
                          >
                            {op.descricao}
                          </Text>
                        </View>
                        {ativo && <Check size={20} color={colors.primary} />}
                      </ScalePressable>
                    );
                  })}
                </View>
              </View>

              <View>
                <Text style={[styles.sectionTitle, { color: colors.textHigh }]}>
                  Motorização / Alimentação
                </Text>
                <Text style={[styles.hint, { color: colors.textLow }]}>
                  Ajusta peças, filtros e opções de combustível compatíveis.
                </Text>
                <View style={{ gap: 10, marginTop: 10 }}>
                  {linhasMotorizacao.map((linha, rowIdx) => (
                    <View
                      key={rowIdx}
                      style={{
                        flexDirection: "row",
                        alignItems: "stretch",
                        gap: 10,
                      }}
                    >
                      {linha.map((op) => {
                        const ativo = tipoMotorizacao === op.id;
                        return (
                          <View key={op.id} style={{ flex: 1, minWidth: 0 }}>
                            <ScalePressable
                              onPress={() => setTipoMotorizacao(op.id)}
                              style={[
                                styles.gridCard,
                                {
                                  backgroundColor: ativo
                                    ? colors.primarySoft
                                    : colors.surface,
                                  borderColor: ativo
                                    ? colors.primary
                                    : colors.border,
                                  borderWidth: ativo ? 2 : 1,
                                },
                              ]}
                            >
                              <View style={styles.motorHeaderRow}>
                                <Text
                                  numberOfLines={1}
                                  style={[
                                    styles.optionTitle,
                                    {
                                      flex: 1,
                                      color: ativo
                                        ? colors.primary
                                        : colors.textHigh,
                                    },
                                  ]}
                                >
                                  {op.titulo}
                                </Text>
                                {ativo && (
                                  <Check size={16} color={colors.primary} />
                                )}
                              </View>
                              <Text
                                style={[
                                  styles.optionDesc,
                                  { color: colors.textLow, marginTop: 6 },
                                ]}
                              >
                                {op.descricao}
                              </Text>
                            </ScalePressable>
                          </View>
                        );
                      })}
                      {linha.length === 1 && <View style={{ flex: 1 }} />}
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          {passo === 3 && (
            <View style={{ gap: 16 }}>
              <Text style={[styles.sectionTitle, { color: colors.textHigh }]}>
                Como você usa este veículo?
              </Text>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View>
                  <Text style={[styles.label, { color: colors.textLow }]}>
                    Hodômetro Atual (km) *
                  </Text>
                  <TextInput
                    value={hodometroStr}
                    onChangeText={setHodometroStr}
                    keyboardType="number-pad"
                    placeholder="Ex.: 64500"
                    placeholderTextColor={colors.textLow}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        color: colors.textHigh,
                      },
                    ]}
                  />
                </View>

                <View>
                  <Text style={[styles.label, { color: colors.textLow }]}>
                    Rodagem Média Mensal (km/mês) — Opcional
                  </Text>
                  <TextInput
                    value={kmMediaStr}
                    onChangeText={setKmMediaStr}
                    keyboardType="number-pad"
                    placeholder="Ex.: 1200"
                    placeholderTextColor={colors.textLow}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        color: colors.textHigh,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.hint,
                      { color: colors.textLow, marginTop: 6 },
                    ]}
                  >
                    Ajuda a prever em quantos meses cada peça vai vencer.
                  </Text>
                </View>

                <View>
                  <Text style={[styles.label, { color: colors.textLow }]}>
                    Apelido na Garagem — Opcional
                  </Text>
                  <TextInput
                    value={apelido}
                    onChangeText={setApelido}
                    placeholder='Ex.: "Carro da Família" ou "Moto Trabalho"'
                    placeholderTextColor={colors.textLow}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        color: colors.textHigh,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>
          )}

          {passo === 4 && (
            <View style={{ gap: 12 }}>
              <Text style={[styles.sectionTitle, { color: colors.textHigh }]}>
                Escolha o perfil de manutenção
              </Text>
              <Text style={[styles.hint, { color: colors.textLow }]}>
                Opções calibradas para o tipo selecionado.
              </Text>

              {perfisAtuais.map((p) => {
                const ativo = perfilCusto === p.id;
                return (
                  <ScalePressable
                    key={p.id}
                    onPress={() => setPerfilCusto(p.id)}
                    style={[
                      styles.optionCard,
                      {
                        backgroundColor: ativo
                          ? colors.primarySoft
                          : colors.surface,
                        borderColor: ativo ? colors.primary : colors.border,
                        borderWidth: ativo ? 2 : 1,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, paddingRight: 12 }}>
                      <Text
                        style={[
                          styles.optionTitle,
                          { color: ativo ? colors.primary : colors.textHigh },
                        ]}
                      >
                        {p.titulo}
                      </Text>
                      <Text
                        style={[styles.optionDesc, { color: colors.textLow }]}
                      >
                        {p.descricao}
                      </Text>
                    </View>
                    {ativo && <Check size={22} color={colors.primary} />}
                  </ScalePressable>
                );
              })}
            </View>
          )}

          {erroInline ? (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: colors.dangerSoft,
                  borderColor: colors.danger,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: "600",
                  color: colors.danger,
                }}
              >
                {erroInline}
              </Text>
            </View>
          ) : null}
        </Animated.View>
      </ScrollView>

      {/* Rodapé com botões grandes e distribuídos igualmente */}
      <View
        style={[
          styles.footer,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}
      >
        {passo > 1 && (
          <View style={{ flex: 1, minWidth: 0 }}>
            <ScalePressable
              onPress={() => animarTrocaPasso(passo - 1)}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                },
              ]}
            >
              <ArrowLeft size={20} color={colors.textHigh} />
              <Text
                numberOfLines={1}
                style={[styles.secondaryBtnText, { color: colors.textHigh }]}
              >
                Voltar
              </Text>
            </ScalePressable>
          </View>
        )}

        <View style={{ flex: 1, minWidth: 0 }}>
          <ScalePressable
            disabled={salvando}
            onPress={passo < TOTAL_PASSOS ? validarEAvancar : salvarVeiculo}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: colors.primary,
                opacity: salvando ? 0.65 : 1,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.primaryBtnText, { color: textoBotaoPrimario }]}
            >
              {passo < TOTAL_PASSOS
                ? "Continuar"
                : salvando
                ? "Salvando..."
                : "Salvar na Garagem"}
            </Text>
            {passo < TOTAL_PASSOS ? (
              <ArrowRight size={20} color={textoBotaoPrimario} />
            ) : (
              <Check size={20} color={textoBotaoPrimario} />
            )}
          </ScalePressable>
        </View>
      </View>

      {/* Modal de busca FIPE */}
      <Modal
        visible={modalTipo !== null}
        animationType="slide"
        onRequestClose={() => setModalTipo(null)}
      >
        <SafeAreaView
          edges={["top", "bottom"]}
          style={{ flex: 1, backgroundColor: colors.background }}
        >
          <View
            style={[
              styles.header,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.headerTitle, { color: colors.textHigh }]}>
              {modalTipo === "MARCA"
                ? "Escolher Marca"
                : modalTipo === "MODELO"
                ? "Escolher Modelo"
                : "Escolher Ano"}
            </Text>
            <ScalePressable
              onPress={() => setModalTipo(null)}
              style={[
                styles.togglePill,
                { backgroundColor: colors.surfaceAlt },
              ]}
            >
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: "700",
                  color: colors.textLow,
                }}
              >
                Fechar
              </Text>
            </ScalePressable>
          </View>

          <View
            style={{
              padding: 16,
              backgroundColor: colors.surface,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
            }}
          >
            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                },
              ]}
            >
              <Search size={18} color={colors.textLow} />
              <TextInput
                autoFocus
                value={busca}
                onChangeText={setBusca}
                placeholder="Digite para filtrar..."
                placeholderTextColor={colors.textLow}
                style={{
                  flex: 1,
                  marginLeft: 10,
                  fontSize: 15,
                  color: colors.textHigh,
                }}
              />
            </View>
          </View>

          <ScrollView
            style={{ flex: 1, paddingHorizontal: 16 }}
            keyboardShouldPersistTaps="handled"
          >
            {opcoesFiltradas.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => {
                  if (modalTipo === "MARCA") {
                    aoEscolherMarca(item.raw as FipeMarca);
                  } else if (modalTipo === "MODELO") {
                    aoEscolherModelo(item.raw as FipeModelo);
                  } else if (modalTipo === "ANO") {
                    aoEscolherAno(item.raw as FipeAno);
                  }
                }}
                style={{
                  paddingVertical: 15,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                }}
              >
                <Text style={{ fontSize: 15.5, color: colors.textHigh }}>
                  {item.label}
                </Text>
              </Pressable>
            ))}

            {opcoesFiltradas.length === 0 && (
              <Text
                style={{
                  fontSize: 14,
                  color: colors.textLow,
                  textAlign: "center",
                  paddingVertical: 32,
                }}
              >
                Nenhum resultado para “{busca}”.
              </Text>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  headerSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  progressTrack: {
    height: 4,
    width: "100%",
  },
  progressFill: {
    height: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  hint: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  tipoRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginTop: 12,
  },
  tipoCard: {
    flex: 1,
    width: "100%",
    minHeight: 98,
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  tipoLabel: {
    fontSize: 14.5,
    fontWeight: "700",
    textAlign: "center",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  togglePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  toggleText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  warningBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  warningText: {
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 14,
    marginTop: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 6,
  },
  selectBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  selectText: {
    fontSize: 15,
    fontWeight: "500",
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15.5,
  },
  fipeResult: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  fipeValor: {
    fontSize: 22,
    fontWeight: "800",
    marginTop: 4,
    fontVariant: ["tabular-nums"],
  },
  optionCard: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 16,
  },
  optionTitle: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  optionDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  motorHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  gridCard: {
    flex: 1,
    width: "100%",
    minHeight: 96,
    padding: 14,
    borderRadius: 16,
    justifyContent: "flex-start",
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
  },
  footer: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  secondaryBtn: {
    width: "100%",
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: "700",
  },
  primaryBtn: {
    width: "100%",
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 999,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: "800",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
