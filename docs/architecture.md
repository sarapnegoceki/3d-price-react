# Arquitetura frontend MVVM do 3D Price

O frontend usa **Model–View–ViewModel (MVVM)** com React. As Views exibem dados e encaminham eventos aos comandos de um ViewModel. Os ViewModels mantêm o estado da apresentação e coordenam os Models e os serviços. Os Models contêm dados e regras independentes de React.

A API Express permanece separada em `server/`. As regras de `shared/` fazem parte do Model e podem ser usadas pelo navegador e pelo servidor, sem duplicar a validação do conteúdo.

## Mapa do projeto

```text
src/
  app/
    App.jsx                           Conecta AppView ao ViewModel e isola cada conta
  views/
    AppView.jsx                       Estrutura e navegação
    CalculatorView.jsx                Formulário e resultado do cálculo
    PrinterPickerView.jsx             Seletor e ficha de impressora
    SettingsView.jsx                  Cadastros, custos e identidade visual
    HistoryView.jsx                   Histórico de orçamentos
    AccountMenuView.jsx               Conta e acesso
    WorkspaceNoticeView.jsx           Avisos e ações de recuperação
  viewmodels/
    useAppViewModel.js                Estado da aplicação e apresentação da navegação
    useStudioViewModel.js             Composição dos ViewModels de cada tela
    useCalculatorViewModel.js         Rascunho, seleção e comandos de cálculo
    useQuotesViewModel.js             Peças, edição, salvamento e exportação
    useSettingsViewModel.js           Formulários e comandos de configuração
    useAuthViewModel.js               Estado da sessão e comandos de autenticação
    useWorkspaceViewModel.js          Carregamento, salvamento e recuperação
    useToastViewModel.js              Estado dos avisos temporários
    createPrinterPickerViewModel.js   Dados e bindings do seletor de impressoras
    createAccountViewModel.js         Dados da conta e proteção antes do logout
    createWorkspaceNoticeViewModel.js Mensagens e ações conforme o salvamento
  models/
    printerCatalog.js                Catálogo público e referências de potência
    quoteModel.js                     Construção de itens, clientes e orçamentos
    workspaceQueue.js                 Fila de gravação, versões e conflitos
  services/
    authService.js                    HTTP de sessão e logout
    workspaceService.js               Repositório HTTP e leitura de dados legados
    browserService.js                 Download, clipboard e leitura de arquivos
    quoteExportService.js             Abertura da janela e carregamento do PDF
    quoteDocument.js                  Documento de impressão carregado sob demanda
  assets/                             Imagens
  styles/                             Sass e entrada independente do Tailwind
  main.jsx                            Entrada do frontend
shared/
  calculator.js                       Cálculo, taxas e tratamento dos campos
  quotes.js                           Totais, desconto e serialização CSV
  workspace.js                        Padrões e validação de backups
server/                               API, autenticação, PostgreSQL em produção e SQLite local
tests/
  client/                             Views, ViewModels, serviços e limites MVVM
  domain/                             Regras, compatibilidade e catálogo
  server/                             API, autenticação e persistência
  fixtures/                           Resultados da versão v5.1
public/                               Arquivos estáticos
docs/                                 Arquitetura e referências do catálogo
```

## Fluxo de execução

```mermaid
flowchart LR
    View[View em JSX] -->|Eventos nos bindings e comandos| VM[ViewModel]
    VM -->|Dados preparados e estado| View
    VM --> Model[Model: shared e src/models]
    VM --> Services[Serviços e repositórios]
    Services --> Model
    Services -->|HTTP /api| API[API Express]
    API --> Shared[Validação em shared]
    API --> Database[(PostgreSQL ou SQLite)]
```

As setas entre View e ViewModel representam a troca de dados e eventos. A importação do ViewModel acontece na composição em `src/app/App.jsx`; a View recebe seu contrato por propriedade.

## Responsabilidades e limites

**Model — `shared/` e `src/models/`.** Cálculos, catálogo, construção dos registros de orçamento, validação e controle da fila. Não importa React, Views, ViewModels ou serviços. Não acessa DOM nem armazenamento do navegador. A fila recebe uma função `put`, mantendo o transporte HTTP fora do Model.

**ViewModel — `src/viewmodels/`.** Hooks React para estado observável, bindings de formulário, seleção, validação das ações e comandos. Funções `create*ViewModel` preparam apresentações derivadas que não precisam de estado próprio. Nenhum ViewModel importa componentes JSX.

**View — `src/views/`.** Componentes de apresentação que recebem uma propriedade `viewModel`. Podem mapear listas, aplicar classes e mostrar campos condicionais. Totais, opções do catálogo, identificação da referência de potência e decisões de recuperação chegam preparados. As Views não importam Models, serviços ou ViewModels e não executam requisições, persistência ou gerenciamento do estado da aplicação.

**Serviços — `src/services/`.** Integrações de HTTP e APIs do navegador. Podem usar Models para validar respostas, mas não importam Views, ViewModels ou React. A renderização do documento de impressão fica nessa camada por ser uma exportação para uma janela independente, sem uma árvore React.

**Composição — `src/app/`.** `App` conecta a View principal ao seu ViewModel. A identidade da conta é a chave da composição: mudar de conta remonta os ViewModels, descartando rascunhos e seleções da identidade anterior.

Os ViewModels permanecem montados durante a navegação entre calculadora, configurações e histórico. Isso mantém os rascunhos de formulários e a lista de peças ao trocar de tela.

## Contratos por tela

`useStudioViewModel` entrega contratos separados:

- `calculator`: resultado, campos, itens e total do orçamento, composição de custos, comandos e o ViewModel `printerPicker`.
- `settings`: cadastros, campos, logo e comandos de configuração. O desgaste efetivo de cada impressora já vem resolvido.
- `history`: orçamentos e comandos de abrir, duplicar, excluir e exportar.
- `quotes`: estado e comandos usados pela composição para gerenciar os itens e os orçamentos.

`useAppViewModel` acrescenta navegação, status lateral, rodapé, avisos, conta e os contratos das telas. O menu da conta recebe um comando de saída que tenta salvar alterações pendentes antes de encerrar a sessão.

As Views recebem apenas o contrato correspondente. Nenhuma tela recebe o estado geral do workspace ou funções brutas como `setSettings` e `setDraft`.

## Serviços substituíveis

`useAuthViewModel({ service })` aceita o serviço de autenticação. Seu contrato contém `readSession(signal)` e `signOut(csrfToken)`.

`useWorkspaceViewModel(auth, { repository })` aceita o repositório do conteúdo. Seu contrato contém `load({ ownerId, signal })`, `save({ ownerId, csrfToken, settings, version })` e `readLegacySettings()`.

Os serviços reais são os padrões da aplicação. Os testes podem passar implementações em memória para exercitar os ViewModels sem HTTP. O modo visitante não consulta o repositório nem o armazenamento legado; os ajustes continuam apenas na memória da aba.

## Onde fazer cada alteração

| Alteração                              | Local                                                      |
| -------------------------------------- | ---------------------------------------------------------- |
| Fórmulas, duração ou taxas             | `shared/calculator.js`                                     |
| Totais e desconto                      | `shared/quotes.js`                                         |
| Forma dos registros de orçamento       | `src/models/quoteModel.js`                                 |
| Validação de conteúdo e backups        | `shared/workspace.js`                                      |
| Especificações de impressora           | `src/models/printerCatalog.js` e `docs/printer-catalog.md` |
| Indicação de potência, grupos e tensão | `src/viewmodels/createPrinterPickerViewModel.js`           |
| Layout de uma tela                     | `src/views/`                                               |
| Estado ou comando de uma tela          | O ViewModel correspondente em `src/viewmodels/`            |
| Sessão e salvamento no frontend        | ViewModels de autenticação/workspace e `src/services/`     |
| Rotas e autorização no servidor        | `server/auth/` e `server/workspace/`                       |
| Consultas e estrutura do banco         | `server/postgres-storage.js` e `server/storage.js`         |
| Aparência e responsividade             | `src/styles/`                                              |

## Validação e execução

Os comandos continuam na raiz: `npm run dev`, `npm test`, `npm run build` e `npm start`. O ambiente permanece no `.env`, o build em `dist/` e as rotas HTTP mantêm seus endereços.

`npm test` inclui `tests/client/mvvm-boundaries.test.js`, que verifica os limites de importação entre as camadas. Também verifica ViewModels com serviços substituídos, decisões de recuperação e logout, visitantes sem armazenamento, persistência de rascunhos, catálogo, edição e duplicação de orçamentos e PDF. Os testes de domínio e API continuam cobrindo paridade com a v5.1, validação, autenticação e isolamento de contas.

O build verifica os imports, assets e estilos. O Tailwind procura classes em todos os componentes JSX de `src/`; configurações, histórico e o documento de impressão continuam sendo carregados sob demanda.

## Infraestrutura

O frontend MVVM mantém seus contratos de API. No servidor, as rotas aguardam o armazenamento assíncrono: PostgreSQL/Neon em produção e SQLite no desenvolvimento sem DATABASE_URL. As sessões também ficam no banco. O guia de publicação, variáveis de ambiente e GitHub Actions está em [deployment.md](deployment.md).
