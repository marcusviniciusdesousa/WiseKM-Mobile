import * as Crypto from "expo-crypto";
import { useRouter } from "expo-router";
import {
    ArrowLeft,
    Bike,
    Car,
    Check,
    ChevronDown,
    Search,
    Truck,
    WifiOff,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../contexts/VeiculoContext";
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
import { formatarMoeda } from "../../utils/formatadores";

type PerfilCusto =
  | "POPULAR"
  | "MEDIO"
  | "ALTO_CUSTO"
  | "UTILITARIO"
  | "PERSONALIZADO";

const PERFIS: { id: PerfilCusto; titulo: string; desc: string }[] = [
  { id: "POPULAR", titulo: "Popular", desc: "Peças econômicas e manutenção acessível" },
  { id: "MEDIO", titulo: "Médio Custo", desc: "Sedans, SUVs compactos e intermediários" },
  { id: "ALTO_CUSTO", titulo: "Alto Custo", desc: "Importados, premium ou alta cilindrada" },
  { id: "UTILITARIO", titulo: "Utilitário", desc: "Furgões, picapes e uso comercial intenso" },
];

export default function NovoVeiculoScreen() {
  const router = useRouter();
  const { recarregarVeiculos, selecionarVeiculo } = useVeiculo();

  // Modo FIPE vs Manual Offline
  const [modoManual, setModoManual] = useState(false);
  const [erroFipe, setErroFipe] = useState(false);

  // Etapa 1: Tipo & Identificação
  const [tipo, setTipo] = useState<TipoVeiculoApp>("CARRO");
  const [apelido, setApelido] = useState("");
  const [perfilCusto, setPerfilCusto] = useState<PerfilCusto>("POPULAR");

  // Estados FIPE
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
  const [mesRefFipe, setMesRefFipe] = useState("");
  const [loadingValor, setLoadingValor] = useState(false);

  // Campos Manuais (fallback offline ou ajuste)
  const [marcaManual, setMarcaManual] = useState("");
  const [modeloManual, setModeloManual] = useState("");
  const [anoManual, setAnoManual] = useState("");
  const [valorManualStr, setValorManualStr] = useState("");

  // Hodômetro & Média Mensal
  const [hodometroStr, setHodometroStr] = useState("");
  const [kmMediaStr, setKmMediaStr] = useState("");
  const [salvando, setSalvando] = useState(false);

  // Modal de Seleção com Filtro (Marca / Modelo / Ano)
  const [seletorAberto, setSeletorAberto] = useState<
    "MARCA" | "MODELO" | "ANO" | null
  >(null);
  const [buscaModal, setBuscaModal] = useState("");

  // Carrega marcas ao trocar o tipo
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

  async function handleSelecionarMarca(item: FipeMarca) {
    setMarcaSel(item);
    setModeloSel(null);
    setAnoSel(null);
    setAnos([]);
    setValorFipeFloat(0);
    setSeletorAberto(null);
    setBuscaModal("");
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

  async function handleSelecionarModelo(item: FipeModelo) {
    if (!marcaSel) return;
    setModeloSel(item);
    setAnoSel(null);
    setValorFipeFloat(0);
    setSeletorAberto(null);
    setBuscaModal("");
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

  async function handleSelecionarAno(item: FipeAno) {
    if (!marcaSel || !modeloSel) return;
    setAnoSel(item);
    setSeletorAberto(null);
    setBuscaModal("");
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
      setMesRefFipe(res.MesReferencia || "");
    } catch {
      setErroFipe(true);
    } finally {
      setLoadingValor(false);
    }
  }

  const itensModalFiltrados = useMemo(() => {
    const termo = buscaModal.trim().toLowerCase();
    if (seletorAberto === "MARCA") {
      return marcas
        .filter((m) => m.nome.toLowerCase().includes(termo))
        .map((m) => ({ key: m.codigo, label: m.nome, raw: m }));
    }
    if (seletorAberto === "MODELO") {
      return modelos
        .filter((m) => m.nome.toLowerCase().includes(termo))
        .map((m) => ({ key: String(m.codigo), label: m.nome, raw: m }));
    }
    if (seletorAberto === "ANO") {
      return anos
        .filter((a) => a.nome.toLowerCase().includes(termo))
        .map((a) => ({ key: a.codigo, label: a.nome, raw: a }));
    }
    return [];
  }, [seletorAberto, buscaModal, marcas, modelos, anos]);

  async function handleSalvar() {
    if (salvando) return;

    const marcaFinal = modoManual ? marcaManual.trim() : marcaSel?.nome ?? "";
    const modeloFinal = modoManual
      ? modeloManual.trim()
      : modeloSel?.nome ?? "";
    const anoFinal = modoManual ? anoManual.trim() : anoSel?.nome ?? "";
    const valorFinal = modoManual
      ? parseFloat(valorManualStr.replace(",", "."))
      : valorFipeFloat;
    const hodometroNum = parseInt(hodometroStr.replace(/\D/g, ""), 10);
    const kmMediaNum = kmMediaStr.trim()
      ? parseInt(kmMediaStr.replace(/\D/g, ""), 10)
      : null;

    if (!marcaFinal || !modeloFinal || !anoFinal) {
      Alert.alert(
        "Dados incompletos",
        "Selecione ou preencha marca, modelo e ano do veículo."
      );
      return;
    }

    if (isNaN(valorFinal) || valorFinal <= 0) {
      Alert.alert(
        "Valor inválido",
        "Informe um valor venal / FIPE maior que zero."
      );
      return;
    }

    if (isNaN(hodometroNum) || hodometroNum < 0) {
      Alert.alert(
        "Hodômetro inválido",
        "Informe a quilometragem atual do veículo (0 ou maior)."
      );
      return;
    }

    setSalvando(true);
    try {
      const novoId = Crypto.randomUUID();
      const agora = Date.now();

      await db.insert(veiculos).values({
        id: novoId,
        apelido: apelido.trim() || null,
        tipo,
        perfilCusto,
        codigoFipe: modoManual ? "MANUAL" : codigoFipe || "FIPE",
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

      await recarregarVeiculos();
      selecionarVeiculo(novoId);
      router.replace("/(tabs)");
    } catch (error) {
      console.error("Erro ao salvar veículo:", error);
      Alert.alert("Erro", "Não foi possível salvar o veículo no banco local.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-surface border-b border-border">
        <Pressable
          onPress={() => router.back()}
          className="w-10 h-10 rounded-full items-center justify-center bg-background"
        >
          <ArrowLeft size={20} color="#0F172A" />
        </Pressable>
        <Text className="text-heading-2 text-text-high">Novo Veículo</Text>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Tipo de Veículo */}
        <Text className="text-caption font-semibold text-text-high mb-2">
          1. Tipo de Veículo
        </Text>
        <View className="flex-row gap-2.5 mb-5">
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
              <Pressable
                key={id}
                onPress={() => setTipo(id)}
                className={`flex-1 py-3.5 rounded-md border items-center ${
                  ativo
                    ? "bg-primary-10 border-primary"
                    : "bg-surface border-border"
                }`}
              >
                <Icon size={22} color={ativo ? "#0EA5E9" : "#64748B"} />
                <Text
                  className={`text-caption font-semibold mt-1.5 ${
                    ativo ? "text-primary" : "text-text-low"
                  }`}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Alternador FIPE / Manual */}
        <View className="flex-row items-center justify-between mb-2">
          <Text className="text-caption font-semibold text-text-high">
            2. Dados do Veículo ({modoManual ? "Manual" : "Tabela FIPE"})
          </Text>
          <Pressable
            onPress={() => setModoManual((prev) => !prev)}
            className="px-3 py-1 rounded-full bg-primary-10"
          >
            <Text className="text-xs font-semibold text-primary">
              {modoManual ? "Usar Tabela FIPE" : "Preencher Manualmente"}
            </Text>
          </Pressable>
        </View>

        {erroFipe && !modoManual && (
          <View className="bg-warning/10 border border-warning rounded-sm p-3 mb-3 flex-row items-center">
            <WifiOff size={18} color="#F59E0B" />
            <Text className="text-xs text-text-high ml-2 flex-1">
              Sem conexão com a FIPE no momento. Você pode ativar o preenchimento manual acima.
            </Text>
          </View>
        )}

        {!modoManual ? (
          <View className="bg-surface border border-border rounded-md p-4 gap-3 mb-5">
            {/* Seletor Marca */}
            <View>
              <Text className="text-xs text-text-low mb-1">Marca</Text>
              <Pressable
                onPress={() => {
                  if (!loadingMarcas && marcas.length > 0) {
                    setBuscaModal("");
                    setSeletorAberto("MARCA");
                  }
                }}
                className="flex-row items-center justify-between border border-border rounded-sm px-3.5 py-3 bg-background"
              >
                <Text
                  className={`text-base ${
                    marcaSel ? "text-text-high font-medium" : "text-text-low"
                  }`}
                >
                  {loadingMarcas
                    ? "Carregando marcas..."
                    : marcaSel?.nome ?? "Selecione a marca"}
                </Text>
                {loadingMarcas ? (
                  <ActivityIndicator size="small" color="#0EA5E9" />
                ) : (
                  <ChevronDown size={18} color="#64748B" />
                )}
              </Pressable>
            </View>

            {/* Seletor Modelo */}
            <View>
              <Text className="text-xs text-text-low mb-1">Modelo</Text>
              <Pressable
                onPress={() => {
                  if (!loadingModelos && modelos.length > 0) {
                    setBuscaModal("");
                    setSeletorAberto("MODELO");
                  }
                }}
                disabled={!marcaSel}
                className={`flex-row items-center justify-between border border-border rounded-sm px-3.5 py-3 ${
                  marcaSel ? "bg-background" : "bg-background/50 opacity-60"
                }`}
              >
                <Text
                  numberOfLines={1}
                  className={`text-base flex-1 pr-2 ${
                    modeloSel ? "text-text-high font-medium" : "text-text-low"
                  }`}
                >
                  {loadingModelos
                    ? "Carregando modelos..."
                    : modeloSel?.nome ?? "Selecione o modelo"}
                </Text>
                {loadingModelos ? (
                  <ActivityIndicator size="small" color="#0EA5E9" />
                ) : (
                  <ChevronDown size={18} color="#64748B" />
                )}
              </Pressable>
            </View>

            {/* Seletor Ano */}
            <View>
              <Text className="text-xs text-text-low mb-1">Ano / Combustível</Text>
              <Pressable
                onPress={() => {
                  if (!loadingAnos && anos.length > 0) {
                    setBuscaModal("");
                    setSeletorAberto("ANO");
                  }
                }}
                disabled={!modeloSel}
                className={`flex-row items-center justify-between border border-border rounded-sm px-3.5 py-3 ${
                  modeloSel ? "bg-background" : "bg-background/50 opacity-60"
                }`}
              >
                <Text
                  className={`text-base ${
                    anoSel ? "text-text-high font-medium" : "text-text-low"
                  }`}
                >
                  {loadingAnos
                    ? "Carregando anos..."
                    : anoSel?.nome ?? "Selecione o ano"}
                </Text>
                {loadingAnos ? (
                  <ActivityIndicator size="small" color="#0EA5E9" />
                ) : (
                  <ChevronDown size={18} color="#64748B" />
                )}
              </Pressable>
            </View>

            {/* Card Resultado FIPE */}
            {loadingValor && (
              <View className="py-3 items-center">
                <ActivityIndicator size="small" color="#0EA5E9" />
                <Text className="text-xs text-text-low mt-1">
                  Consultando valor venal FIPE...
                </Text>
              </View>
            )}

            {valorFipeFloat > 0 && !loadingValor && (
              <View className="bg-primary-10 border border-primary/30 rounded-sm p-3.5 mt-1">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-semibold text-primary">
                    Código FIPE: {codigoFipe}
                  </Text>
                  {mesRefFipe ? (
                    <Text className="text-xs text-text-low">{mesRefFipe}</Text>
                  ) : null}
                </View>
                <Text className="text-heading-1 text-text-high mt-1">
                  {formatarMoeda(valorFipeFloat)}
                </Text>
              </View>
            )}
          </View>
        ) : (
          <View className="bg-surface border border-border rounded-md p-4 gap-3 mb-5">
            <View>
              <Text className="text-xs text-text-low mb-1">Marca *</Text>
              <TextInput
                value={marcaManual}
                onChangeText={setMarcaManual}
                placeholder="Ex.: Volkswagen, Honda..."
                placeholderTextColor="#94A3B8"
                className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
              />
            </View>
            <View>
              <Text className="text-xs text-text-low mb-1">Modelo *</Text>
              <TextInput
                value={modeloManual}
                onChangeText={setModeloManual}
                placeholder="Ex.: Gol 1.6 MSI, CG 160 Titan..."
                placeholderTextColor="#94A3B8"
                className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
              />
            </View>
            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className="text-xs text-text-low mb-1">Ano *</Text>
                <TextInput
                  value={anoManual}
                  onChangeText={setAnoManual}
                  placeholder="Ex.: 2021 Flex"
                  placeholderTextColor="#94A3B8"
                  className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
                />
              </View>
              <View className="flex-1">
                <Text className="text-xs text-text-low mb-1">
                  Valor Venal (R$) *
                </Text>
                <TextInput
                  value={valorManualStr}
                  onChangeText={setValorManualStr}
                  keyboardType="numeric"
                  placeholder="Ex.: 48000"
                  placeholderTextColor="#94A3B8"
                  className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
                />
              </View>
            </View>
          </View>
        )}

        {/* 3. Perfil de Custo */}
        <Text className="text-caption font-semibold text-text-high mb-2">
          3. Perfil de Manutenção
        </Text>
        <View className="gap-2 mb-5">
          {PERFIS.map((p) => {
            const ativo = perfilCusto === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => setPerfilCusto(p.id)}
                className={`p-3.5 rounded-md border flex-row items-center justify-between ${
                  ativo
                    ? "bg-primary-10 border-primary"
                    : "bg-surface border-border"
                }`}
              >
                <View className="flex-1 pr-3">
                  <Text
                    className={`text-base font-semibold ${
                      ativo ? "text-primary" : "text-text-high"
                    }`}
                  >
                    {p.titulo}
                  </Text>
                  <Text className="text-xs text-text-low mt-0.5">{p.desc}</Text>
                </View>
                {ativo && <Check size={20} color="#0EA5E9" />}
              </Pressable>
            );
          })}
        </View>

        {/* 4. Hodômetro, Média Mensal e Apelido */}
        <Text className="text-caption font-semibold text-text-high mb-2">
          4. Quilometragem & Identificação
        </Text>
        <View className="bg-surface border border-border rounded-md p-4 gap-3 mb-6">
          <View>
            <Text className="text-xs text-text-low mb-1">
              Hodômetro Atual (km) *
            </Text>
            <TextInput
              value={hodometroStr}
              onChangeText={setHodometroStr}
              keyboardType="number-pad"
              placeholder="Ex.: 64500"
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>

          <View>
            <Text className="text-xs text-text-low mb-1">
              Rodagem Média Mensal (km/mês) — Opcional
            </Text>
            <TextInput
              value={kmMediaStr}
              onChangeText={setKmMediaStr}
              keyboardType="number-pad"
              placeholder="Ex.: 1500 (ajuda a prever trocas por tempo/km)"
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>

          <View>
            <Text className="text-xs text-text-low mb-1">
              Apelido na Garagem — Opcional
            </Text>
            <TextInput
              value={apelido}
              onChangeText={setApelido}
              placeholder='Ex.: "Carro do Dia a Dia" ou "Moto App"'
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>
        </View>

        {/* Botão Salvar */}
        <Pressable
          onPress={handleSalvar}
          disabled={salvando}
          className={`py-4 rounded-full items-center ${
            salvando ? "bg-primary/60" : "bg-primary"
          }`}
        >
          <Text className="text-base font-bold text-white">
            {salvando ? "Salvando veículo..." : "Salvar Veículo na Garagem"}
          </Text>
        </Pressable>
      </ScrollView>

      {/* Modal de Busca (Marca / Modelo / Ano) */}
      <Modal
        visible={seletorAberto !== null}
        animationType="slide"
        onRequestClose={() => setSeletorAberto(null)}
      >
        <SafeAreaView className="flex-1 bg-background">
          <View className="flex-row items-center justify-between px-4 py-3 bg-surface border-b border-border">
            <Text className="text-heading-2 text-text-high">
              {seletorAberto === "MARCA"
                ? "Selecionar Marca"
                : seletorAberto === "MODELO"
                ? "Selecionar Modelo"
                : "Selecionar Ano"}
            </Text>
            <Pressable
              onPress={() => setSeletorAberto(null)}
              className="px-3 py-1.5 rounded-full bg-background"
            >
              <Text className="text-caption font-semibold text-text-low">
                Fechar
              </Text>
            </Pressable>
          </View>

          <View className="p-4 bg-surface border-b border-border">
            <View className="flex-row items-center bg-background border border-border rounded-sm px-3 py-2.5">
              <Search size={18} color="#64748B" />
              <TextInput
                value={buscaModal}
                onChangeText={setBuscaModal}
                placeholder="Digite para filtrar..."
                placeholderTextColor="#94A3B8"
                autoFocus
                className="flex-1 ml-2 text-base text-text-high"
              />
            </View>
          </View>

          <ScrollView
            className="flex-1 px-4"
            keyboardShouldPersistTaps="handled"
          >
            {itensModalFiltrados.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => {
                  if (seletorAberto === "MARCA") {
                    handleSelecionarMarca(item.raw as FipeMarca);
                  } else if (seletorAberto === "MODELO") {
                    handleSelecionarModelo(item.raw as FipeModelo);
                  } else if (seletorAberto === "ANO") {
                    handleSelecionarAno(item.raw as FipeAno);
                  }
                }}
                className="py-4 border-b border-border flex-row items-center justify-between"
              >
                <Text className="text-base text-text-high flex-1">
                  {item.label}
                </Text>
              </Pressable>
            ))}

            {itensModalFiltrados.length === 0 && (
              <Text className="text-caption text-text-low text-center py-8">
                Nenhum resultado encontrado para "{buscaModal}".
              </Text>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}