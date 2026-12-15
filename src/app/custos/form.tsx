import { eq } from "drizzle-orm";
import * as Crypto from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
    ArrowLeft,
    BookOpen,
    ExternalLink,
    Info,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
    Alert,
    Linking,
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
    CATALOGO_MESTRE,
    CategoriaCusto,
    converterPeriodicidadeParaDias,
    formatarNomeCategoria,
    ItemCatalogo,
    PERIODICIDADES_OPCOES,
    PeriodicidadeTipo,
} from "../../core/catalogoCustos";
import { db } from "../../db/client";
import { itensCusto } from "../../db/schema";

const CATEGORIAS: CategoriaCusto[] = [
  "MANUTENCAO",
  "COMBUSTIVEL",
  "DOCUMENTACAO",
  "CUSTOS_FIXOS",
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
  const data = new Date(ano, mes - 1, dia, 12, 0, 0);
  if (data.getTime() > Date.now()) return null; // Bloqueia data futura
  return data.getTime();
}

export default function CustoFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { veiculoAtivo } = useVeiculo();

  const editando = Boolean(id);

  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState<CategoriaCusto>("MANUTENCAO");
  const [valorStr, setValorStr] = useState("");

  // Durabilidade Híbrida (KM e/ou Tempo)
  const [usaKm, setUsaKm] = useState(true);
  const [durabilidadeKmStr, setDurabilidadeKmStr] = useState("");

  const [usaTempo, setUsaTempo] = useState(false);
  const [periodicidadeTipo, setPeriodicidadeTipo] =
    useState<PeriodicidadeTipo>("ANUAL");
  const [diasPersonalizadosStr, setDiasPersonalizadosStr] = useState("45");

  // Histórico inicial da peça
  const [kmUltimaTrocaStr, setKmUltimaTrocaStr] = useState("");
  const [dataUltimaTrocaStr, setDataUltimaTrocaStr] = useState(() =>
    timestampParaDataBR(Date.now())
  );
  const [notificar, setNotificar] = useState(true);

  const [modalCatalogo, setModalCatalogo] = useState(false);
  const [salvando, setSalvando] = useState(false);

  // Inicializa defaults ou carrega item para edição
  useEffect(() => {
    if (!veiculoAtivo) return;

    if (!id) {
      setKmUltimaTrocaStr(String(veiculoAtivo.hodometroAtual));
      return;
    }

    db.select()
      .from(itensCusto)
      .where(eq(itensCusto.id, id))
      .then((rows) => {
        const item = rows[0];
        if (!item) return;
        setNome(item.nome);
        setCategoria(item.categoria as CategoriaCusto);
        setValorStr(String(item.valorAtual));

        if (item.durabilidadeKm && item.durabilidadeKm > 0) {
          setUsaKm(true);
          setDurabilidadeKmStr(String(item.durabilidadeKm));
        } else {
          setUsaKm(false);
          setDurabilidadeKmStr("");
        }

        if (item.durabilidadeDias && item.durabilidadeDias > 0) {
          setUsaTempo(true);
          setPeriodicidadeTipo(
            (item.periodicidadeTipo as PeriodicidadeTipo) || "PERSONALIZADO_DIAS"
          );
          setDiasPersonalizadosStr(String(item.durabilidadeDias));
        } else {
          setUsaTempo(false);
        }

        setKmUltimaTrocaStr(String(item.kmUltimaTroca));
        setDataUltimaTrocaStr(timestampParaDataBR(item.dataUltimaTroca));
        setNotificar(item.notificar === 1);
      });
  }, [id, veiculoAtivo]);

  if (!veiculoAtivo) {
    return null;
  }

  function aplicarItemCatalogo(item: ItemCatalogo) {
    setNome(item.nome);
    setCategoria(item.categoria);

    if (item.sugestaoDurabilidadeKm) {
      setUsaKm(true);
      setDurabilidadeKmStr(String(item.sugestaoDurabilidadeKm));
    } else {
      setUsaKm(false);
      setDurabilidadeKmStr("");
    }

    if (item.sugestaoDurabilidadeDias) {
      setUsaTempo(true);
      setPeriodicidadeTipo(item.sugestaoPeriodicidade || "ANUAL");
      setDiasPersonalizadosStr(String(item.sugestaoDurabilidadeDias));
    } else {
      setUsaTempo(false);
    }

    setModalCatalogo(false);
  }

  function abrirPesquisaExterna() {
    const termoPeca = nome.trim() || "peças manutenção";
    const query = `${termoPeca} ${veiculoAtivo?.marca} ${veiculoAtivo?.modelo} ${veiculoAtivo?.ano} preço durabilidade`;
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    Linking.openURL(url).catch(() =>
      Alert.alert("Erro", "Não foi possível abrir o navegador.")
    );
  }

  async function handleSalvar() {
    if (salvando || !veiculoAtivo) return;

    const nomeLimpo = nome.trim();
    const valorNum = parseFloat(valorStr.replace(",", "."));
    const kmDurNum = usaKm
      ? parseInt(durabilidadeKmStr.replace(/\D/g, ""), 10)
      : null;
    const diasPersNum = parseInt(diasPersonalizadosStr.replace(/\D/g, ""), 10);
    const diasDurNum = usaTempo
      ? converterPeriodicidadeParaDias(periodicidadeTipo, diasPersNum)
      : null;

    const kmTrocaNum = parseInt(kmUltimaTrocaStr.replace(/\D/g, ""), 10);
    const dataTrocaTs = dataBRParaTimestamp(dataUltimaTrocaStr);

    if (!nomeLimpo) {
      Alert.alert("Nome obrigatório", "Informe o nome da peça ou despesa.");
      return;
    }

    if (isNaN(valorNum) || valorNum <= 0) {
      Alert.alert("Valor inválido", "Informe um valor maior que zero.");
      return;
    }

    if (!usaKm && !usaTempo) {
      Alert.alert(
        "Durabilidade obrigatória",
        "Ative pelo menos um critério de durabilidade (KM ou Tempo)."
      );
      return;
    }

    if (usaKm && (!kmDurNum || isNaN(kmDurNum) || kmDurNum <= 0)) {
      Alert.alert(
        "Durabilidade em KM inválida",
        "Informe uma quilometragem maior que zero."
      );
      return;
    }

    if (usaTempo && (!diasDurNum || diasDurNum <= 0)) {
      Alert.alert(
        "Periodicidade inválida",
        "Informe uma quantidade de dias maior que zero."
      );
      return;
    }

    if (isNaN(kmTrocaNum) || kmTrocaNum < 0) {
      Alert.alert(
        "Hodômetro inválido",
        "Informe o hodômetro da última troca (0 ou maior)."
      );
      return;
    }

    if (!dataTrocaTs) {
      Alert.alert(
        "Data inválida",
        "Informe a data no formato DD/MM/AAAA (não pode ser futura)."
      );
      return;
    }

    setSalvando(true);
    try {
      if (editando && id) {
        await db
          .update(itensCusto)
          .set({
            nome: nomeLimpo,
            categoria,
            valorAtual: valorNum,
            durabilidadeKm: kmDurNum,
            periodicidadeTipo: usaTempo ? periodicidadeTipo : null,
            durabilidadeDias: diasDurNum,
            kmUltimaTroca: kmTrocaNum,
            dataUltimaTroca: dataTrocaTs,
            notificar: notificar ? 1 : 0,
          })
          .where(eq(itensCusto.id, id));
      } else {
        await db.insert(itensCusto).values({
          id: Crypto.randomUUID(),
          veiculoId: veiculoAtivo.id,
          nome: nomeLimpo,
          categoria,
          valorAtual: valorNum,
          durabilidadeKm: kmDurNum,
          periodicidadeTipo: usaTempo ? periodicidadeTipo : null,
          durabilidadeDias: diasDurNum,
          kmUltimaTroca: kmTrocaNum,
          dataUltimaTroca: dataTrocaTs,
          notificar: notificar ? 1 : 0,
          origemDado: "MANUAL",
        });
      }

      router.replace("/custos");
    } catch (err) {
      console.error("Erro ao salvar custo:", err);
      Alert.alert("Erro", "Não foi possível salvar o item.");
    } finally {
      setSalvando(false);
    }
  }

  const itensCatalogoFiltrados = CATALOGO_MESTRE.filter((item) =>
    item.aplicavelA.includes(veiculoAtivo.tipo as "CARRO" | "MOTO" | "CAMINHAO")
  );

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
          {editando ? "Editar Item" : "Novo Item de Custo"}
        </Text>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Atalho Catálogo Mestre + Pesquisa Google */}
        <View className="flex-row gap-2.5 mb-4">
          <Pressable
            onPress={() => setModalCatalogo(true)}
            className="flex-1 bg-surface border border-border rounded-md p-3 flex-row items-center justify-center"
          >
            <BookOpen size={16} color="#0EA5E9" />
            <Text className="text-xs font-semibold text-text-high ml-1.5">
              Escolher do Catálogo
            </Text>
          </Pressable>

          <Pressable
            onPress={abrirPesquisaExterna}
            className="flex-1 bg-primary-10 border border-primary/30 rounded-md p-3 flex-row items-center justify-center"
          >
            <ExternalLink size={16} color="#0EA5E9" />
            <Text className="text-xs font-semibold text-primary ml-1.5">
              Pesquisar Preço
            </Text>
          </Pressable>
        </View>

        {/* Dados Básicos */}
        <View className="bg-surface border border-border rounded-md p-4 gap-3.5 mb-4">
          <View>
            <Text className="text-xs text-text-low mb-1">
              Nome da Peça ou Despesa *
            </Text>
            <TextInput
              value={nome}
              onChangeText={setNome}
              placeholder="Ex.: Óleo do Motor, IPVA, Seguro, Combustível..."
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>

          <View>
            <Text className="text-xs text-text-low mb-1.5">Categoria *</Text>
            <View className="flex-row flex-wrap gap-2">
              {CATEGORIAS.map((cat) => {
                const ativo = categoria === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategoria(cat)}
                    className={`px-3 py-2 rounded-full border ${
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

          <View>
            <Text className="text-xs text-text-low mb-1">
              Valor Atual / Custo de Reposição (R$) *
            </Text>
            <TextInput
              value={valorStr}
              onChangeText={setValorStr}
              keyboardType="numeric"
              placeholder="Ex.: 280.00"
              placeholderTextColor="#94A3B8"
              className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
            />
          </View>
        </View>

        {/* Durabilidade Híbrida (KM + Tempo) */}
        <Text className="text-caption font-semibold text-text-high mb-2">
          Critério de Durabilidade (KM e/ou Tempo)
        </Text>
        <View className="bg-surface border border-border rounded-md p-4 gap-4 mb-4">
          {/* Bloco KM */}
          <View>
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-semibold text-text-high">
                Durabilidade por Quilometragem
              </Text>
              <Switch
                value={usaKm}
                onValueChange={setUsaKm}
                trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
              />
            </View>
            {usaKm && (
              <TextInput
                value={durabilidadeKmStr}
                onChangeText={setDurabilidadeKmStr}
                keyboardType="number-pad"
                placeholder="Ex.: 10000 (km)"
                placeholderTextColor="#94A3B8"
                className="mt-2 border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
              />
            )}
          </View>

          <View className="h-[1px] bg-border" />

          {/* Bloco Tempo */}
          <View>
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-semibold text-text-high">
                Durabilidade por Tempo / Ciclo
              </Text>
              <Switch
                value={usaTempo}
                onValueChange={setUsaTempo}
                trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
              />
            </View>

            {usaTempo && (
              <View className="mt-2.5 gap-2">
                <View className="flex-row flex-wrap gap-2">
                  {PERIODICIDADES_OPCOES.map((op) => {
                    const ativo = periodicidadeTipo === op.tipo;
                    return (
                      <Pressable
                        key={op.tipo}
                        onPress={() => setPeriodicidadeTipo(op.tipo)}
                        className={`px-3 py-2 rounded-sm border ${
                          ativo
                            ? "bg-primary-10 border-primary"
                            : "bg-background border-border"
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            ativo ? "text-primary" : "text-text-low"
                          }`}
                        >
                          {op.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {periodicidadeTipo === "PERSONALIZADO_DIAS" && (
                  <View className="mt-1">
                    <Text className="text-xs text-text-low mb-1">
                      Quantidade exata de dias:
                    </Text>
                    <TextInput
                      value={diasPersonalizadosStr}
                      onChangeText={setDiasPersonalizadosStr}
                      keyboardType="number-pad"
                      placeholder="Ex.: 45"
                      placeholderTextColor="#94A3B8"
                      className="border border-border rounded-sm px-3.5 py-2.5 bg-background text-base text-text-high"
                    />
                  </View>
                )}
              </View>
            )}
          </View>

          {usaKm && usaTempo && (
            <View className="bg-primary-10 border border-primary/30 rounded-sm p-3 flex-row items-start">
              <Info size={16} color="#0EA5E9" />
              <Text className="text-xs text-text-high ml-2 flex-1">
                Regra híbrida ativa: o WiseKM acompanhará quilometragem e calendário simultaneamente, considerando o que vencer primeiro.
              </Text>
            </View>
          )}
        </View>

        {/* Última Troca & Notificações */}
        <Text className="text-caption font-semibold text-text-high mb-2">
          Ponto de Partida (Última Troca / Pagamento)
        </Text>
        <View className="bg-surface border border-border rounded-md p-4 gap-3.5 mb-6">
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Text className="text-xs text-text-low mb-1">
                KM na Última Troca
              </Text>
              <TextInput
                value={kmUltimaTrocaStr}
                onChangeText={setKmUltimaTrocaStr}
                keyboardType="number-pad"
                className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
              />
            </View>
            <View className="flex-1">
              <Text className="text-xs text-text-low mb-1">
                Data (DD/MM/AAAA)
              </Text>
              <TextInput
                value={dataUltimaTrocaStr}
                onChangeText={setDataUltimaTrocaStr}
                placeholder="DD/MM/AAAA"
                placeholderTextColor="#94A3B8"
                className="border border-border rounded-sm px-3.5 py-3 bg-background text-base text-text-high"
              />
            </View>
          </View>

          <View className="flex-row items-center justify-between pt-2 border-t border-border">
            <View className="flex-1 pr-3">
              <Text className="text-caption font-semibold text-text-high">
                Alertas Preventivos
              </Text>
              <Text className="text-xs text-text-low">
                Notificar quando esta peça se aproximar do vencimento
              </Text>
            </View>
            <Switch
              value={notificar}
              onValueChange={setNotificar}
              trackColor={{ true: "#0EA5E9", false: "#CBD5E1" }}
            />
          </View>
        </View>

        <Pressable
          onPress={handleSalvar}
          disabled={salvando}
          className="bg-primary py-4 rounded-full items-center"
        >
          <Text className="text-base font-bold text-white">
            {salvando
              ? "Salvando..."
              : editando
              ? "Salvar Alterações"
              : "Adicionar Item ao Veículo"}
          </Text>
        </Pressable>
      </ScrollView>

      {/* Modal Catálogo Mestre */}
      <Modal
        visible={modalCatalogo}
        animationType="slide"
        onRequestClose={() => setModalCatalogo(false)}
      >
        <SafeAreaView className="flex-1 bg-background">
          <View className="flex-row items-center justify-between px-4 py-3 bg-surface border-b border-border">
            <Text className="text-heading-2 text-text-high">
              Catálogo Mestre ({veiculoAtivo.tipo})
            </Text>
            <Pressable
              onPress={() => setModalCatalogo(false)}
              className="px-3 py-1.5 rounded-full bg-background"
            >
              <Text className="text-caption font-semibold text-text-low">
                Fechar
              </Text>
            </Pressable>
          </View>

          <ScrollView className="flex-1 px-4">
            {itensCatalogoFiltrados.map((item) => (
              <Pressable
                key={item.idItem}
                onPress={() => aplicarItemCatalogo(item)}
                className="py-3.5 border-b border-border"
              >
                <Text className="text-xs font-semibold text-primary">
                  {formatarNomeCategoria(item.categoria)}
                </Text>
                <Text className="text-base font-semibold text-text-high">
                  {item.nome}
                </Text>
                <Text className="text-xs text-text-low mt-0.5">
                  Sugestão:{" "}
                  {[
                    item.sugestaoDurabilidadeKm
                      ? `${item.sugestaoDurabilidadeKm.toLocaleString("pt-BR")} km`
                      : null,
                    item.sugestaoDurabilidadeDias
                      ? `${item.sugestaoDurabilidadeDias} dias`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" ou ")}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}