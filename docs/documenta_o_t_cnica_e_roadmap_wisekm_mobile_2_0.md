# WiseKM Mobile 2.0 — Especificação Técnica, Arquitetura e Roadmap

> **Propósito deste documento:** Fonte única da verdade (Single Source of Truth) para o desenvolvimento do aplicativo mobile **WiseKM 2.0** (Android & iOS), evoluído a partir do MVP Web desenvolvido como Trabalho de Graduação (FATEC Franca, 2026). Este guia consolida requisitos, modelagem de dados local-first, regras matemáticas e o plano de execução dividido em **8 etapas detalhadas**.

---

## 1. Visão Geral & Evolução do Produto (Web v1.0 $\rightarrow$ Mobile v2.0)

O **WiseKM Mobile 2.0** transforma o simulador web em um ecossistema completo de gestão financeira, manutenção preventiva e rentabilidade veicular **100% offline-first** (armazenamento local no dispositivo, sem dependência de servidores de autenticação ou limite de nuvem).

### 1.1 Legado Mantido e Adaptado da Versão Web
* **Integração Tabela FIPE (`fipe.ts`):** Consulta em cascata por tipo (`CARRO`, `MOTO`, `CAMINHAO`), marca, modelo e ano, obtendo código FIPE e valor venal de mercado, com fallback manual offline (RN003).
* **Catálogo Mestre (`catalogoCustos.ts`):** Base inicial de peças, fluidos, documentação e custos fixos filtráveis por tipo de veículo.
* **Atalho de Pesquisa Rápida:** Botão que abre o navegador nativo com query pré-montada (`[Peça] [Marca] [Modelo] [Ano] preço/durabilidade`).
* **Motor Paramétrico Base:** Diluição de custos variáveis por quilômetro e rateio temporal de custos fixos, incluindo simulação reversa por orçamento.
* **Identidade Visual:** Paleta (`#0EA5E9` Primary, `#F8FAFC` Background, `#FFFFFF` Surface, `#0F172A` Text High, `#64748B` Text Low, `#22C55E` Success, `#F59E0B` Warning, `#EF4444` Danger) portada para **NativeWind**.

### 1.2 O que foi Removido (Obsoleto no Modelo Local)
* Autenticação multiusuário com e-mail, CPF, senha e hash (`next-auth`, `bcryptjs`).
* Banco remoto PostgreSQL/Supabase e trava `1:1` de veículo por usuário.

### 1.3 Novas Funcionalidades da Versão 2.0
1. **Garagem Multi-Veículos (`1:N`):** Cadastro ilimitado de veículos no aparelho, com alternância rápida e dados isolados por veículo.
2. **Granularidade Temporal Unificada:** Custos fixos cadastráveis em **Diário, Semanal, Mensal, Trimestral, Semestral, Anual ou Personalizado em dias ($N$)**.
3. **Durabilidade Híbrida (`KM` e `Tempo` simultâneos):** Suporte a itens com regra dupla (*"o que vencer primeiro"*), cruzando hodômetro, calendário e KM média mensal.
4. **3 Modos de Preenchimento de Itens:**
   * **IA (Auto-preenchimento):** Sugestão inteligente de itens, preços e durabilidades específicas para o modelo/ano do veículo.
   * **Modelos Pré-definidos (Offline):** Perfis prontos por faixa de custo (*Popular/Baixo Custo, Médio Custo, Alto Custo/Premium, Moto Baixa/Alta Cilindrada, Utilitário/Trabalho*).
   * **Manual:** Preenchimento livre com auxílio do botão de busca no navegador.
5. **Simulador Avançado & Rotina Semanal + Comparador:**
   * Simulação por **KM** ou **Orçamento (R$)** nas janelas **Diária, Semanal ou Mensal**.
   * **Simulador de Rotina Semanal (Seg–Dom):** Seleção de dias específicos da semana e KM individual por dia (ex.: casa-trabalho).
   * **Comparador de Veículos:** Comparação lado a lado entre dois ou mais veículos da garagem.
6. **Saúde das Peças, Cofrinho de Manutenção & Notificações:**
   * Barras de progresso de desgaste por peça com previsão de tempo restante (quando houver KM média mensal cadastrada).
   * **Cofrinho de Manutenção:** Registro do saldo guardado pelo usuário vs. **Passivo Ideal Acumulado** (quanto já deveria ter guardado pelo desgaste atual), gerando um **Plano de Reserva** (R$/km, R$/dia, R$/semana e R$/mês) para ficar em dia.
   * **Notificações Locais:** Alertas preventivos baseados em desgaste e vencimento temporal.
7. **Diário de Rodagem & Relatório de Período:**
   * Registro de KM rodada por dia, semana, mês ou dias específicos do calendário (**trava estrita: apenas data atual ou passadas, nunca futuras**).
   * Soma automática no hodômetro e relatório detalhado do período (gasto total, rateio de custo fixo e desgaste por peça).
8. **Histórico de Manutenções & Dossiê PDF para Revenda:**
   * Registro de serviços realizados com data, hodômetro, local/oficina, valor pago e **anexo de fotos**.
   * Cruzamento com a predição (reset do ciclo da peça + comparativo previsto vs. real) e exportação de **Relatório PDF** para comprovação na venda do veículo.
9. **Modo Trabalho (Motoristas de App & Entregadores):**
   * Lançamento de faturamento bruto e KM rodada por turno/período, exibindo **Faturamento/KM, Custo/KM, Lucro Líquido Total, Lucro/KM e Tarifa Mínima Ideal/KM**.
10. **Backup e Restauração Portátil:**
    * Exportação de pacote único contendo banco SQLite + fotos anexadas e restauração completa em outro dispositivo.

---

## 2. Stack Tecnológica Mobile

| Camada | Tecnologia | Justificativa |
| :--- | :--- | :--- |
| **Framework & Navegação** | React Native + **Expo (SDK 52+)** + **Expo Router** | Roteamento baseado em arquivos, acesso nativo unificado e build simplificado (Android/iOS). |
| **Linguagem** | **TypeScript** (Strict Mode) | Reaproveitamento direto das interfaces e tipagem rigorosa dos cálculos financeiros. |
| **Estilização** | **NativeWind v4** (Tailwind CSS) | Reutilização dos tokens visuais do projeto web com sintaxe utilitária. |
| **Banco Local & ORM** | **`expo-sqlite`** + **Drizzle ORM** | Banco relacional nativo no dispositivo, migrations versionadas e queries type-safe. |
| **Gráficos** | **`react-native-gifted-charts`** ou **`victory-native`** | Gráficos de rosca (composição), barras comparativas (meses/veículos) e progresso. |
| **Recursos Nativos** | `expo-notifications`, `expo-image-picker`, `expo-print`, `expo-file-system`, `expo-sharing` | Alertas locais, fotos de notas/peças, geração de PDF de revenda e backup portátil. |
| **Integrações Externas** | API FIPE (Parallelum) + API LLM (Gemini/OpenAI via chave configurável ou proxy) | Dados padronizados de veículos e sugestão inteligente de custos de peças. |

---

## 3. Modelagem de Dados Local (SQLite + Drizzle Schema)

### 3.1 Diagrama de Relacionamentos
* `veiculos` (`1`) $\rightarrow$ (`0..N`) `itens_custo`
* `veiculos` (`1`) $\rightarrow$ (`0..N`) `manutencoes`
* `itens_custo` (`1`) $\rightarrow$ (`0..N`) `manutencoes` (opcional, quando vinculada a um item monitorado)
* `veiculos` (`1`) $\rightarrow$ (`0..N`) `registros_rodagem`
* `veiculos` (`1`) $\rightarrow$ (`0..N`) `movimentacoes_cofrinho`
* `veiculos` (`1`) $\rightarrow$ (`0..N`) `registros_trabalho`

### 3.2 Estrutura Detalhada das Tabelas

#### Tabela `veiculos`
| Campo | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PK` | UUID/CUID gerado localmente |
| `apelido` | `TEXT` | `NULLABLE` | Nome amigável opcional (ex.: "Gol Trabalho") |
| `tipo` | `TEXT` | `NOT NULL` | `'CARRO' \| 'MOTO' \| 'CAMINHAO'` |
| `perfil_custo` | `TEXT` | `NOT NULL` | `'POPULAR' \| 'MEDIO' \| 'ALTO_CUSTO' \| 'UTILITARIO' \| 'PERSONALIZADO'` |
| `codigo_fipe` | `TEXT` | `NOT NULL` | Código FIPE ou `'MANUAL'` |
| `marca` | `TEXT` | `NOT NULL` | Nome da marca |
| `modelo` | `TEXT` | `NOT NULL` | Nome do modelo |
| `ano` | `TEXT` | `NOT NULL` | Ano/Combustível |
| `valor_fipe_atual` | `REAL` | `NOT NULL` | Valor venal de referência |
| `hodometro_atual` | `INTEGER` | `NOT NULL` | Quilometragem atual do veículo |
| `km_media_mensal` | `INTEGER` | `NULLABLE` | Média mensal opcional para predição temporal |
| `saldo_cofrinho` | `REAL` | `NOT NULL DEFAULT 0` | Valor atualmente guardado pelo usuário para manutenção |
| `criado_em` | `INTEGER` | `NOT NULL` | Timestamp Unix (ms) |
| `atualizado_em` | `INTEGER` | `NOT NULL` | Timestamp Unix (ms) |

#### Tabela `itens_custo` (Peças, Combustível, Documentação e Fixos)
| Campo | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PK` | UUID/CUID |
| `veiculo_id` | `TEXT` | `FK -> veiculos.id (CASCADE)` | Veículo proprietário |
| `nome` | `TEXT` | `NOT NULL` | Nome da peça/despesa |
| `categoria` | `TEXT` | `NOT NULL` | `'MANUTENCAO' \| 'COMBUSTIVEL' \| 'DOCUMENTACAO' \| 'CUSTOS_FIXOS' \| 'OUTROS'` |
| `valor_atual` | `REAL` | `NOT NULL` | Custo estimado de reposição ou parcela |
| `durabilidade_km` | `INTEGER` | `NULLABLE` | Vida útil em KM (pode coexistir com tempo) |
| `periodicidade_tipo` | `TEXT` | `NULLABLE` | `'DIARIO' \| 'SEMANAL' \| 'MENSAL' \| 'TRIMESTRAL' \| 'SEMESTRAL' \| 'ANUAL' \| 'PERSONALIZADO_DIAS'` |
| `durabilidade_dias` | `INTEGER` | `NULLABLE` | Vida útil convertida em dias ($1, 7, 30, 90, 180, 365$ ou $N$) |
| `km_ultima_troca` | `INTEGER` | `NOT NULL` | Hodômetro na última troca (padrão: hodômetro no cadastro) |
| `data_ultima_troca` | `INTEGER` | `NOT NULL` | Timestamp da última troca/pagamento |
| `notificar` | `INTEGER` | `NOT NULL DEFAULT 1` | Boolean (`0/1`) para alertas preventivos |
| `origem_dado` | `TEXT` | `NOT NULL` | `'MANUAL' \| 'TEMPLATE' \| 'IA'` |

#### Tabela `manutencoes` (Histórico Real & Dossiê)
| Campo | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PK` | UUID/CUID |
| `veiculo_id` | `TEXT` | `FK -> veiculos.id (CASCADE)` | Veículo atendido |
| `item_custo_id` | `TEXT` | `FK -> itens_custo.id (SET NULL)` | Vínculo opcional com peça monitorada |
| `titulo` | `TEXT` | `NOT NULL` | Descrição do serviço/peça trocada |
| `categoria` | `TEXT` | `NOT NULL` | Categoria da despesa |
| `valor_pago` | `REAL` | `NOT NULL` | Valor real gasto |
| `valor_previsto_epoca` | `REAL` | `NULLABLE` | Snapshot do valor planejado para comparativo |
| `hodometro_na_troca` | `INTEGER` | `NOT NULL` | KM marcada no painel no dia do serviço |
| `data_manutencao` | `INTEGER` | `NOT NULL` | Timestamp da execução ($\le$ hoje) |
| `local_oficina` | `TEXT` | `NULLABLE` | Nome da oficina/estabelecimento |
| `observacoes` | `TEXT` | `NULLABLE` | Notas técnicas, garantia, marca da peça |
| `fotos_uris` | `TEXT` | `NOT NULL DEFAULT '[]'` | JSON array com caminhos locais das fotos anexadas |

#### Tabela `registros_rodagem` (Diário de KM & Períodos)
| Campo | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PK` | UUID/CUID |
| `veiculo_id` | `TEXT` | `FK -> veiculos.id (CASCADE)` | Veículo utilizado |
| `modalidade` | `TEXT` | `NOT NULL` | `'DIARIO' \| 'SEMANAL' \| 'MENSAL' \| 'PERIODO' \| 'DIAS_ESPECIFICOS'` |
| `data_inicio` | `INTEGER` | `NOT NULL` | Timestamp inicial ($\le$ hoje) |
| `data_fim` | `INTEGER` | `NOT NULL` | Timestamp final ($\le$ hoje) |
| `dias_selecionados` | `TEXT` | `NOT NULL` | JSON array de datas ISO (`YYYY-MM-DD`) cobertas |
| `quantidade_dias` | `INTEGER` | `NOT NULL` | Total de dias ativos no registro |
| `km_percorrida` | `REAL` | `NOT NULL` | Total de KM rodados no período |
| `custo_variavel_calculado` | `REAL` | `NOT NULL` | Snapshot do custo variável gerado |
| `custo_fixo_calculado` | `REAL` | `NOT NULL` | Snapshot do custo fixo proporcional aos dias |
| `somou_hodometro` | `INTEGER` | `NOT NULL DEFAULT 1` | Indica se incrementou `veiculos.hodometro_atual` |

#### Tabela `movimentacoes_cofrinho` (Reserva de Manutenção)
| Campo | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PK` | UUID/CUID |
| `veiculo_id` | `TEXT` | `FK -> veiculos.id (CASCADE)` | Veículo associado |
| `tipo` | `TEXT` | `NOT NULL` | `'APORTE' \| 'RESGATE_MANUTENCAO' \| 'AJUSTE_SALDO'` |
| `valor` | `REAL` | `NOT NULL` | Valor movimentado |
| `descricao` | `TEXT` | `NULLABLE` | Ex.: "Reserva semanal Uber" ou "Troca de óleo" |
| `data_movimentacao` | `INTEGER` | `NOT NULL` | Timestamp |

#### Tabela `registros_trabalho` (Motoristas & Entregadores)
| Campo | Tipo | Restrições | Descrição |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT` | `PK` | UUID/CUID |
| `veiculo_id` | `TEXT` | `FK -> veiculos.id (CASCADE)` | Veículo utilizado |
| `data_referencia` | `INTEGER` | `NOT NULL` | Data do turno/fechamento ($\le$ hoje) |
| `periodo_tipo` | `TEXT` | `NOT NULL` | `'DIARIO' \| 'SEMANAL' \| 'MENSAL'` |
| `km_rodada` | `REAL` | `NOT NULL` | Distância percorrida no trabalho |
| `faturamento_bruto` | `REAL` | `NOT NULL` | Valor recebido nos aplicativos/entregas |
| `custo_operacional_total` | `REAL` | `NOT NULL` | Custo calculado (variável + fixo do período) |
| `lucro_liquido` | `REAL` | `NOT NULL` | `faturamento_bruto - custo_operacional_total` |

---

## 4. Regras de Negócio e Motor Matemático (Core)

Todo o núcleo de cálculo residirá em `src/core/calculadora.ts` (TypeScript puro, testável e sem dependência de UI).

### 4.1 Normalização Temporal de Custos Fixos
Para qualquer item com `durabilidade_dias > 0`:
* **Diário:** $1\text{ dia}$ | **Semanal:** $7\text{ dias}$ | **Mensal:** $30\text{ dias}$ | **Trimestral:** $90\text{ dias}$ | **Semestral:** $180\text{ dias}$ | **Anual:** $365\text{ dias}$ | **Personalizado:** $N\text{ dias}$.
* **Custo Fixo Diário Unitário:**
  $$CF_{dia,j} = \frac{Valor_j}{Durabilidade_{dias,j}}$$

### 4.2 Regra de Durabilidade Híbrida ("O que vencer primeiro")
Quando um item possui **apenas KM**, ele entra no $CV_{km}$. Quando possui **apenas Dias**, entra no $CF_{dia}$. Quando possui **ambos (`durabilidade_km` e `durabilidade_dias`)**:
1. **Sem `km_media_mensal` cadastrada:**
   * Desgaste por KM: $D_{km} = \frac{Hodometro_{atual} - Km_{ultima\_troca}}{Durabilidade_{km}}$
   * Desgaste por Tempo: $D_{tempo} = \frac{Dias_{decorridos}}{Durabilidade_{dias}}$
   * **Desgaste Efetivo:** $D_{efetivo} = \max(D_{km}, D_{tempo})$ (o maior percentual dita a barra de progresso).
   * Para diluição financeira na ausência de média mensal, prioriza-se o custo por KM ($Valor / Durabilidade_{km}$).
2. **Com `km_media_mensal` cadastrada ($Km_{dia} = \frac{Km_{media\_mensal}}{30}$):**
   * Dias estimados para atingir o limite de KM: $Dias_{limite\_km} = \frac{Durabilidade_{km}}{Km_{dia}}$
   * **Critério Vencedor:**
     * Se $Dias_{limite\_km} \le Durabilidade_{dias}$ $\rightarrow$ **Vence por KM primeiro** (item atua como custo variável por KM e a previsão de troca usa $Km_{restante} / Km_{dia}$).
     * Se $Durabilidade_{dias} < Dias_{limite\_km}$ $\rightarrow$ **Vence por Tempo primeiro** (item atua como custo fixo temporal em $Durabilidade_{dias}$ e a previsão de troca usa a data limite).

### 4.3 Fórmulas do Simulador Multi-Período e Rotina Semanal
* **Custo Variável por KM:** $CV_{km} = \sum \frac{Valor_i}{Durabilidade_{km,i}}$
* **Custo Fixo Diário Total:** $CF_{dia} = \sum CF_{dia,j}$
* **Simulação por KM (Janela de $P$ dias: $1$, $7$ ou $30$):**
  $$CT_{periodo} = (CV_{km} \times Km_{informada}) + (CF_{dia} \times P)$$
* **Simulação por Orçamento (Janela de $P$ dias e teto $Orcamento$):**
  * Se $Orcamento \le (CF_{dia} \times P)$ $\rightarrow$ $Km_{possivel} = 0$ (exibe alerta de orçamento insuficiente para cobrir o custo fixo do período).
  * Caso contrário:
    $$Km_{possivel} = \frac{Orcamento - (CF_{dia} \times P)}{CV_{km}}$$
* **Simulação de Rotina Semanal (Seg a Dom):**
  * Usuário informa $Km_{seg}, Km_{ter}, Km_{qua}, Km_{qui}, Km_{sex}, Km_{sab}, Km_{dom}$.
  * $Km_{semana} = \sum_{d=seg}^{dom} Km_d$
  * $CT_{semana} = (CV_{km} \times Km_{semana}) + (CF_{dia} \times 7)$
  * Exibe também o custo específico de cada dia configurado e a projeção mensal equivalente ($CT_{semana} \times \frac{30}{7}$).

### 4.4 Passivo de Desgaste & Plano de Reserva (Cofrinho)
* **Passivo Ideal Acumulado Hoje ($Reserva_{ideal}$):**
  $$Reserva_{ideal} = \sum_{k} \left( Valor_k \times \min(1, D_{efetivo,k}) \right)$$
* **Déficit de Reserva:**
  $$Deficit = \max(0, Reserva_{ideal} - Saldo_{cofrinho})$$
* **Plano de Aporte Recomendado:**
  * **Reserva Contínua por KM:** $Aporte_{km} = CV_{km\_manutencao}$ (valor a separar a cada KM rodado para nunca mais atrasar).
  * **Plano de Recuperação Temporal:** Baseado no menor prazo entre as peças em estado de *Atenção/Crítico* (ou horizonte padrão de 30/90 dias), calcula quanto guardar **por dia, por semana e por mês** para cobrir o $Deficit$ + o desgaste corrente até a data prevista da próxima troca.

### 4.5 Indicadores do Modo Trabalho
Dado `faturamento_bruto`, `km_rodada` e `dias_trabalhados` ($P$):
* **Faturamento por KM:** $Fat_{km} = \frac{Faturamento_{bruto}}{Km_{rodada}}$
* **Custo Operacional Total:** $Custo_{op} = (CV_{km} \times Km_{rodada}) + (CF_{dia} \times P)$
* **Custo Real por KM:** $Custo_{km\_real} = \frac{Custo_{op}}{Km_{rodada}}$
* **Lucro Líquido Total:** $Lucro_{total} = Faturamento_{bruto} - Custo_{op}$
* **Lucro Líquido por KM:** $Lucro_{km} = Fat_{km} - Custo_{km\_real}$
* **Tarifa Mínima Ideal por KM:** $Minimo_{km} = Custo_{km\_real} \times (1 + Margem_{seguranca})$ (ex.: $+20\%$ configurável pelo usuário para cobrir imprevistos e imposto).

---

## 5. Arquitetura de Pastas (Expo Router)

```text
wisekm-mobile/
├── src/
│   ├── app/                          # Rotas Expo Router
│   │   ├── _layout.tsx               # Provider SQLite, Drizzle Migrations, Tema e Notificações
│   │   ├── index.tsx                 # Redirecionamento inicial (Garagem ou Onboarding)
│   │   ├── (tabs)/                   # Navegação Principal Inferior
│   │   │   ├── _layout.tsx           # TabBar (Visão Geral, Saúde/Peças, Simulador, Diário, Trabalho)
│   │   │   ├── index.tsx             # Dashboard do Veículo Ativo + Seletor de Garagem
│   │   │   ├── saude.tsx             # Barras de Progresso, Previsão de Troca & Cofrinho
│   │   │   ├── simulador.tsx         # Simulador Multi-Período, Rotina Semanal & Comparador
│   │   │   ├── diario.tsx            # Registro de Rodagem (Calendário) & Relatório de Período
│   │   │   └── trabalho.tsx          # Calculadora de Faturamento, Lucro/KM & Mínimo Ideal
│   │   ├── veiculos/
│   │   │   ├── index.tsx             # Gerenciar Garagem (Listar, Trocar Ativo, Excluir)
│   │   │   ├── novo.tsx              # Cadastro de Veículo (FIPE + Perfil de Custo + KM Média)
│   │   │   └── editar/[id].tsx       # Editar Hodômetro, KM Média Mensal e Apelido
│   │   ├── custos/
│   │   │   ├── index.tsx             # Lista de Peças e Custos Fixos Cadastrados
│   │   │   ├── hub-importacao.tsx    # Escolha: Preencher com IA | Modelos Prontos | Manual
│   │   │   └── form.tsx              # Cadastro/Edição de Item (KM + Tempo + Botão Pesquisa)
│   │   ├── manutencoes/
│   │   │   ├── index.tsx             # Histórico de Manutenções + Botão Exportar PDF Revenda
│   │   │   └── nova.tsx              # Registrar Manutenção Realizada + Anexo de Fotos
│   │   └── configuracoes/
│   │       └── backup.tsx            # Exportar/Importar Backup Completo + Configs de IA/Alertas
│   ├── core/                         # Lógica de Negócio Pura (Zero dependência de UI)
│   │   ├── calculadora.ts            # Motor matemático completo (Seção 4)
│   │   ├── catalogoCustos.ts         # Catálogo mestre migrado do Web v1.0
│   │   ├── templatesPerfis.ts        # Pacotes pré-definidos (Popular, Médio, Alto Custo, etc.)
│   │   └── validadorDatas.ts         # Regras de calendário (bloqueio de datas futuras)
│   ├── db/                           # Persistência Local
│   │   ├── client.ts                 # Instância expo-sqlite + Drizzle
│   │   ├── schema.ts                 # Definição das tabelas (Seção 3.2)
│   │   └── migrations/               # Migrations SQLite geradas pelo Drizzle Kit
│   ├── services/                     # Integrações Externas e Nativas
│   │   ├── fipe.ts                   # Serviço FIPE com cache local offline
│   │   ├── iaSugestao.ts             # Integração IA para estimar preço/durabilidade de peças
│   │   ├── notificacoes.ts           # Agendamento e disparo de alertas locais
│   │   ├── pdfRevenda.ts             # Gerador HTML -> PDF com histórico e fotos
│   │   └── backupService.ts          # Compactação/Restauração de DB + Fotos
│   └── components/                   # Componentes Reutilizáveis NativeWind
└── WISEKM_MOBILE.md                  # Este documento
```

---

## 6. Plano de Desenvolvimento Detalhado (8 Etapas)

> **Instrução de Uso:** Ao iniciar cada etapa em uma sessão de desenvolvimento, consulte exclusivamente os entregáveis e critérios de aceite da etapa correspondente abaixo e marque `[x]` conforme forem concluídos.

---

### Etapa 1 — Setup do Projeto, Design System & Banco Local (SQLite)
**Objetivo:** Estruturar a base do aplicativo mobile com tipagem estrita, estilização padronizada e banco de dados local operacional.

* **Tarefas Técnicas:**
  * [ ] Inicializar projeto Expo com TypeScript e Expo Router (`npx create-expo-app`).
  * [ ] Configurar **NativeWind v4** e portar todos os tokens de cores, espaçamentos e bordas do `tailwind.config.ts` da versão web.
  * [ ] Instalar e configurar `expo-sqlite` e `drizzle-orm` + `drizzle-kit`.
  * [ ] Implementar `src/db/schema.ts` com todas as 6 tabelas (`veiculos`, `itens_custo`, `manutencoes`, `registros_rodagem`, `movimentacoes_cofrinho`, `registros_trabalho`).
  * [ ] Configurar execução automática de migrations na inicialização do app (`src/app/_layout.tsx`).
  * [ ] Criar estrutura base de navegação por abas (`(tabs)/_layout.tsx`) e estado global de **Veículo Ativo** (via Context/Zustand).
* **Critérios de Aceite:** App compila sem erros no Android/iOS, banco SQLite cria todas as tabelas automaticamente no primeiro boot e o tema visual reflete fielmente o WiseKM.

---

### Etapa 2 — Garagem Multi-Veículos & Integração Tabela FIPE
**Objetivo:** Permitir o cadastro, troca e gerenciamento de múltiplos veículos com dados padronizados da FIPE e suporte offline.

* **Tarefas Técnicas:**
  * [ ] Portar `src/services/fipe.ts` suportando `CARRO`, `MOTO` e `CAMINHAO`, adicionando camada de cache local para consultas já realizadas.
  * [ ] Construir tela de cadastro (`veiculos/novo.tsx`) em etapas: Tipo $\rightarrow$ Marca $\rightarrow$ Modelo $\rightarrow$ Ano $\rightarrow$ Valor FIPE (com fallback manual) $\rightarrow$ Perfil de Custo (`POPULAR`, `MEDIO`, `ALTO_CUSTO`, `UTILITARIO`) $\rightarrow$ Hodômetro Atual $\rightarrow$ KM Média Mensal (opcional).
  * [ ] Construir tela de **Garagem (`veiculos/index.tsx`)** para listar todos os veículos cadastrados, alternar o veículo ativo em 1 toque, editar hodômetro/KM média e excluir veículo (com cascade delete).
  * [ ] Construir tela inicial (`(tabs)/index.tsx`) exibindo resumo do veículo ativo, estado vazio (Empty State) quando não houver veículos e atalhos rápidos.
* **Critérios de Aceite:** Usuário cadastra 2 ou mais veículos distintos, alterna entre eles no Dashboard e atualiza o hodômetro com persistência imediata no SQLite.

---

### Etapa 3 — Catálogo Inteligente, Perfis de Custo, IA & Cadastro de Itens
**Objetivo:** Eliminar a fricção no cadastro de peças e despesas oferecendo 3 caminhos complementares (IA, Templates Prontos e Manual com busca).

* **Tarefas Técnicas:**
  * [ ] Portar `catalogoCustos.ts` para `src/core/catalogoCustos.ts`.
  * [ ] Criar `src/core/templatesPerfis.ts` contendo tabelas de valores e durabilidades médias calibradas por perfil de veículo (*Popular/Baixo Custo, Médio Custo, Alto Custo/Premium, Moto Baixa/Alta Cilindrada, Utilitário*).
  * [ ] Criar `src/services/iaSugestao.ts` para consultar API de IA enviando `marca`, `modelo`, `ano` e `tipo`, retornando JSON estruturado com peças sugeridas, preços médios e durabilidades (KM e/ou dias), com tratamento de erro/offline.
  * [ ] Construir tela `custos/hub-importacao.tsx` com seletor claro entre: **(1) Preencher com IA**, **(2) Usar Modelo Pré-definido** e **(3) Cadastrar Manualmente**.
  * [ ] Construir formulário `custos/form.tsx` permitindo informar **Durabilidade em KM** e/ou **Periodicidade Temporal** (`Diário`, `Semanal`, `Mensal`, `Trimestral`, `Semestral`, `Anual`, `Personalizado em dias`), mantendo o botão de pesquisa externa no navegador (`Linking.openURL`).
  * [ ] Construir tela de listagem e edição (`custos/index.tsx`) agrupada por categoria.
* **Critérios de Aceite:** Usuário consegue popular um veículo em segundos via IA ou Template, editar qualquer valor/periodicidade e cadastrar itens híbridos (KM + Tempo simultâneos).

---

### Etapa 4 — Motor Matemático, Simulador Multi-Período, Rotina Semanal & Comparador
**Objetivo:** Implementar toda a inteligência de simulação financeira por período, rotina semanal e comparação entre veículos.

* **Tarefas Técnicas:**
  * [ ] Implementar `src/core/calculadora.ts` com normalização diária ($CF_{dia}$), regra híbrida (*"o que vencer primeiro"*), simulação por KM e simulação reversa por orçamento.
  * [ ] Construir tela `simulador.tsx` com:
    * Seletor de modo: **Por Quilometragem** vs. **Por Orçamento (R$)**.
    * Seletor de janela: **Diário** | **Semanal** | **Mensal**.
    * **Aba/Modo Rotina Semanal:** Grade interativa de **Segunda a Domingo** onde o usuário marca os dias ativos e informa a KM de cada dia (ex.: Seg–Sex $50\text{ km}$, Sáb–Dom $0\text{ km}$), exibindo o custo exato da semana e projeção mensal.
    * Gráfico de composição por categoria e cards de KPIs (Custo/KM, Variável do Período, Fixo do Período, Total).
  * [ ] Construir modal/seção **Comparar Veículos**, permitindo selecionar 2 ou mais veículos da garagem sob o mesmo cenário de KM ou Orçamento e exibindo a diferença financeira lado a lado.
  * [ ] Portar exportação de resumo formatado para compartilhamento (WhatsApp/Clipboard).
* **Critérios de Aceite:** Cálculos batem com precisão decimal em todas as janelas (dia/semana/mês/rotina), alerta de orçamento insuficiente funciona e o comparador exibe dois veículos lado a lado.

---

### Etapa 5 — Saúde das Peças (Barras de Progresso), Cofrinho de Manutenção & Notificações
**Objetivo:** Dar visibilidade em tempo real do desgaste físico de cada componente, alertar sobre trocas próximas e guiar o usuário na formação de reserva financeira.

* **Tarefas Técnicas:**
  * [ ] Implementar no `calculadora.ts` o cálculo de desgaste percentual de cada item (`km` vs. `tempo`, destacando qual critério vence primeiro) e previsão de tempo restante quando `km_media_mensal` estiver preenchida.
  * [ ] Construir tela `saude.tsx` exibindo lista de peças com **Barras de Progresso** coloridas por criticidade (`< 70%` Verde/OK, `70%–89%` Amarelo/Atenção, `>= 90%` Vermelho/Crítico), KM restante e prazo estimado.
  * [ ] Implementar o **Módulo Cofrinho de Manutenção** no topo de `saude.tsx`:
    * Exibe **Saldo Guardado Atual** vs. **Valor Ideal Acumulado Hoje** (calculado pelo desgaste proporcional de todas as peças).
    * Permite registrar aportes, ajustes de saldo ou resgates.
    * Gera o **Plano de Reserva** automático mostrando o déficit atual e quanto guardar **por KM, por dia, por semana e por mês** para ficar em dia antes das próximas trocas.
  * [ ] Implementar `src/services/notificacoes.ts` usando `expo-notifications` para disparar alertas locais quando uma peça atingir $85\%$/$95\%$ de desgaste ou estiver a 15/7 dias do vencimento temporal.
* **Critérios de Aceite:** Alterar o hodômetro atualiza instantaneamente as barras de progresso e o valor ideal do cofrinho; o plano de reserva calcula corretamente as metas de economia.

---

### Etapa 6 — Histórico de Manutenções, Anexo de Fotos & Dossiê PDF para Revenda
**Objetivo:** Permitir o registro documental de serviços realizados, sincronizar com as predições e gerar um relatório profissional para valorizar o veículo na revenda.

* **Tarefas Técnicas:**
  * [ ] Construir formulário `manutencoes/nova.tsx` com campos: Serviço/Peça (opção de vincular a um item monitorado ou avulso), Data ($\le$ hoje), Hodômetro na troca, Local/Oficina, Valor Pago, Observações e **Anexo de Fotos** (câmera ou galeria via `expo-image-picker`, salvando arquivos no diretório permanente do app).
  * [ ] Implementar regra de sincronização: ao salvar manutenção vinculada a um `item_custo`, atualizar `km_ultima_troca` e `data_ultima_troca` (zerando a barra de progresso), opcionalmente atualizar `valor_atual` e abater o valor do `saldo_cofrinho` caso o usuário marque *"Pago com saldo do cofrinho"*.
  * [ ] Construir tela `manutencoes/index.tsx` exibindo linha do tempo cronológica, miniaturas das fotos e comparativo **Valor Previsto vs. Valor Real Pago**.
  * [ ] Implementar `src/services/pdfRevenda.ts` usando `expo-print` + `expo-sharing` para gerar um **Dossiê de Manutenção em PDF** contendo ficha técnica FIPE do veículo, resumo de investimentos realizados, tabela cronológica de serviços/oficinas e galeria das fotos anexadas.
* **Critérios de Aceite:** Usuário registra manutenção com foto, a barra de progresso da peça correspondente reinicia para 0%, e o PDF gerado abre/compartilha com todas as informações e imagens legíveis.

---

### Etapa 7 — Diário de Rodagem (Calendário), Simulador de Viagem & Modo Trabalho
**Objetivo:** Permitir o acompanhamento real de quilometragem rodada ao longo do tempo, simulação pontual de viagens e controle de lucro para motoristas profissionais.

* **Tarefas Técnicas:**
  * [ ] Criar `src/core/validadorDatas.ts` garantindo bloqueio estrito de datas futuras (`data > hoje` desabilitada em todos os pickers e calendários).
  * [ ] Construir tela `diario.tsx` com:
    * **Registro de Rodagem:** Modalidades `Diário`, `Semanal`, `Mensal`, `Período Contínuo` ou `Dias Específicos no Calendário` (multi-seleção de datas $\le$ hoje), com opção de somar automaticamente ao `hodometro_atual` do veículo.
    * **Relatório de Rodagem:** Consolida KM rodada no período selecionado, compara com meses anteriores (gráfico de barras), exibe custo total gerado, rateio de custo fixo nos dias selecionados e desgaste individual causado em cada peça.
    * **Calculadora Rápida de Viagem:** Input de distância ida/volta (e pedágios opcionais) mostrando o custo real da viagem e impacto no desgaste das peças.
  * [ ] Construir tela `trabalho.tsx` (**Modo Trabalho**):
    * Lançamento de turno/fechamento (Faturamento Bruto, KM rodada, Período).
    * Painel de rentabilidade exibindo **Faturamento/KM**, **Custo Real/KM**, **Lucro Líquido Total**, **Lucro/KM** e **Tarifa Mínima Ideal/KM**.
* **Critérios de Aceite:** Calendário impede seleção de datas futuras, registrar rodagem atualiza o hodômetro e gera o relatório detalhado do período, e o Modo Trabalho calcula lucro líquido e mínimo ideal corretamente.

---

### Etapa 8 — Sistema de Backup/Restauração Portátil & Polimento Final
**Objetivo:** Garantir segurança total dos dados locais contra troca ou perda de aparelho e refinar a experiência de uso.

* **Tarefas Técnicas:**
  * [ ] Implementar `src/services/backupService.ts` empacotando o dump estruturado de todas as tabelas SQLite + imagens referenciadas em um arquivo portátil (`.wisekm` / `.zip` ou JSON com assets) via `expo-file-system`.
  * [ ] Construir tela `configuracoes/backup.tsx` com botões **Exportar Backup Completo** (abre menu nativo de compartilhamento para salvar no Google Drive, iCloud, WhatsApp ou e-mail) e **Restaurar Backup** (seleciona arquivo via `expo-document-picker`, valida integridade/versão do schema e restaura dados e fotos).
  * [ ] Implementar testes automatizados unitários (`Jest`) cobrindo todas as fórmulas de `src/core/calculadora.ts` (granularidade temporal, regra híbrida KM+Tempo, rotina semanal, cofrinho e modo trabalho).
  * [ ] Revisão final de UX: estados de carregamento (skeletons), feedbacks visuais (toasts), tratamento de erros de rede (FIPE/IA offline) e otimização de performance.
* **Critérios de Aceite:** Backup exportado de um dispositivo restaura 100% dos veículos, peças, históricos, fotos e saldos do cofrinho em uma instalação limpa do aplicativo.