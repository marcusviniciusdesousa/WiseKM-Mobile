<div align="center">

# 🚗 WiseKM Mobile 2.0

**Gestão Financeira Veicular, Manutenção Preventiva e Rentabilidade 100% Offline-First**

[![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![Expo](https://img.shields.io/badge/Expo_Router-000020?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![SQLite](https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-C5F74F?style=for-the-badge&logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![TailwindCSS](https://img.shields.io/badge/NativeWind-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://www.nativewind.dev/)

*Evolução mobile do projeto desenvolvido originalmente como Trabalho de Graduação em Análise e Desenvolvimento de Sistemas (FATEC Franca).*

[Funcionalidades](#-funcionalidades-principais) • [Arquitetura](#️-arquitetura-do-projeto) • [Motor Matemático](#-motor-matemático) • [Roadmap](#-roadmap-de-desenvolvimento) • [Como Executar](#-como-executar)

</div>

---

## 📖 Sobre o Projeto

O **WiseKM Mobile 2.0** transforma o conceito de cálculo de custo por quilômetro rodado em um ecossistema completo de **inteligência financeira e manutenção preventiva** para proprietários de veículos, motoristas de aplicativo e entregadores.

Projetado sob a arquitetura **Local-First (100% Offline)** com banco relacional **SQLite** embarcado no dispositivo, o aplicativo elimina a necessidade de login ou servidores externos para operar no dia a dia, garantindo privacidade total, resposta instantânea e suporte a múltiplos veículos na garagem.

---

## ✨ Funcionalidades Principais

* 🚘 **Garagem Multi-Veículos (`1:N`):** Cadastro ilimitado de carros, motos e caminhões com consulta integrada à **Tabela FIPE** (e contingência offline manual).
* ⏱️ **Granularidade Temporal Unificada:** Custos fixos cadastráveis em ciclo *Diário, Semanal, Mensal, Trimestral, Semestral, Anual* ou *Personalizado em dias ($N$)*.
* ⚙️ **Durabilidade Híbrida (`KM` + `Tempo`):** Suporte a peças com critério duplo (*"o que vencer primeiro"*), cruzando hodômetro, calendário e rodagem média mensal.
* 🤖 **3 Modos de Preenchimento de Itens:**
  * **IA (Auto-preenchimento):** Sugestão inteligente de peças, preços médios e durabilidades específicas para o modelo/ano do veículo.
  * **Modelos Pré-definidos:** Templates offline calibrados por categoria (*Popular, Médio Custo, Alto Custo/Premium, Moto e Utilitário*).
  * **Manual Assistido:** Cadastro livre com atalho de pesquisa direta no navegador.
* 📊 **Simulador Multi-Período, Rotina Semanal & Comparador:**
  * Simulação por **Quilometragem** ou **Orçamento (`R$`)** nas janelas *Diária, Semanal e Mensal*.
  * **Grade de Rotina Semanal (Seg–Dom):** Definição de KM por dia da semana (ex.: deslocamento casa-trabalho).
  * **Comparador de Veículos:** Comparativo financeiro lado a lado entre veículos da garagem.
* 🩺 **Saúde das Peças & Cofrinho de Manutenção:**
  * Barras de progresso de desgaste com previsão estimada de troca e alertas locais (`expo-notifications`).
  * **Passivo Ideal & Plano de Reserva:** Calcula quanto o usuário já deveria ter guardado pelo desgaste atual e gera metas de economia (`R$/km`, `R$/dia`, `R$/semana` e `R$/mês`).
* 📅 **Diário de Rodagem & Simulador de Viagem:** Registro de KM rodada por dia, semana, mês ou datas específicas no calendário (com trava para datas futuras) e relatório completo de desgaste no período.
* 🧾 **Histórico de Manutenções & Dossiê PDF para Revenda:** Registro de revisões com anexo de fotos de notas/peças, reset automático do ciclo de desgaste e exportação de **Relatório PDF** para valorização na revenda.
* 💼 **Modo Trabalho (Apps & Entregas):** Cálculo de *Faturamento/KM, Custo Real/KM, Lucro Líquido Total, Lucro/KM* e *Tarifa Mínima Ideal/KM*.
* 💾 **Backup & Restauração Portátil:** Exportação e importação completa do banco SQLite + fotos anexadas em arquivo único.

---

## 🏗️ Arquitetura do Projeto

```text
wisekm-mobile/
├── docs/                           # Especificação técnica e roadmap detalhado (.md e .docx)
├── src/
│   ├── app/                        # Rotas baseadas em arquivos (Expo Router)
│   │   ├── (tabs)/                 # Navegação principal (Dashboard, Saúde, Simulador, Diário, Trabalho)
│   │   ├── veiculos/               # Gerenciamento da garagem multi-veículos e FIPE
│   │   ├── custos/                 # Hub de importação (IA / Templates / Manual) e formulários
│   │   ├── manutencoes/            # Histórico real, fotos e exportação de Dossiê PDF
│   │   └── configuracoes/          # Backup e restauração portátil
│   ├── core/                       # Regras de negócio puras (TypeScript desacoplado de UI)
│   │   ├── calculadora.ts          # Motor matemático paramétrico
│   │   ├── catalogoCustos.ts       # Catálogo mestre de peças e despesas
│   │   ├── templatesPerfis.ts      # Perfis de custo pré-definidos
│   │   └── validadorDatas.ts       # Regras de integridade temporal
│   ├── db/                         # Persistência local (expo-sqlite + Drizzle ORM)
│   ├── services/                   # Integrações nativas e externas (FIPE, IA, PDF, Notificações, Backup)
│   └── components/                 # Componentes reutilizáveis estilizados com NativeWind
└── README.md