import { eq } from "drizzle-orm";
import * as ImagePicker from "expo-image-picker";
import { Href, useLocalSearchParams, useRouter } from "expo-router";
import {
    ArrowLeft,
    Camera,
    ChevronDown,
    ImagePlus,
    Wrench,
    X,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
    Alert,
    Image,
    Modal,
    Pressable,
    ScrollView,
    Switch,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../contexts/VeiculoContext";
import {
    CategoriaCusto,
    formatarNomeCategoria,
} from "../../core/catalogoCustos";
import { db } from "../../db/client";
import { ItemCusto, itensCusto } from "../../db/schema";
import { registrarManutencaoCompleta } from "../../services/manutencaoService";
import { formatarMoeda } from "../../utils/formatadores";

const CATEGORIAS: CategoriaCusto[] = [
  "MANUTENCAO",
  "DOCUMENTACAO",
  "CUSTOS_FIXOS",
  "COMBUSTIVEL",
  "OUTROS",
];

function timestampParaDataBR(ts: number): string {
  const d = new Date(ts);
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const ano = d.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

function dataBRParaTimestamp(str: string): number | null {
  const partes = str.trim().split("/");
  if (partes.length !== 3) return null;
  const dia = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10);
  const ano = parseInt(partes[2], 10);
  if (
    isNaN(dia) ||
    isNaN(mes) ||
    isNaN(ano) ||
    dia < 1 ||
    dia > 31 ||
    mes < 1 ||
    mes > 12 ||
    ano < 1990
  ) {
    return null;
  }
  const dt = new Date(ano, mes - 1, dia, 12, 0, 0);
  if (dt.getTime() > Date.now()) return null;
  return dt.getTime();
}

export default function NovaManutencaoScreen() {
  const { itemId } = useLocalSearchParams<{ itemId?: string }>();
  const router = useRouter();
  const { veiculoAtivo, recarregarVeiculos } = useVeiculo();

  const [itensDisponiveis, setItensDisponiveis] = useState<ItemCusto[]>([]);
  const [modoVinculo, setModoVinculo] = useState<"MONITORADO" | "AVULSO">(
    "MONITORADO"
  );
  const [itemSelecionado, setItemSelecionado] = useState<ItemCusto | null>(
    null
  );
  const [modalSeletorItem, setModalSeletorItem] = useState(false);

  const [tituloAvulso, setTituloAvulso] = useState("");
  const [categoriaAvulsa, setCategoriaAvulsa] =
    useState<CategoriaCusto>("MANUTENCAO");
  const [valorPagoStr, setValorPagoStr] = useState("");
  const [hodometroStr, setHodometroStr] = useState("");
  const [dataStr, setDataStr] = useState(() => timestampParaDataBR(Date.now()));
  const [localOficina, setLocalOficina] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [fotosUris, setFotosUris] = useState<string[]>([]);

  const [pagoComCofrinho, setPagoComCofrinho] = useState(false);
  const [atualizarPrecoRef, setAtualizarPrecoRef] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!veiculoAtivo) return;
    setHodometroStr(String(veiculoAtivo.hodometroAtual));

    db.select()
      .from(itensCusto)
      .where(eq(itensCusto.veiculoId, veiculoAtivo.id))
      .then((rows) => {
        const filtrados = rows.filter((r) => r.categoria !== "COMBUSTIVEL");
        setItensDisponiveis(filtrados);

        if (itemId) {
          const encontrado = filtrados.find((r) => r.id === itemId);
          if (encontrado) {
            setModoVinculo("MONITORADO");
            setItemSelecionado(encontrado);
            setValorPagoStr(String(encontrado.valorAtual));
            setPagoComCofrinho(
              veiculoAtivo.saldoCofrinho >= encontrado.valorAtual
            );
            return;
          }
        }

        if (filtrados.length === 0) {
          setModoVinculo("AVULSO");
        }
      });
  }, [veiculoAtivo, itemId]);

  if (!veiculoAtivo) {
    return null;
  }

  function selecionarItemMonitorado(item: ItemCusto) {
    setItemSelecionado(item);
    setValorPagoStr(String(item.valorAtual));
    if (veiculoAtivo) {
      setPagoComCofrinho(veiculoAtivo.saldoCofrinho >= item.valorAtual);
    }
    setModalSeletorItem(false);
  }

  async function tirarFotoCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permissão necessária",
        "Autorize o acesso à câmera para fotografar notas fiscais ou peças."
      );
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });

    if (!res.canceled && res.assets[0]?.uri) {
      setFotosUris((prev) => [...prev, res.assets[0].uri]);
    }
  }

  async function escolherFotoGaleria() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        "Permissão necessária",
        "Autorize o acesso à galeria para anexar comprovantes."
      );
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 5,
      quality: 0.7,
    });

    if (!res.canceled && res.assets.length > 0) {
      const novas = res.assets.map((a) => a.uri);
      setFotosUris((prev) => [...prev, ...novas]);
    }
  }

  function removerFoto(index: number) {
    setFotosUris((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSalvar() {
    if (salvando || !veiculoAtivo) return;

    if (modoVinculo === "MONITORADO" && !itemSelecionado) {
      Alert.alert(
        "Selecione o item",
        "Escolha qual peça ou despesa monitorada foi trocada/paga, ou mude para Serviço Avulso."
      );
      return;
    }

    if (modoVinculo === "AVULSO" && !tituloAvulso.trim()) {
      Alert.alert(
        "Descrição obrigatória",
        "Informe o título do serviço ou peça realizada."
      );
      return;
    }

    const valorNum = parseFloat(valorPagoStr.replace(",", "."));
    if (isNaN(valorNum) || valorNum <= 0) {
      Alert.alert("Valor inválido", "Informe um valor pago maior que zero.");
      return;
    }

    const kmNum = parseInt(hodometroStr.replace(/\D/g, ""), 10);
    if (isNaN(kmNum) || kmNum < 0) {
      Alert.alert(
        "Hodômetro inválido",
        "Informe a quilometragem do painel no dia do serviço."
      );
      return;
    }

    const dataTs = dataBRParaTimestamp(dataStr);
    if (!dataTs) {
      Alert.alert(
        "Data inválida",
        "Informe uma data válida no formato DD/MM/AAAA (não pode ser futura)."
      );
      return;
    }

    setSalvando(true);
    try {
      await registrarManutencaoCompleta({
        veiculo: veiculoAtivo,
        itemVinculado: modoVinculo === "MONITORADO" ? itemSelecionado : null,
        titulo: tituloAvulso,
        categoria: categoriaAvulsa,
        valorPago: valorNum,
        hodometroNaTroca: kmNum,
        dataManutencaoMs: dataTs,
        localOficina,
        observacoes,
        fotosTemporariasUris: fotosUris,
        pagoComCofrinho,
        atualizarPrecoReferencia: atualizarPrecoRef,
      });

      await recarregarVeiculos();
      router.replace("/manutencoes" as Href);
    } catch (err) {
      console.error("Erro ao registrar manutenção:", err);
      Alert.alert("Erro", "Não foi possível salvar o registro.");
    } finally {
      setSalvando(false);
    }
  }

  const valorDigitadoNum = parseFloat(valorPagoStr.replace(",", ".")) || 0;
  const diferencaPrevisao =
    modoVinculo === "MONITORADO" && itemSelecionado && valorDigitadoNum > 0
      ? itemSelecionado.valorAtual - valorDigitadoNum
      : null;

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
        <Text className="text-heading-2 text-text-high">
          Registrar Manutenção
        </Text>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Tipo de Lançamento */}
        <View className="flex-row bg-surface p-1 rounded-full border border-border mb-4">
          <Pressable
            onPress={() => setModoVinculo("MONITORADO")}
            className={`flex-1 py-2.5 rounded-full items-center ${
              modoVinculo === "MONITORADO" ? "bg-primary" : ""
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                modoVinculo === "MONITORADO" ? "text-white" : "text-text-low"
              }`}
            >
              Item Monitorado
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setModoVinculo("AVULSO")}
            className={`flex-1 py-2.5 rounded-full items-center ${
              modoVinculo === "AVULSO" ? "bg-primary" : ""
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                modoVinculo === "AVULSO" ? "text-white" : "text-text-low"
              }`}
            >
              Serviço / Peça Avulsa
            </Text>
          </Pressable>
        </View>

        {/* Identificação do Serviço */}
        <View className="bg-surface border border-border rounded-md p-4 gap-3.5 mb-4">
          {modoVinculo === "MONITORADO" ? (
            <View>
              <Text className="text-xs text-text-low mb-1.5">
                Peça ou Despesa Trocada *
              </Text>
              <Pressable
                onPress={() => setModalSeletorItem(true)}
                className="border border-border rounded-sm px-3.5 py-3 bg-background flex-row items-center justify-between"
              >
                <View className="flex-1 pr-2">
                  {itemSelecionado ? (
                    <>
                      <Text className="text-base font-semibold text-text-high">
                        {itemSelecionado.nome}
                      </Text>
                      <Text className="text-xs text-text-low">
                        Previsto:{" "}
                        {formatarMoeda(itemSelecionado.valorAtual)} • Reinicia
                        barra de desgaste
                      </Text>
                    </>
                  ) : (
                    <Text className="text-base text-text-low">
                      Toque para selecionar um item...
                    </Text>
                  )}
                </View>
                <ChevronDown size={18} color="#64748B" />
              </Pressable>
            </View>
          ) : (
            <>
              <View>
                <Text className="text-xs text-text-low mb-1">
                  Título do Serviço / Reparo *
                </Text>
                <TextInput
                  value={tituloAvulso}
                  onChangeText={setTituloAvulso}
                  placeholder="Ex.: Troca de lâmpada, Funilaria, Socorro..."
                  placeholderTextColor="#94A3B8"
                  className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
                />
              </View>

              <View>
                <Text className="text-xs text-text-low mb-1.5">Categoria</Text>
                <View className="flex-row flex-wrap gap-2">
                  {CATEGORIAS.map((cat) => {
                    const ativo = categoriaAvulsa === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => setCategoriaAvulsa(cat)}
                        className={`px-3 py-1.5 rounded-full border ${
                          ativo
                            ? "bg-primary border-primary"
                            : "bg-background border-border"
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            ativo ? "text-white" : "text-text-low"
                          }`}
                        >
                          {formatarNomeCategoria(cat)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </>
          )}

          {/* Valor Pago + Comparativo ao Vivo */}
          <View>
            <Text className="text-xs text-text-low mb-1">
              Valor Real Pago (R$) *
            </Text>
            <TextInput
              value={valorPagoStr}
              onChangeText={setValorPagoStr}
              keyboardType="numeric"
              placeholder="Ex.: 265.00"
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-heading-2 text-text-high"
            />
            {diferencaPrevisao !== null && diferencaPrevisao !== 0 && (
              <Text
                className={`text-xs font-semibold mt-1 ${
                  diferencaPrevisao > 0 ? "text-success" : "text-danger"
                }`}
              >
                {diferencaPrevisao > 0
                  ? `Economia de ${formatarMoeda(
                      diferencaPrevisao
                    )} em relação ao previsto`
                  : `${formatarMoeda(
                      Math.abs(diferencaPrevisao)
                    )} acima do valor previsto`}
              </Text>
            )}
          </View>

          {/* Hodômetro e Data */}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Text className="text-xs text-text-low mb-1">
                Hodômetro na Troca *
              </Text>
              <TextInput
                value={hodometroStr}
                onChangeText={setHodometroStr}
                keyboardType="number-pad"
                className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
              />
            </View>
            <View className="flex-1">
              <Text className="text-xs text-text-low mb-1">
                Data (DD/MM/AAAA) *
              </Text>
              <TextInput
                value={dataStr}
                onChangeText={setDataStr}
                placeholder="DD/MM/AAAA"
                placeholderTextColor="#94A3B8"
                className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
              />
            </View>
          </View>

          <View>
            <Text className="text-xs text-text-low mb-1">
              Local / Oficina / Concessionária
            </Text>
            <TextInput
              value={localOficina}
              onChangeText={setLocalOficina}
              placeholder="Ex.: Auto Center Silva, Concessionária..."
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>

          <View>
            <Text className="text-xs text-text-low mb-1">
              Observações Técnicas / Garantia
            </Text>
            <TextInput
              value={observacoes}
              onChangeText={setObservacoes}
              placeholder="Marca da peça, número da NF, prazo de garantia..."
              placeholderTextColor="#94A3B8"
              multiline
              className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-caption text-text-high"
            />
          </View>
        </View>

        {/* Anexo de Fotos (Nota Fiscal / Peça) */}
        <Text className="text-caption font-semibold text-text-high mb-2">
          Comprovantes e Fotos (Aparecem no PDF de Revenda)
        </Text>
        <View className="bg-surface border border-border rounded-md p-4 mb-4">
          <View className="flex-row gap-3">
            <Pressable
              onPress={tirarFotoCamera}
              className="flex-1 bg-primary-10 border border-primary/30 py-3 rounded-sm flex-row items-center justify-center"
            >
              <Camera size={18} color="#0EA5E9" />
              <Text className="text-xs font-bold text-primary ml-1.5">
                Tirar Foto
              </Text>
            </Pressable>

            <Pressable
              onPress={escolherFotoGaleria}
              className="flex-1 bg-background border border-border py-3 rounded-sm flex-row items-center justify-center"
            >
              <ImagePlus size={18} color="#0F172A" />
              <Text className="text-xs font-bold text-text-high ml-1.5">
                Galeria
              </Text>
            </Pressable>
          </View>

          {fotosUris.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3.5"
            >
              <View className="flex-row gap-2.5">
                {fotosUris.map((uri, idx) => (
                  <View key={`${uri}-${idx}`} className="relative">
                    <Image
                      source={{ uri }}
                      className="w-24 h-24 rounded-sm bg-background"
                    />
                    <Pressable
                      onPress={() => removerFoto(idx)}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 items-center justify-center"
                    >
                      <X size={13} color="#FFFFFF" />
                    </Pressable>
                  </View>
                ))}
              </View>
            </ScrollView>
          )}
        </View>

        {/* Opções de Sincronização */}
        <View className="bg-surface border border-border rounded-md p-4 gap-3 mb-6">
          {veiculoAtivo.saldoCofrinho > 0 && (
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-caption font-semibold text-text-high">
                  Pago com saldo do Cofrinho (
                  {formatarMoeda(veiculoAtivo.saldoCofrinho)})
                </Text>
                <Text className="text-xs text-text-low">
                  Abate o valor pago da reserva acumulada
                </Text>
              </View>
              <Switch
                value={pagoComCofrinho}
                onValueChange={setPagoComCofrinho}
                trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
              />
            </View>
          )}

          {modoVinculo === "MONITORADO" && (
            <View
              className={`flex-row items-center justify-between ${
                veiculoAtivo.saldoCofrinho > 0
                  ? "pt-3 border-t border-border"
                  : ""
              }`}
            >
              <View className="flex-1 pr-3">
                <Text className="text-caption font-semibold text-text-high">
                  Atualizar preço base da peça
                </Text>
                <Text className="text-xs text-text-low">
                  Usa este valor pago nas próximas simulações
                </Text>
              </View>
              <Switch
                value={atualizarPrecoRef}
                onValueChange={setAtualizarPrecoRef}
                trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
              />
            </View>
          )}
        </View>

        <Pressable
          onPress={handleSalvar}
          disabled={salvando}
          className="bg-primary py-4 rounded-full items-center"
        >
          <Text className="text-base font-bold text-white">
            {salvando ? "Salvando Registro..." : "Salvar no Histórico"}
          </Text>
        </Pressable>
      </ScrollView>

      {/* Modal Seletor de Item Monitorado */}
      <Modal
        visible={modalSeletorItem}
        animationType="slide"
        onRequestClose={() => setModalSeletorItem(false)}
      >
        <SafeAreaView className="flex-1 bg-background">
          <View className="flex-row items-center justify-between px-4 py-3 bg-surface border-b border-border">
            <Text className="text-heading-2 text-text-high">
              Selecionar Item Monitorado
            </Text>
            <Pressable
              onPress={() => setModalSeletorItem(false)}
              className="px-3 py-1.5 rounded-full bg-background"
            >
              <Text className="text-caption font-semibold text-text-low">
                Fechar
              </Text>
            </Pressable>
          </View>

          <ScrollView className="flex-1 px-4 pt-2">
            {itensDisponiveis.length === 0 ? (
              <View className="p-8 items-center">
                <Wrench size={28} color="#94A3B8" />
                <Text className="text-caption text-text-low text-center mt-2">
                  Nenhum item cadastrado para este veículo. Use o modo "Serviço / Peça Avulsa".
                </Text>
              </View>
            ) : (
              itensDisponiveis.map((it) => (
                <Pressable
                  key={it.id}
                  onPress={() => selecionarItemMonitorado(it)}
                  className="py-3.5 border-b border-border flex-row items-center justify-between"
                >
                  <View className="flex-1 pr-2">
                    <Text className="text-xs font-semibold text-primary">
                      {formatarNomeCategoria(it.categoria)}
                    </Text>
                    <Text className="text-base font-semibold text-text-high">
                      {it.nome}
                    </Text>
                  </View>
                  <Text className="text-caption font-bold text-text-high">
                    {formatarMoeda(it.valorAtual)}
                  </Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
