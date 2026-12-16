import { useFocusEffect, useRouter } from "expo-router";
import {
    ArrowLeft,
    CheckCircle2,
    Database,
    Download,
    FileArchive,
    FolderDown,
    HardDrive,
    RefreshCw,
    ShieldCheck,
    Upload,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useVeiculo } from "../../contexts/VeiculoContext";
import {
    aplicarRestauracaoBackup,
    exportarBackupCompleto,
    obterResumoDadosLocais,
    PacoteBackupWiseKM,
    ResumoDadosLocais,
    salvarBackupNaPastaDoDispositivo,
    selecionarELerArquivoBackup,
} from "../../services/backupService";

function formatarDataHoraBR(ts: number): string {
  const d = new Date(ts);
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const ano = d.getFullYear();
  const hora = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dia}/${mes}/${ano} às ${hora}:${min}`;
}

export default function BackupConfiguracoesScreen() {
  const router = useRouter();
  const { recarregarVeiculos } = useVeiculo();

  const [resumoLocal, setResumoLocal] = useState<ResumoDadosLocais>({
    veiculos: 0,
    itensCusto: 0,
    manutencoes: 0,
    registrosDiario: 0,
    movimentacoesCofrinho: 0,
    fotosArmazenadas: 0,
  });

  const [exportando, setExportando] = useState(false);
  const [salvandoPasta, setSalvandoPasta] = useState(false);
  const [lendoArquivo, setLendoArquivo] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const [pacoteParaRestaurar, setPacoteParaRestaurar] =
    useState<PacoteBackupWiseKM | null>(null);

  const carregarResumo = useCallback(async () => {
    const info = await obterResumoDadosLocais();
    setResumoLocal(info);
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarResumo();
    }, [carregarResumo])
  );

  async function handleExportarCompartilhar() {
    if (exportando) return;
    setExportando(true);
    try {
      await exportarBackupCompleto();
    } catch (err) {
      console.error("Erro ao exportar backup:", err);
      Alert.alert(
        "Erro ao exportar",
        "Não foi possível gerar o arquivo de backup neste dispositivo."
      );
    } finally {
      setExportando(false);
    }
  }

  async function handleSalvarNaPasta() {
    if (salvandoPasta) return;
    setSalvandoPasta(true);
    try {
      const pacote = await salvarBackupNaPastaDoDispositivo();
      if (pacote) {
        Alert.alert(
          "Backup salvo na pasta!",
          `Arquivo salvo com ${pacote.estatisticas.veiculos} veículo(s), ${pacote.estatisticas.manutencoes} manutenção(ões) e ${pacote.estatisticas.fotosAnexadas} foto(s).`
        );
      }
    } catch (err) {
      console.error("Erro ao salvar na pasta:", err);
      Alert.alert(
        "Erro ao salvar",
        "Não foi possível gravar o backup na pasta escolhida."
      );
    } finally {
      setSalvandoPasta(false);
    }
  }

  async function handleEscolherArquivoRestauracao() {
    if (lendoArquivo) return;
    setLendoArquivo(true);
    try {
      const pacote = await selecionarELerArquivoBackup();
      if (pacote) {
        setPacoteParaRestaurar(pacote);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Falha ao ler o arquivo selecionado.";
      Alert.alert("Arquivo inválido", msg);
    } finally {
      setLendoArquivo(false);
    }
  }

  async function executarRestauracao(substituirTudo: boolean) {
    if (!pacoteParaRestaurar || restaurando) return;
    setRestaurando(true);
    try {
      await aplicarRestauracaoBackup(pacoteParaRestaurar, substituirTudo);
      setPacoteParaRestaurar(null);
      await recarregarVeiculos();
      await carregarResumo();

      Alert.alert(
        "Restauração concluída",
        "Todos os veículos, peças, históricos e comprovantes foram restaurados com sucesso!"
      );
    } catch (err) {
      console.error("Erro ao restaurar backup:", err);
      Alert.alert(
        "Erro na restauração",
        "Ocorreu uma falha ao gravar os dados restaurados."
      );
    } finally {
      setRestaurando(false);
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
        <View className="items-center">
          <Text className="text-heading-2 text-text-high">
            Backup & Dados Locais
          </Text>
          <Text className="text-xs text-text-low">WiseKM Mobile 2.0</Text>
        </View>
        <View className="w-10" />
      </View>

      <ScrollView
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Banner Offline-First */}
        <View className="bg-primary-10 border border-primary/30 rounded-md p-4 mb-4 flex-row items-start">
          <ShieldCheck size={22} color="#0EA5E9" />
          <View className="ml-3 flex-1">
            <Text className="text-caption font-bold text-text-high">
              Armazenamento 100% Local & Privado
            </Text>
            <Text className="text-xs text-text-low mt-0.5">
              Seus veículos, custos e fotos ficam salvos exclusivamente neste aparelho. Exporte um backup antes de trocar de celular ou formatar.
            </Text>
          </View>
        </View>

        {/* Inventário do Banco Local */}
        <Text className="text-caption font-semibold text-text-high mb-2">
          Inventário Atual no Dispositivo
        </Text>
        <View className="bg-surface border border-border rounded-md p-4 mb-5">
          <View className="flex-row flex-wrap gap-y-3">
            <View className="w-1/3">
              <Text className="text-[11px] text-text-low">Veículos</Text>
              <Text className="text-heading-2 text-text-high">
                {resumoLocal.veiculos}
              </Text>
            </View>
            <View className="w-1/3">
              <Text className="text-[11px] text-text-low">Peças/Custos</Text>
              <Text className="text-heading-2 text-text-high">
                {resumoLocal.itensCusto}
              </Text>
            </View>
            <View className="w-1/3">
              <Text className="text-[11px] text-text-low">Manutenções</Text>
              <Text className="text-heading-2 text-text-high">
                {resumoLocal.manutencoes}
              </Text>
            </View>
            <View className="w-1/3">
              <Text className="text-[11px] text-text-low">Diário KM</Text>
              <Text className="text-heading-2 text-text-high">
                {resumoLocal.registrosDiario}
              </Text>
            </View>
            <View className="w-1/3">
              <Text className="text-[11px] text-text-low">Cofrinho</Text>
              <Text className="text-heading-2 text-text-high">
                {resumoLocal.movimentacoesCofrinho}
              </Text>
            </View>
            <View className="w-1/3">
              <Text className="text-[11px] text-text-low">Fotos Salvas</Text>
              <Text className="text-heading-2 text-primary">
                {resumoLocal.fotosArmazenadas}
              </Text>
            </View>
          </View>
        </View>

        {/* Card Exportar Backup */}
        <View className="bg-surface border border-border rounded-md p-5 mb-4">
          <View className="flex-row items-center mb-2">
            <View className="w-10 h-10 rounded-full bg-primary-10 items-center justify-center mr-3">
              <Upload size={20} color="#0EA5E9" />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-text-high">
                Exportar Backup Completo
              </Text>
              <Text className="text-xs text-text-low">
                Gera um arquivo (.wisekm.json) com banco e fotos
              </Text>
            </View>
          </View>

          <Text className="text-xs text-text-low mb-4">
            Salve diretamente na pasta Downloads do celular ou envie para o Google Drive, WhatsApp ou e-mail.
          </Text>

          <View className="gap-2.5">
            {Platform.OS === "android" && (
              <Pressable
                onPress={handleSalvarNaPasta}
                disabled={salvandoPasta}
                className="bg-primary py-3.5 px-5 rounded-full flex-row items-center justify-center"
              >
                {salvandoPasta ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <FolderDown size={18} color="#FFFFFF" />
                )}
                <Text className="text-caption font-bold text-white ml-2">
                  {salvandoPasta
                    ? "Salvando na Pasta..."
                    : "Salvar na Pasta do Celular (Downloads)"}
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={handleExportarCompartilhar}
              disabled={exportando}
              className={`py-3.5 px-5 rounded-full flex-row items-center justify-center ${
                Platform.OS === "android"
                  ? "bg-primary-10 border border-primary/30"
                  : "bg-primary"
              }`}
            >
              {exportando ? (
                <ActivityIndicator
                  size="small"
                  color={Platform.OS === "android" ? "#0EA5E9" : "#FFFFFF"}
                />
              ) : (
                <FileArchive
                  size={18}
                  color={Platform.OS === "android" ? "#0EA5E9" : "#FFFFFF"}
                />
              )}
              <Text
                className={`text-caption font-bold ml-2 ${
                  Platform.OS === "android" ? "text-primary" : "text-white"
                }`}
              >
                {exportando
                  ? "Empacotando Dados e Fotos..."
                  : "Compartilhar (Google Drive / WhatsApp)"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Card Restaurar Backup */}
        <View className="bg-surface border border-border rounded-md p-5 mb-5">
          <View className="flex-row items-center mb-2">
            <View className="w-10 h-10 rounded-full bg-success/10 items-center justify-center mr-3">
              <Download size={20} color="#22C55E" />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-text-high">
                Restaurar Backup
              </Text>
              <Text className="text-xs text-text-low">
                Importa veículos, históricos e comprovantes
              </Text>
            </View>
          </View>

          <Text className="text-xs text-text-low mb-4">
            Selecione um arquivo `.wisekm.json` ou `.wisekm` salvo no celular ou no Google Drive.
          </Text>

          <Pressable
            onPress={handleEscolherArquivoRestauracao}
            disabled={lendoArquivo}
            className="bg-background border border-border py-3.5 px-5 rounded-full flex-row items-center justify-center"
          >
            {lendoArquivo ? (
              <ActivityIndicator size="small" color="#0F172A" />
            ) : (
              <Database size={18} color="#0F172A" />
            )}
            <Text className="text-caption font-bold text-text-high ml-2">
              {lendoArquivo
                ? "Lendo Arquivo..."
                : "Selecionar Arquivo de Backup"}
            </Text>
          </Pressable>
        </View>

        {/* Informações Técnicas */}
        <View className="bg-surface border border-border rounded-md p-4 gap-2">
          <View className="flex-row items-center">
            <HardDrive size={15} color="#64748B" />
            <Text className="text-xs font-semibold text-text-high ml-2">
              Especificações do Sistema
            </Text>
          </View>
          <Text className="text-xs text-text-low">
            • Motor de Persistência: SQLite Local (Drizzle ORM) + FileSystem
          </Text>
          <Text className="text-xs text-text-low">
            • Tabela FIPE: Consulta online com cache local offline automático
          </Text>
          <Text className="text-xs text-text-low">
            • Versão do Schema de Backup: v2.0.0
          </Text>
        </View>
      </ScrollView>

      {/* Modal de Confirmação da Restauração */}
      <Modal
        visible={pacoteParaRestaurar !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!restaurando) {
            setPacoteParaRestaurar(null);
          }
        }}
      >
        <View className="flex-1 bg-black/50 justify-center px-5">
          <View className="bg-surface rounded-md p-5">
            <View className="flex-row items-center mb-2">
              <CheckCircle2 size={22} color="#22C55E" />
              <Text className="text-heading-2 text-text-high ml-2">
                Backup Validado
              </Text>
            </View>

            {pacoteParaRestaurar && (
              <>
                <Text className="text-xs text-text-low mb-3">
                  Gerado em {formatarDataHoraBR(pacoteParaRestaurar.geradoEm)} •
                  Versão {pacoteParaRestaurar.versao}
                </Text>

                <View className="bg-background border border-border rounded-sm p-3 mb-4 gap-1">
                  <Text className="text-xs text-text-high">
                    • Veículos:{" "}
                    <Text className="font-bold">
                      {pacoteParaRestaurar.estatisticas.veiculos}
                    </Text>
                  </Text>
                  <Text className="text-xs text-text-high">
                    • Peças e Custos:{" "}
                    <Text className="font-bold">
                      {pacoteParaRestaurar.estatisticas.itensCusto}
                    </Text>
                  </Text>
                  <Text className="text-xs text-text-high">
                    • Manutenções:{" "}
                    <Text className="font-bold">
                      {pacoteParaRestaurar.estatisticas.manutencoes}
                    </Text>
                  </Text>
                  <Text className="text-xs text-text-high">
                    • Registros do Diário:{" "}
                    <Text className="font-bold">
                      {pacoteParaRestaurar.estatisticas.registrosDiario}
                    </Text>
                  </Text>
                  <Text className="text-xs text-text-high">
                    • Fotos Anexadas:{" "}
                    <Text className="font-bold">
                      {pacoteParaRestaurar.estatisticas.fotosAnexadas}
                    </Text>
                  </Text>
                </View>

                <Text className="text-xs text-text-low mb-4">
                  Como deseja aplicar este backup neste dispositivo?
                </Text>

                <View className="gap-2.5">
                  <Pressable
                    onPress={() => executarRestauracao(true)}
                    disabled={restaurando}
                    className="bg-primary py-3.5 rounded-full flex-row items-center justify-center"
                  >
                    <RefreshCw size={15} color="#FFFFFF" />
                    <Text className="text-xs font-bold text-white ml-1.5">
                      {restaurando
                        ? "Restaurando..."
                        : "Substituir Tudo (Restauração Limpa)"}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => executarRestauracao(false)}
                    disabled={restaurando}
                    className="bg-primary-10 border border-primary/30 py-3.5 rounded-full items-center"
                  >
                    <Text className="text-xs font-bold text-primary">
                      Mesclar com os Dados Atuais
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setPacoteParaRestaurar(null)}
                    disabled={restaurando}
                    className="py-2.5 rounded-full items-center"
                  >
                    <Text className="text-xs font-semibold text-text-low">
                      Cancelar
                    </Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
