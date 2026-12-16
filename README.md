<div align="center">

# 🚗 WiseKM Mobile 2.0

**Gestão Financeira Veicular, Manutenção Preventiva e Rentabilidade 100% Offline-First**

[![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo_SDK_52+-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![Expo Router](https://img.shields.io/badge/Expo_Router-000020?style=for-the-badge&logo=expo&logoColor=white)](https://docs.expo.dev/router/introduction/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![SQLite](https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![NativeWind](https://img.shields.io/badge/NativeWind_v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://www.nativewind.dev/)

*Evolução mobile do sistema desenvolvido originalmente como Trabalho de Graduação em Análise e Desenvolvimento de Sistemas (FATEC Franca, 2026).*

[Sobre o Projeto](#-sobre-o-projeto) • [Funcionalidades](#-funcionalidades-completas) • [Motor Matemático](#-motor-matemático) • [Arquitetura](#️-arquitetura-e-banco-de-dados) • [Roadmap](#-roadmap-de-desenvolvimento) • [Como Executar](#-como-executar)

</div>

---

## 📖 Sobre o Projeto

O **WiseKM Mobile 2.0** transforma o simulador web original em um ecossistema completo de **inteligência financeira, manutenção preventiva e rentabilidade veicular** para proprietários de veículos, motoristas de aplicativo e entregadores.

Projetado sob a arquitetura **100% Local-First (Offline-First)** com banco relacional **SQLite** embarcado no dispositivo, o aplicativo elimina a necessidade de cadastro de conta, login ou servidores externos para operar no dia a dia — garantindo privacidade absoluta, resposta instantânea e suporte ilimitado a múltiplos veículos na garagem.

### 🔄 Evolução: Web v1.0 $\rightarrow$ Mobile v2.0

* **Núcleo Preservado & Aprimorado:** Consulta em cascata na **Tabela FIPE** (`CARRO`, `MOTO`, `CAMINHAO`) com contingência manual offline, catálogo mestre de peças e despesas, botão de atalho para busca rápida no navegador e o motor paramétrico de diluição de custos.
* **Arquitetura Local-First:** Remoção completa da dependência de autenticação multiusuário (`next-auth`), banco remoto e da trava de `1` veículo por usuário.

---

## ✨ Funcionalidades Completas

### 1. 🚘 Garagem Multi-Veículos (`1:N`) & Integração FIPE
* Cadastro ilimitado de carros, motos e caminhões no dispositivo, com alternância rápida de veículo ativo e dados isolados.
* Preenchimento padronizado via **API Tabela FIPE** (Marca $\rightarrow$ Modelo $\rightarrow$ Ano $\rightarrow$ Valor Venal) com cache local offline e fallback manual.
* Configuração de **Hodômetro Atual**, **Perfil de Custo** e **KM Média Mensal** (opcional) por veículo.

### 2. ⏱️ Granularidade Temporal Unificada
* Cadastro de custos fixos (IPVA, seguro, licenciamento, rastreador, parcelas, etc.) em qualquer ciclo: **Diário, Semanal, Mensal, Trimestral, Semestral, Anual ou Personalizado em dias ($N$)**.
* Normalização automática para custo diário ($CF_{dia}$), garantindo precisão matemática em simulações de qualquer janela de tempo.

### 3. ⚙️ Durabilidade Híbrida (`KM` + `Tempo` Simultâneos)
* Possibilidade de cadastrar vida útil **por quilometragem, por tempo, ou ambos simultaneamente** (ex.: troca de óleo a cada $10.000\text{ km}$ ou $365\text{ dias}$).
* Regra inteligente **"o que vencer primeiro"**: cruza hodômetro, calendário e rodagem média mensal para determinar qual limite será atingido antes, guiando tanto os alertas quanto a diluição financeira.

### 4. 🤖 3 Modos de Preenchimento de Peças e Itens
* **Auto-preenchimento com IA:** Envia marca, modelo, ano e tipo do veículo para obter sugestões estruturadas de peças, preços médios de mercado e durabilidades recomendadas.
* **Modelos Pré-definidos (100% Offline):** Pacotes prontos calibrados por faixa de custo (*Popular/Baixo Custo, Médio Custo, Alto Custo/Premium, Moto Baixa/Alta Cilindrada e Utilitário/Trabalho*).
* **Cadastro Manual Assistido:** Preenchimento livre com botão de pesquisa rápida que abre o navegador já com a busca montada (`[Peça] [Marca] [Modelo] [Ano]`).

### 5. 📊 Simulador Multi-Período, Rotina Semanal & Comparador
* **Simulação por Quilometragem ou Orçamento (`R$`):** Projeções exatas nas janelas **Diária, Semanal ou Mensal**, incluindo alerta quando o orçamento não cobre os custos fixos do período.
* **Simulador de Rotina Semanal (Seg–Dom):** Grade interativa onde o usuário seleciona dias específicos da semana e informa a quilometragem individual de cada dia (ex.: deslocamento casa-trabalho de Seg a Sex), exibindo o custo exato da semana e a projeção mensal equivalente.
* **Comparador de Veículos:** Comparação financeira lado a lado entre dois ou mais veículos cadastrados na garagem sob o mesmo cenário de uso.
* **Exportação Rápida:** Compartilhamento de resumo formatado para WhatsApp e área de transferência.

### 6. 🩺 Saúde das Peças, Cofrinho de Manutenção & Notificações Locais
* **Barras de Progresso de Desgaste:** Indicadores visuais por criticidade (`< 70%` Verde/OK, `70%–89%` Amarelo/Atenção, `>= 90%` Vermelho/Crítico) com KM restante e previsão de data de troca (quando houver KM média mensal cadastrada).
* **Cofrinho de Manutenção & Plano de Reserva:**
  * Calcula o **Passivo Ideal Acumulado Hoje** com base no desgaste proporcional de todas as peças.
  * Compara com o **Saldo Guardado** informado pelo usuário e gera um **Plano de Reserva** automático mostrando o déficit atual e quanto economizar **por KM, por dia, por semana e por mês** para chegar em dia às próximas trocas.
* **Notificações Locais (`expo-notifications`):** Alertas preventivos automáticos ao atingir $85\%$/$95\%$ de desgaste ou proximidade de vencimento temporal ($15$ e $7$ dias).

### 7. 📅 Diário de Rodagem (Calendário) & Simulador de Viagem
* **Registro de Rodagem:** Lançamento de KM percorrida nas modalidades **Diário, Semanal, Mensal, Período Contínuo ou Dias Específicos no Calendário**, com **trava estrita bloqueando qualquer data futura** (`data > hoje`).
* **Relatório Consolidado do Período:** Soma automática no hodômetro, comparativo gráfico com meses anteriores, custo total gerado, rateio de custo fixo nos dias ativos e desgaste individual provocado em cada peça.
* **Calculadora Rápida de Viagem:** Simulação pontual de distância (ida/volta + pedágios opcionais) mostrando o custo real da viagem e o impacto no desgaste dos componentes.

### 8. 🧾 Histórico de Manutenções & Dossiê PDF para Revenda
* Registro detalhado de serviços executados com data, hodômetro na troca, oficina/local, valor pago, observações e **anexo de fotos** (câmera ou galeria).
* **Sincronização Inteligente:** Ao registrar a troca de um item monitorado, o sistema reinicia o ciclo de desgaste da peça (barra volta para `0%`), compara **Valor Previsto vs. Valor Real Pago** e permite abater o gasto diretamente do saldo do cofrinho.
* **Dossiê PDF para Revenda (`expo-print`):** Exportação de relatório profissional contendo ficha técnica FIPE, histórico cronológico de manutenções, oficinas, valores investidos e galeria de fotos anexadas para valorizar o veículo na venda.

### 9. 💼 Modo Trabalho (Motoristas de App & Entregadores)
* Lançamento de turnos e fechamentos com **Faturamento Bruto**, **KM Rodada** e **Período**.
* Cálculo automático de **Faturamento/KM**, **Custo Real/KM**, **Lucro Líquido Total**, **Lucro Líquido/KM** e **Tarifa Mínima Ideal/KM** (com margem de segurança configurável).

### 10. 💾 Backup & Restauração Portátil
* Empacotamento completo de todas as tabelas do banco SQLite + fotos anexadas em um arquivo portátil (`.wisekm` / `.zip`), permitindo salvar na nuvem/WhatsApp e restaurar 100% dos dados em outro dispositivo.

---

## 🧮 Motor Matemático (`src/core/calculadora.ts`)

Todo o núcleo financeiro é isolado em TypeScript puro (sem dependências de UI) e opera sob normalização diária e paramétrica:

| Indicador | Fórmula | Descrição |
| :--- | :--- | :--- |
| **Custo Fixo Diário Unitário** | $$CF_{dia,j} = \frac{Valor_j}{Durabilidade_{dias,j}}$$ | Normaliza qualquer periodicidade ($1, 7, 30, 90, 180, 365$ ou $N$ dias) para custo por dia. |
| **Custo Variável por KM** | $$CV_{km} = \sum \frac{Valor_i}{Durabilidade_{km,i}}$$ | Soma a diluição por quilômetro de combustível, peças e manutenções variáveis. |
| **Custo Total no Período ($P$ dias)** | $$CT_{periodo} = (CV_{km} \times Km_{informada}) + (CF_{dia} \times P)$$ | Projeta o gasto real para $P \in \{1, 7, 30\}$ dias ou períodos personalizados. |
| **Autonomia por Orçamento** | $$Km_{possivel} = \frac{Orcamento - (CF_{dia} \times P)}{CV_{km}}$$ | Calcula quantos quilômetros cabem no orçamento após descontar os custos fixos do período. |
| **Passivo Ideal (Cofrinho)** | $$Reserva_{ideal} = \sum_{k} \left( Valor_k \times \min(1, D_{efetivo,k}) \right)$$ | Valor que já deveria estar reservado hoje conforme o desgaste acumulado ($D_{efetivo}$) de cada peça. |
| **Lucro Real (Modo Trabalho)** | $$Lucro_{total} = Faturamento_{bruto} - \left[(CV_{km} \times Km_{rodada}) + (CF_{dia} \times P)\right]$$ | Desconta tanto o combustível/desgaste quanto a fração dos custos fixos dos dias trabalhados. |

---

## 🏗️ Arquitetura e Banco de Dados

### Estrutura de Diretórios (Expo Router)

```text
wisekm-mobile/
├── docs/                           # Documentação técnica e roadmap (.md e .docx)
│   ├── WISEKM_MOBILE.md
│   └── WISEKM_MOBILE.docx
├── src/
│   ├── app/                        # Rotas baseadas em arquivos (Expo Router)
│   │   ├── _layout.tsx             # Provider SQLite, Drizzle Migrations, Tema e Notificações
│   │   ├── index.tsx               # Redirecionamento inicial (Garagem ou Onboarding)
│   │   ├── (tabs)/                 # Navegação Principal Inferior
│   │   │   ├── _layout.tsx         # TabBar (Visão Geral, Saúde, Simulador, Diário, Trabalho)
│   │   │   ├── index.tsx           # Dashboard do Veículo Ativo + Seletor de Garagem
│   │   │   ├── saude.tsx           # Barras de Progresso, Previsão de Troca & Cofrinho
│   │   │   ├── simulador.tsx       # Simulador Multi-Período, Rotina Semanal & Comparador
│   │   │   ├── diario.tsx          # Registro de Rodagem (Calendário) & Relatório de Período
│   │   │   └── trabalho.tsx        # Calculadora de Faturamento, Lucro/KM & Mínimo Ideal
│   │   ├── veiculos/               # Gerenciar Garagem, Cadastro FIPE e Edição de Hodômetro
│   │   ├── custos/                 # Hub de Importação (IA / Templates / Manual) e Formulários
│   │   ├── manutencoes/            # Histórico Real, Anexo de Fotos e Dossiê PDF Revenda
│   │   └── configuracoes/          # Backup/Restauração Portátil e Configurações
│   ├── core/                       # Lógica de Negócio Pura (Zero dependência de UI)
│   │   ├── calculadora.ts          # Motor matemático completo
│   │   ├── catalogoCustos.ts       # Catálogo mestre migrado do Web v1.0
│   │   ├── templatesPerfis.ts      # Perfis pré-definidos (Popular, Médio, Alto Custo, etc.)
│   │   └── validadorDatas.ts       # Bloqueio estrito de datas futuras
│   ├── db/                         # Persistência Local (expo-sqlite + Drizzle ORM)
│   │   ├── client.ts               # Instância SQLite + Drizzle
│   │   ├── schema.ts               # 6 tabelas relacionais locais
│   │   └── migrations/             # Migrations versionadas
│   ├── services/                   # Integrações Externas e Nativas
│   │   ├── fipe.ts                 # API Tabela FIPE com cache offline
│   │   ├── iaSugestao.ts           # Integração IA para estimar custos e durabilidades
│   │   ├── notificacoes.ts         # Alertas locais preventivos
│   │   ├── pdfRevenda.ts           # Gerador HTML -> PDF com histórico e fotos
│   │   └── backupService.ts        # Empacotamento e restauração de DB + Fotos
│   └── components/                 # Componentes Reutilizáveis NativeWind
└── README.md
```

### Entidades do Banco Local (SQLite)
* `veiculos` — Dados FIPE, perfil de custo, hodômetro atual, KM média mensal e saldo do cofrinho.
* `itens_custo` — Peças, combustível, documentação e custos fixos (suporte a `durabilidade_km`, `durabilidade_dias` ou ambos).
* `manutencoes` — Histórico real de serviços executados, oficinas, valores pagos vs. previstos e URIs das fotos anexadas.
* `registros_rodagem` — Lançamentos de KM por dia, semana, mês ou datas específicas no calendário.
* `movimentacoes_cofrinho` — Histórico de aportes, ajustes e resgates da reserva de manutenção.
* `registros_trabalho` — Lançamentos de faturamento bruto, KM rodada e lucro líquido operacional.

---

## 🗺️ Roadmap de Desenvolvimento

A especificação detalhada de tarefas e critérios de aceite de cada etapa está documentada em [`docs/WISEKM_MOBILE.md`](docs/WISEKM_MOBILE.md).

- [ X ] **Etapa 1 — Setup do Projeto, Design System & Banco Local:** Expo Router, TypeScript Strict, NativeWind v4, `expo-sqlite` + Drizzle ORM (6 tabelas) e navegação base.
- [ X ] **Etapa 2 — Garagem Multi-Veículos & Integração Tabela FIPE:** Consulta FIPE (`CARRO`, `MOTO`, `CAMINHAO`) com cache offline, fallback manual, cadastro multi-veículos e alternância no Dashboard.
- [ X ] **Etapa 3 — Catálogo Inteligente, Perfis de Custo & IA:** Catálogo mestre, templates offline por perfil de custo, auto-preenchimento com IA e formulário híbrido (`KM` + `Tempo` + busca no navegador).
- [ X ] **Etapa 4 — Motor Matemático, Simulador Multi-Período & Comparador:** Normalização diária, regra híbrida *"o que vencer primeiro"*, simulação por KM/Orçamento (dia/semana/mês), grade de **Rotina Semanal (Seg–Dom)** e comparador entre veículos.
- [ X ] **Etapa 5 — Saúde das Peças, Cofrinho de Manutenção & Notificações:** Barras de progresso de desgaste, cálculo de passivo ideal acumulado, plano de reserva (`R$/km`, `R$/dia`, `R$/semana`, `R$/mês`) e alertas locais.
- [ X ] **Etapa 6 — Histórico de Manutenções, Fotos & Dossiê PDF:** Registro de revisões com anexo de fotos, sincronização/reset da peça monitorada, comparativo previsto vs. real e geração de **PDF para revenda**.
- [ X ] **Etapa 7 — Diário de Rodagem (Calendário), Viagem & Modo Trabalho:** Registro de KM com bloqueio de datas futuras, relatório comparativo mensal, calculadora de viagem e painel de rentabilidade para motoristas de app/entregadores.
- [ X ] **Etapa 8 — Backup/Restauração Portátil & Polimento Final:** Exportação/importação completa (SQLite + fotos), testes unitários (`Jest`) do motor matemático e refinamento de UX.

---

## 🚀 Como Executar

### Pré-requisitos
* [Node.js](https://nodejs.org/) (LTS)
* [Expo Go](https://expo.dev/go) instalado no smartphone (Android/iOS) ou emulador configurado

### Instalação e Execução

```bash
# 1. Clone o repositório
git clone https://github.com/SEU-USUARIO/wisekm-mobile.git

# 2. Acesse a pasta do projeto
cd wisekm-mobile

# 3. Instale as dependências
npm install

# 4. Inicie o servidor de desenvolvimento Expo
npx expo start
```

---

## 👨‍💻 Autor

Desenvolvido por **Marcus Vinicius de Sousa Alves** — Graduando em Análise e Desenvolvimento de Sistemas (FATEC Franca — Dr. Thomaz Novelino).