import * as Crypto from "expo-crypto";
import { useRouter } from "expo-router";
import {
    ArrowLeft,
    CheckSquare,
    KeyRound,
    Layers,
    PenLine,
    Sparkles,
    Square,
} from "lucide-react-native";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../contexts/VeiculoContext";
import {
    formatarNomeCategoria,
    formatarPeriodicidadeLabel,
} from "../../core/catalogoCustos";
import {
    ItemTemplate,
    obterPerfisDisponiveis,
} from "../../core/templatesPerfis";
import { db } from "../../db/client";
import { itensCusto } from "../../db/schema";
import {
    gerarSugestoesCustosIA,
    obterChaveGemini,
    salvarChaveGemini,
} from "../../services/iaSugestao";
import { formatarKm, formatarMoeda } from "../../utils/formatadores";

type ModoHub = "MENU" | "IA" | "TEMPLATES";

export default function HubImportacaoScreen() {
  const router = useRouter();
  const { veiculoAtivo } = useVeiculo();

  const [modo, setModo] = useState<ModoHub>("MENU");

  // Estados Modo IA
  const [apiKeyInput, setApiKeyInput] = useState(() => obterChaveGemini());
  const [mostrarConfigKey, setMostrarConfigKey] = useState(false);
  const [carregandoIA, setCarregandoIA] = useState(false);
  const [avisoIA, setAvisoIA] = useState<string | null>(null);

  // Estados Modo Templates
  const perfis = obterPerfisDisponiveis(veiculoAtivo?.valorFipeAtual ?? 45000);
  const [perfilSelecionadoId, setPerfilSelecionadoId] = useState<string>(
    perfis[0].id
  );

  // Lista pré-visualizada para importação em lote
  const [itensPreview, setItensPreview] = useState<ItemTemplate[]>([]);
  const [selecionados, setSelecionados] = useState<Record<number, boolean>>({});
  const [origemAtual, setOrigemAtual] = useState<"IA" | "TEMPLATE">("TEMPLATE");
  const [importando, setImportando] = useState(false);

  if (!veiculoAtivo) {
    return (
      <SafeAreaView className="flex-1 bg-background items-center justify-center p-6">
        <Text className="text-heading-2 text-text-high text-center">
          Cadastre um veículo antes de mapear custos.
        </Text>
        <Pressable
          onPress={() => router.replace("/veiculos/novo")}
          className="mt-4 px-6 py-3 rounded-full bg-primary"
        >
          <Text className="text-caption font-semibold text-white">
            Cadastrar Veículo
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  function prepararPreview(lista: ItemTemplate[], origem: "IA" | "TEMPLATE") {
    setItensPreview(lista);
    setOrigemAtual(origem);
    const mapa: Record<number, boolean> = {};
    lista.forEach((_, idx) => {
      mapa[idx] = true;
    });
    setSelecionados(mapa);
  }

  async function iniciarFluxoIA() {
    if (!veiculoAtivo) return;
    setModo("IA");
    setCarregandoIA(true);
    setAvisoIA(null);
    try {
      const res = await gerarSugestoesCustosIA(veiculoAtivo);
      setAvisoIA(res.aviso ?? null);
      prepararPreview(res.itens, "IA");
    } finally {
      setCarregandoIA(false);
    }
  }

  function iniciarFluxoTemplates() {
    setModo("TEMPLATES");
    const inicial =
      perfis.find((p) => p.id === perfilSelecionadoId) ?? perfis[0];
    prepararPreview(inicial.itens, "TEMPLATE");
  }

  function trocarPerfilTemplate(id: string) {
    setPerfilSelecionadoId(id);
    const encontrado = perfis.find((p) => p.id === id);
    if (encontrado) {
      prepararPreview(encontrado.itens, "TEMPLATE");
    }
  }

  function toggleItem(index: number) {
    setSelecionados((prev) => ({ ...prev, [index]: !prev[index] }));
  }

  async function handleImportarSelecionados() {
    if (!veiculoAtivo || importando) return;
    const escolhidos = itensPreview.filter((_, idx) => selecionados[idx]);

    if (escolhidos.length === 0) {
      Alert.alert(
        "Nenhum item marcado",
        "Selecione pelo menos um item para importar."
      );
      return;
    }

    setImportando(true);
    try {
      const agora = Date.now();
      const registros = escolhidos.map((item) => ({
        id: Crypto.randomUUID(),
        veiculoId: veiculoAtivo.id,
        nome: item.nome,
        categoria: item.categoria,
        valorAtual: item.valorAtual,
        durabilidadeKm: item.durabilidadeKm,
        periodicidadeTipo: item.periodicidadeTipo,
        durabilidadeDias: item.durabilidadeDias,
        kmUltimaTroca: veiculoAtivo.hodometroAtual,
        dataUltimaTroca: agora,
        notificar: 1,
        origemDado: origemAtual,
      }));

      await db.insert(itensCusto).values(registros);
      router.replace("/custos");
    } catch (err) {
      console.error("Erro ao importar itens:", err);
      Alert.alert("Erro", "Não foi possível salvar os itens no banco local.");
    } finally {
      setImportando(false);
    }
  }

  const totalMarcados = itensPreview.filter((_, i) => selecionados[i]).length;

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-surface border-b border-border">
        <Pressable
          onPress={() => {
            if (modo !== "MENU") {
              setModo("MENU");
            } else {
              router.back();
            }
          }}
          className="w-10 h-10 rounded-full items-center justify-center bg-background"
        >
          <ArrowLeft size={20} color="#0F172A" />
        </Pressable>
        <Text className="text-heading-2 text-text-high">
          {modo === "MENU"
            ? "Adicionar Custos"
            : modo === "IA"
            ? "Sugestão com IA"
            : "Modelos Pré-definidos"}
        </Text>
        <View className="w-10" />
      </View>

      {modo === "MENU" ? (
        <ScrollView
          className="flex-1 px-4 pt-5"
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          <Text className="text-caption text-text-low mb-4">
            Escolha como deseja cadastrar peças, combustível e despesas para{" "}
            <Text className="font-semibold text-text-high">
              {veiculoAtivo.marca} {veiculoAtivo.modelo}
            </Text>
            :
          </Text>

          <View className="gap-3.5">
            {/* Opção 1: IA */}
            <Pressable
              onPress={iniciarFluxoIA}
              className="bg-surface border border-primary/40 rounded-md p-5"
            >
              <View className="flex-row items-center justify-between mb-2">
                <View className="w-11 h-11 rounded-full bg-primary-10 items-center justify-center">
                  <Sparkles size={22} color="#0EA5E9" />
                </View>
                <View className="bg-primary-10 px-3 py-1 rounded-full">
                  <Text className="text-xs font-semibold text-primary">
                    Mais Rápido
                  </Text>
                </View>
              </View>
              <Text className="text-heading-2 text-text-high">
                1. Preencher com IA
              </Text>
              <Text className="text-caption text-text-low mt-1">
                Estima automaticamente preços médios e durabilidades (KM + tempo) específicos para {veiculoAtivo.marca} {veiculoAtivo.modelo} {veiculoAtivo.ano}.
              </Text>
            </Pressable>

            {/* Opção 2: Modelos Pré-definidos */}
            <Pressable
              onPress={iniciarFluxoTemplates}
              className="bg-surface border border-border rounded-md p-5"
            >
              <View className="w-11 h-11 rounded-full bg-success/10 items-center justify-center mb-2">
                <Layers size={22} color="#22C55E" />
              </View>
              <Text className="text-heading-2 text-text-high">
                2. Usar Modelo Pré-definido (Offline)
              </Text>
              <Text className="text-caption text-text-low mt-1">
                Pacotes prontos por categoria: Popular, Médio Custo, Alto Custo, Moto (baixa/alta cilindrada) e Utilitário.
              </Text>
            </Pressable>

            {/* Opção 3: Cadastro Manual */}
            <Pressable
              onPress={() => router.push("/custos/form")}
              className="bg-surface border border-border rounded-md p-5"
            >
              <View className="w-11 h-11 rounded-full bg-warning/10 items-center justify-center mb-2">
                <PenLine size={22} color="#F59E0B" />
              </View>
              <Text className="text-heading-2 text-text-high">
                3. Cadastrar Manualmente
              </Text>
              <Text className="text-caption text-text-low mt-1">
                Escolha itens do catálogo ou crie personalizados com durabilidade por KM, tempo ou ambos simultaneamente.
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : (
        <View className="flex-1">
          <ScrollView
            className="flex-1 px-4 pt-4"
            contentContainerStyle={{ paddingBottom: 110 }}
          >
            {/* Controles específicos do Modo IA */}
            {modo === "IA" && (
              <View className="bg-surface border border-border rounded-md p-4 mb-4">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center">
                    <KeyRound size={16} color="#0EA5E9" />
                    <Text className="text-caption font-semibold text-text-high ml-2">
                      Chave API Gemini (Opcional)
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setMostrarConfigKey((prev) => !prev)}
                  >
                    <Text className="text-xs font-semibold text-primary">
                      {mostrarConfigKey ? "Ocultar" : "Configurar"}
                    </Text>
                  </Pressable>
                </View>

                {mostrarConfigKey && (
                  <View className="mt-3 gap-2">
                    <TextInput
                      value={apiKeyInput}
                      onChangeText={setApiKeyInput}
                      placeholder="Cole sua Gemini API Key (AIza...)"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry
                      className="border border-border rounded-sm px-3 py-2.5 bg-background text-caption text-text-high"
                    />
                    <Pressable
                      onPress={() => {
                        salvarChaveGemini(apiKeyInput);
                        setMostrarConfigKey(false);
                        iniciarFluxoIA();
                      }}
                      className="bg-primary py-2.5 rounded-full items-center"
                    >
                      <Text className="text-xs font-bold text-white">
                        Salvar Chave e Gerar Novamente
                      </Text>
                    </Pressable>
                  </View>
                )}

                {avisoIA && (
                  <Text className="text-xs text-text-low mt-2.5">
                    {avisoIA}
                  </Text>
                )}
              </View>
            )}

            {/* Seletor de Perfis no Modo Templates */}
            {modo === "TEMPLATES" && (
              <View className="mb-4">
                <Text className="text-caption font-semibold text-text-high mb-2">
                  Selecione o Perfil do Veículo:
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  className="flex-row"
                >
                  <View className="flex-row gap-2">
                    {perfis.map((p) => {
                      const ativo = perfilSelecionadoId === p.id;
                      return (
                        <Pressable
                          key={p.id}
                          onPress={() => trocarPerfilTemplate(p.id)}
                          className={`px-4 py-2.5 rounded-full border ${
                            ativo
                              ? "bg-primary border-primary"
                              : "bg-surface border-border"
                          }`}
                        >
                          <Text
                            className={`text-xs font-semibold ${
                              ativo ? "text-white" : "text-text-high"
                            }`}
                          >
                            {p.titulo}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            )}

            {carregandoIA ? (
              <View className="py-12 items-center">
                <ActivityIndicator size="large" color="#0EA5E9" />
                <Text className="text-caption text-text-low mt-3">
                  Analisando peças e valores para {veiculoAtivo.modelo}...
                </Text>
              </View>
            ) : (
              <View className="gap-2.5">
                <Text className="text-caption font-semibold text-text-high mb-1">
                  Itens Sugeridos ({totalMarcados} de {itensPreview.length}{" "}
                  selecionados)
                </Text>

                {itensPreview.map((item, index) => {
                  const marcado = !!selecionados[index];
                  return (
                    <Pressable
                      key={`${item.nome}-${index}`}
                      onPress={() => toggleItem(index)}
                      className={`bg-surface border rounded-md p-3.5 flex-row items-center ${
                        marcado ? "border-primary/50" : "border-border opacity-60"
                      }`}
                    >
                      {marcado ? (
                        <CheckSquare size={20} color="#0EA5E9" />
                      ) : (
                        <Square size={20} color="#94A3B8" />
                      )}

                      <View className="flex-1 ml-3 pr-2">
                        <Text className="text-xs font-semibold text-primary">
                          {formatarNomeCategoria(item.categoria)}
                        </Text>
                        <Text className="text-base font-semibold text-text-high">
                          {item.nome}
                        </Text>
                        <Text className="text-xs text-text-low mt-0.5">
                          {[
                            item.durabilidadeKm
                              ? `A cada ${formatarKm(item.durabilidadeKm)}`
                              : null,
                            item.durabilidadeDias
                              ? formatarPeriodicidadeLabel(
                                  item.periodicidadeTipo,
                                  item.durabilidadeDias
                                )
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </Text>
                      </View>

                      <Text className="text-caption font-bold text-text-high">
                        {formatarMoeda(item.valorAtual)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {/* Barra Fixa de Confirmação */}
          {!carregandoIA && itensPreview.length > 0 && (
            <View className="absolute bottom-0 left-0 right-0 bg-surface border-t border-border px-4 py-3.5">
              <Pressable
                onPress={handleImportarSelecionados}
                disabled={importando}
                className="bg-primary py-4 rounded-full items-center"
              >
                <Text className="text-base font-bold text-white">
                  {importando
                    ? "Importando..."
                    : `Importar ${totalMarcados} ${
                        totalMarcados === 1 ? "Item" : "Itens"
                      } para o Veículo`}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}