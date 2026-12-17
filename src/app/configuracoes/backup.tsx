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
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FadeInView, ScalePressable } from "../../components/Motion";
import { useToast } from "../../components/ToastProvider";
import { useTheme } from "../../contexts/ThemeContext";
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
  const { colors, isDark } = useTheme();
  const { toast } = useToast();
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
      toast.erro(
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
        toast.sucesso(
          "Backup salvo na pasta!",
          `${pacote.estatisticas.veiculos} veículo(s) e ${pacote.estatisticas.manutencoes} manutenção(ões) exportados.`
        );
      }
    } catch (err) {
      console.error("Erro ao salvar na pasta:", err);
      toast.erro(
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
      toast.erro("Arquivo inválido", msg);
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

      toast.sucesso(
        "Restauração concluída",
        "Veículos, históricos e comprovantes restaurados!"
      );
    } catch (err) {
      console.error("Erro ao restaurar backup:", err);
      toast.erro(
        "Erro na restauração",
        "Ocorreu uma falha ao gravar os dados restaurados."
      );
    } finally {
      setRestaurando(false);
    }
  }

  return (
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
        <ScalePressable
          onPress={() => router.back()}
          accessibilityLabel="Voltar"
          style={[
            styles.headerIconBtn,
            {
              backgroundColor: colors.surfaceAlt,
              borderColor: colors.border,
            },
          ]}
        >
          <ArrowLeft size={20} color={colors.textHigh} />
        </ScalePressable>
        <View style={{ alignItems: "center" }}>
          <Text style={[styles.headerTitle, { color: colors.textHigh }]}>
            Backup & Dados Locais
          </Text>
          <Text style={[styles.headerSub, { color: colors.textLow }]}>
            WiseKM Mobile 2.1
          </Text>
        </View>
        <View style={{ width: 42 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <FadeInView delay={20}>
          <View
            style={[
              styles.banner,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              },
            ]}
          >
            <ShieldCheck size={22} color={colors.primary} />
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={[styles.bannerTitle, { color: colors.textHigh }]}>
                Armazenamento 100% Local & Privado
              </Text>
              <Text style={[styles.bannerSub, { color: colors.textLow }]}>
                Seus veículos, custos e fotos ficam salvos apenas neste aparelho. Exporte um backup antes de trocar de celular ou formatar.
              </Text>
            </View>
          </View>
        </FadeInView>

        <FadeInView delay={60}>
          <Text style={[styles.sectionLabel, { color: colors.textLow }]}>
            Inventário Atual no Dispositivo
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
            <View style={styles.grid}>
              {[
                { label: "Veículos", val: resumoLocal.veiculos },
                { label: "Peças/Custos", val: resumoLocal.itensCusto },
                { label: "Manutenções", val: resumoLocal.manutencoes },
                { label: "Diário KM", val: resumoLocal.registrosDiario },
                { label: "Cofrinho", val: resumoLocal.movimentacoesCofrinho },
                {
                  label: "Fotos Salvas",
                  val: resumoLocal.fotosArmazenadas,
                  destaque: true,
                },
              ].map((item) => (
                <View key={item.label} style={{ width: "33.33%", marginBottom: 12 }}>
                  <Text style={{ fontSize: 12, color: colors.textLow }}>
                    {item.label}
                  </Text>
                  <Text
                    style={{
                      fontSize: 19,
                      fontWeight: "800",
                      color: item.destaque ? colors.primary : colors.textHigh,
                      marginTop: 2,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {item.val}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </FadeInView>

        <FadeInView delay={100}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <View
                style={[
                  styles.iconBadge,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Upload size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: colors.textHigh }]}>
                  Exportar Backup Completo
                </Text>
                <Text style={[styles.cardSub, { color: colors.textLow }]}>
                  Arquivo (.wisekm.json) com banco e fotos
                </Text>
              </View>
            </View>

            <Text style={[styles.bodyText, { color: colors.textLow }]}>
              Salve diretamente na pasta Downloads do celular ou compartilhe pelo Google Drive, WhatsApp ou e-mail.
            </Text>

            <View style={{ gap: 10 }}>
              {Platform.OS === "android" && (
                <ScalePressable
                  onPress={handleSalvarNaPasta}
                  disabled={salvandoPasta}
                  style={[
                    styles.pillBtn,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  {salvandoPasta ? (
                    <ActivityIndicator
                      size="small"
                      color={isDark ? "#090D16" : "#FFFFFF"}
                    />
                  ) : (
                    <FolderDown
                      size={18}
                      color={isDark ? "#090D16" : "#FFFFFF"}
                    />
                  )}
                  <Text
                    style={[
                      styles.pillText,
                      { color: isDark ? "#090D16" : "#FFFFFF" },
                    ]}
                  >
                    {salvandoPasta
                      ? "Salvando na Pasta..."
                      : "Salvar em Downloads"}
                  </Text>
                </ScalePressable>
              )}

              <ScalePressable
                onPress={handleExportarCompartilhar}
                disabled={exportando}
                style={[
                  styles.pillBtn,
                  Platform.OS === "android"
                    ? {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.primary,
                        borderWidth: 1,
                      }
                    : { backgroundColor: colors.primary },
                ]}
              >
                {exportando ? (
                  <ActivityIndicator
                    size="small"
                    color={
                      Platform.OS === "android"
                        ? colors.primary
                        : isDark
                        ? "#090D16"
                        : "#FFFFFF"
                    }
                  />
                ) : (
                  <FileArchive
                    size={18}
                    color={
                      Platform.OS === "android"
                        ? colors.primary
                        : isDark
                        ? "#090D16"
                        : "#FFFFFF"
                    }
                  />
                )}
                <Text
                  style={[
                    styles.pillText,
                    {
                      color:
                        Platform.OS === "android"
                          ? colors.primary
                          : isDark
                          ? "#090D16"
                          : "#FFFFFF",
                    },
                  ]}
                >
                  {exportando
                    ? "Empacotando..."
                    : "Compartilhar (Drive / WhatsApp)"}
                </Text>
              </ScalePressable>
            </View>
          </View>
        </FadeInView>

        <FadeInView delay={140}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <View
                style={[
                  styles.iconBadge,
                  { backgroundColor: colors.successSoft },
                ]}
              >
                <Download size={20} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: colors.textHigh }]}>
                  Restaurar Backup
                </Text>
                <Text style={[styles.cardSub, { color: colors.textLow }]}>
                  Importa veículos, históricos e comprovantes
                </Text>
              </View>
            </View>

            <Text style={[styles.bodyText, { color: colors.textLow }]}>
              Selecione um arquivo .wisekm.json ou .wisekm salvo no celular ou no Google Drive.
            </Text>

            <ScalePressable
              onPress={handleEscolherArquivoRestauracao}
              disabled={lendoArquivo}
              style={[
                styles.pillBtn,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              {lendoArquivo ? (
                <ActivityIndicator size="small" color={colors.textHigh} />
              ) : (
                <Database size={18} color={colors.textHigh} />
              )}
              <Text style={[styles.pillText, { color: colors.textHigh }]}>
                {lendoArquivo
                  ? "Lendo Arquivo..."
                  : "Selecionar Arquivo de Backup"}
              </Text>
            </ScalePressable>
          </View>
        </FadeInView>

        <FadeInView delay={180}>
          <View
            style={[
              styles.infoCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <HardDrive size={16} color={colors.textLow} />
              <Text style={{ fontSize: 13.5, fontWeight: "700", color: colors.textHigh }}>
                Especificações do Sistema
              </Text>
            </View>
            <Text style={{ fontSize: 13, color: colors.textLow }}>
              • Motor de Persistência: SQLite Local (Drizzle ORM) + FileSystem
            </Text>
            <Text style={{ fontSize: 13, color: colors.textLow }}>
              • Tabela FIPE: Consulta online com cache local offline automático
            </Text>
            <Text style={{ fontSize: 13, color: colors.textLow }}>
              • Versão do Schema de Backup: v2.1.0
            </Text>
          </View>
        </FadeInView>
      </ScrollView>

      <Modal
        visible={pacoteParaRestaurar !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!restaurando) setPacoteParaRestaurar(null);
        }}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => {
              if (!restaurando) setPacoteParaRestaurar(null);
            }}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.modalIconBadge,
                { backgroundColor: colors.successSoft },
              ]}
            >
              <CheckCircle2 size={24} color={colors.success} />
            </View>

            <Text style={[styles.modalTitle, { color: colors.textHigh }]}>
              Backup Validado
            </Text>

            {pacoteParaRestaurar && (
              <>
                <Text style={[styles.modalSub, { color: colors.textLow }]}>
                  Gerado em {formatarDataHoraBR(pacoteParaRestaurar.geradoEm)} •
                  Versão {pacoteParaRestaurar.versao}
                </Text>

                <View
                  style={[
                    styles.resumoBox,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 13.5, color: colors.textHigh }}>
                    • Veículos: <Text style={{ fontWeight: "700" }}>{pacoteParaRestaurar.estatisticas.veiculos}</Text>
                  </Text>
                  <Text style={{ fontSize: 13.5, color: colors.textHigh }}>
                    • Peças e Custos: <Text style={{ fontWeight: "700" }}>{pacoteParaRestaurar.estatisticas.itensCusto}</Text>
                  </Text>
                  <Text style={{ fontSize: 13.5, color: colors.textHigh }}>
                    • Manutenções: <Text style={{ fontWeight: "700" }}>{pacoteParaRestaurar.estatisticas.manutencoes}</Text>
                  </Text>
                  <Text style={{ fontSize: 13.5, color: colors.textHigh }}>
                    • Registros do Diário: <Text style={{ fontWeight: "700" }}>{pacoteParaRestaurar.estatisticas.registrosDiario}</Text>
                  </Text>
                  <Text style={{ fontSize: 13.5, color: colors.textHigh }}>
                    • Fotos Anexadas: <Text style={{ fontWeight: "700" }}>{pacoteParaRestaurar.estatisticas.fotosAnexadas}</Text>
                  </Text>
                </View>

                <View style={{ gap: 10 }}>
                  <ScalePressable
                    onPress={() => executarRestauracao(true)}
                    disabled={restaurando}
                    style={[
                      styles.pillBtn,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <RefreshCw
                      size={16}
                      color={isDark ? "#090D16" : "#FFFFFF"}
                    />
                    <Text
                      style={[
                        styles.pillText,
                        { color: isDark ? "#090D16" : "#FFFFFF" },
                      ]}
                    >
                      {restaurando
                        ? "Restaurando..."
                        : "Substituir Tudo (Limpa)"}
                    </Text>
                  </ScalePressable>

                  <ScalePressable
                    onPress={() => executarRestauracao(false)}
                    disabled={restaurando}
                    style={[
                      styles.pillBtn,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Text style={[styles.pillText, { color: colors.primary }]}>
                      Mesclar com os Dados Atuais
                    </Text>
                  </ScalePressable>

                  <Pressable
                    onPress={() => setPacoteParaRestaurar(null)}
                    disabled={restaurando}
                    style={{ alignItems: "center", paddingVertical: 10 }}
                  >
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: "600",
                        color: colors.textLow,
                      }}
                    >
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

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17.5,
    fontWeight: "700",
  },
  headerSub: {
    fontSize: 12,
    fontWeight: "500",
  },
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    marginBottom: 20,
  },
  bannerTitle: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  bannerSub: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.9,
    textTransform: "uppercase",
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    marginBottom: 16,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  cardSub: {
    fontSize: 12.5,
    marginTop: 1,
  },
  bodyText: {
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 15,
  },
  pillBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    borderRadius: 999,
    gap: 8,
  },
  pillText: {
    fontSize: 14,
    fontWeight: "700",
  },
  infoCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(2, 6, 23, 0.68)",
  },
  modalCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
  },
  modalIconBadge: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  modalSub: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  resumoBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 5,
    marginBottom: 18,
  },
});
