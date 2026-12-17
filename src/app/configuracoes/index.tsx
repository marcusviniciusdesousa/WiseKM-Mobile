import * as FileSystem from "expo-file-system/legacy";
import { Href, useFocusEffect, useRouter } from "expo-router";
import {
    ArrowLeft,
    ChevronRight,
    Database,
    Moon,
    Smartphone,
    Sun,
    Trash2,
} from "lucide-react-native";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useConfirm } from "../../components/ConfirmProvider";
import { FadeInView, ScalePressable } from "../../components/Motion";
import { useToast } from "../../components/ToastProvider";
import { ModoTema, useTheme } from "../../contexts/ThemeContext";
import { useVeiculo } from "../../contexts/VeiculoContext";
import { expoDb } from "../../db/client";
import {
    obterResumoDadosLocais,
    ResumoDadosLocais,
} from "../../services/backupService";

const PASTA_FOTOS = `${FileSystem.documentDirectory}wisekm_fotos/`;

export default function ConfiguracoesScreen() {
  const router = useRouter();
  const { modoTema, setModoTema, colors } = useTheme();
  const { toast } = useToast();
  const { confirmar } = useConfirm();
  const { recarregarVeiculos } = useVeiculo();

  const [resumo, setResumo] = useState<ResumoDadosLocais>({
    veiculos: 0,
    itensCusto: 0,
    manutencoes: 0,
    registrosDiario: 0,
    movimentacoesCofrinho: 0,
    fotosArmazenadas: 0,
  });

  const carregarResumo = useCallback(async () => {
    const info = await obterResumoDadosLocais();
    setResumo(info);
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregarResumo();
    }, [carregarResumo])
  );

  function selecionarTema(novoModo: ModoTema, label: string) {
    setModoTema(novoModo);
    toast.sucesso("Tema atualizado", `Aparência definida para: ${label}`);
  }

  function solicitarExclusaoTotal() {
    confirmar({
      titulo: "Excluir todos os dados?",
      mensagem:
        "Esta ação não pode ser desfeita. O aplicativo voltará ao estado inicial.",
      detalhes: [
        `${resumo.veiculos} veículo(s) cadastrado(s)`,
        `${resumo.itensCusto} peça(s) e custo(s)`,
        `${resumo.manutencoes} manutenção(ões) e ${resumo.fotosArmazenadas} foto(s)`,
      ],
      textoConfirmar: "Apagar tudo",
      textoCancelar: "Cancelar",
      variante: "danger",
      onConfirm: async () => {
        const tabelasParaLimpar = [
          "manutencoes",
          "historico_trocas",
          "movimentacoes_cofrinho",
          "registros_trabalho",
          "registros_rodagem",
          "diario_km",
          "itens_custo",
          "veiculos",
        ];

        for (const tabela of tabelasParaLimpar) {
          try {
            expoDb.runSync(`DELETE FROM ${tabela}`);
          } catch {
            // Ignora tabela opcional inexistente
          }
        }

        await FileSystem.deleteAsync(PASTA_FOTOS, { idempotent: true }).catch(
          () => {}
        );

        await recarregarVeiculos();
        await carregarResumo();

        toast.sucesso(
          "Dados apagados",
          "Todos os veículos, custos e históricos foram removidos."
        );
      },
    });
  }

  const opcoesTema: {
    id: ModoTema;
    titulo: string;
    descricao: string;
    icone: React.ReactNode;
  }[] = [
    {
      id: "sistema",
      titulo: "Automático (Sistema)",
      descricao: "Acompanha o tema claro ou escuro do celular",
      icone: (
        <Smartphone
          size={20}
          color={modoTema === "sistema" ? colors.primary : colors.textLow}
        />
      ),
    },
    {
      id: "claro",
      titulo: "Tema Claro",
      descricao: "Fundo claro de alto contraste para uso diurno",
      icone: (
        <Sun
          size={20}
          color={modoTema === "claro" ? colors.primary : colors.textLow}
        />
      ),
    },
    {
      id: "escuro",
      titulo: "Tema Escuro",
      descricao: "Fundo escuro confortável para uso noturno",
      icone: (
        <Moon
          size={20}
          color={modoTema === "escuro" ? colors.primary : colors.textLow}
        />
      ),
    },
  ];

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
        <Text style={[styles.headerTitle, { color: colors.textHigh }]}>
          Configurações
        </Text>
        <View style={{ width: 42 }} />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <FadeInView delay={30}>
          <Text style={[styles.sectionLabel, { color: colors.textLow }]}>
            Aparência do Aplicativo
          </Text>
          <View
            style={[
              styles.cardList,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {opcoesTema.map((opcao) => {
              const selecionado = modoTema === opcao.id;
              return (
                <ScalePressable
                  key={opcao.id}
                  scaleTo={0.985}
                  onPress={() => selecionarTema(opcao.id, opcao.titulo)}
                  style={[
                    styles.temaOption,
                    {
                      backgroundColor: selecionado
                        ? colors.primarySoft
                        : "transparent",
                      borderColor: selecionado ? colors.primary : "transparent",
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.iconWrap,
                      {
                        backgroundColor: selecionado
                          ? colors.surface
                          : colors.surfaceAlt,
                      },
                    ]}
                  >
                    {opcao.icone}
                  </View>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text
                      style={[styles.optionTitle, { color: colors.textHigh }]}
                    >
                      {opcao.titulo}
                    </Text>
                    <Text
                      style={[styles.optionSub, { color: colors.textLow }]}
                    >
                      {opcao.descricao}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radioOuter,
                      {
                        borderColor: selecionado
                          ? colors.primary
                          : colors.border,
                      },
                    ]}
                  >
                    {selecionado && (
                      <View
                        style={[
                          styles.radioInner,
                          { backgroundColor: colors.primary },
                        ]}
                      />
                    )}
                  </View>
                </ScalePressable>
              );
            })}
          </View>
        </FadeInView>

        <FadeInView delay={90}>
          <Text style={[styles.sectionLabel, { color: colors.textLow }]}>
            Armazenamento & Backup
          </Text>
          <ScalePressable
            onPress={() => router.push("/configuracoes/backup" as Href)}
            style={[
              styles.backupCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.bigIconWrap,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Database size={21} color={colors.primary} />
            </View>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={[styles.optionTitle, { color: colors.textHigh }]}>
                Backup & Restauração
              </Text>
              <Text style={[styles.optionSub, { color: colors.textLow }]}>
                {resumo.veiculos} veículo(s) • {resumo.manutencoes}{" "}
                manutenção(ões) • {resumo.fotosArmazenadas} foto(s)
              </Text>
            </View>
            <ChevronRight size={20} color={colors.textLow} />
          </ScalePressable>
        </FadeInView>

        <FadeInView delay={150}>
          <Text style={[styles.sectionLabel, { color: colors.danger }]}>
            Zona de Perigo
          </Text>
          <View
            style={[
              styles.dangerCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.danger,
              },
            ]}
          >
            <View style={{ flexDirection: "row", marginBottom: 16 }}>
              <View
                style={[
                  styles.bigIconWrap,
                  { backgroundColor: colors.dangerSoft },
                ]}
              >
                <Trash2 size={21} color={colors.danger} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.optionTitle, { color: colors.textHigh }]}>
                  Excluir Todos os Dados Salvos
                </Text>
                <Text style={[styles.optionSub, { color: colors.textLow }]}>
                  Apaga permanentemente todos os veículos, peças, manutenções, comprovantes fotográficos e registros do diário.
                </Text>
              </View>
            </View>

            <ScalePressable
              onPress={solicitarExclusaoTotal}
              style={[styles.dangerBtn, { backgroundColor: colors.danger }]}
            >
              <Trash2 size={17} color="#FFFFFF" />
              <Text style={styles.dangerBtnText}>Apagar Todos os Dados</Text>
            </ScalePressable>
          </View>
        </FadeInView>
      </ScrollView>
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
    fontSize: 18,
    fontWeight: "700",
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.9,
    textTransform: "uppercase",
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  cardList: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 8,
    gap: 6,
    marginBottom: 22,
  },
  temaOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  bigIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  optionTitle: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  optionSub: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  backupCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    marginBottom: 22,
  },
  dangerCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
  },
  dangerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    borderRadius: 999,
    gap: 8,
  },
  dangerBtnText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
