# 3D Price — React + Sass + Tailwind CSS

**[Acessar o 3D Price React](https://sarapnegoceki.github.io/3d-price-react/)** · [Versão original v5.1](https://github.com/sarapnegoceki/3d-price/releases/tag/v5.1)

Calculadora gratuita de impressão 3D em React, Vite, Sass e Tailwind CSS. Preserva a logo, o visual responsivo e os cálculos da v5.1. O repositório original `3d-price` permanece independente.

## Acesso gratuito e armazenamento

- **Sem login:** calculadora completa, valores de filamento e impressora ajustáveis, taxas, custos, múltiplas peças, personalização do PDF, impressão/PDF e cópia do resumo. Os ajustes ficam apenas na memória da aba: não há gravação em `localStorage`, `sessionStorage` ou no backend. Recarregar a página descarta os ajustes. A calculadora abre mesmo enquanto a conta está sendo verificada ou se o backend estiver indisponível.
- **Com Google:** os mesmos recursos gratuitos, mais cadastro de filamentos e impressoras, histórico de orçamentos, configurações persistentes, backup JSON e exportação CSV. Os dados são isolados por conta e as rotas de armazenamento exigem autenticação no servidor.

O login é necessário apenas para guardar e recuperar dados. Não há cobrança de assinatura nem integração com AdSense implementada.

## Impressoras do catálogo público

A calculadora oferece doze modelos de Bambu Lab, Creality, Anycubic, ELEGOO e Flashforge, agrupados por marca e disponíveis também sem login. Cada ficha traz volume de impressão, velocidade máxima, potência nominal/máxima, links oficiais e data de consulta. A A1 mini e a A1 usam inicialmente médias de ensaio em PLA publicadas pela Bambu Lab. Nos demais modelos, a potência nominal aparece como referência explícita, editável, sem ser apresentada como consumo médio. As Flashforge Adventurer 5M, 5M Pro e AD5X distinguem velocidade de impressão e de deslocamento conforme os manuais da marca.

O campo **Potência usada no cálculo** permite informar o consumo medido da impressora. Os modelos com potência nominal diferente por tensão mostram as opções documentadas. Cadastros antigos são preservados; selecionar um modelo já utilizado mantém seus ajustes. As referências completas e os critérios de cálculo estão em [docs/printer-catalog.md](docs/printer-catalog.md).

## Executar

Requer Node.js 24 LTS e npm.

```sh
npm ci
cp .env.example .env
npm run dev
```

Abra `http://localhost:5173/3d-price-react/`. O comando inicia o backend Node.js na porta 3001 e o Vite na 5173. Use o hostname `localhost` também no Google Cloud. Sem as credenciais, a calculadora funciona e o login permanece desativado.

O Vite usa a porta de `APP_URL`. Se outro projeto ocupar a 5173, altere o `.env`, por exemplo para `APP_URL=http://localhost:5174/3d-price-react/`, e cadastre também `http://localhost:5174/api/auth/google/callback` nos URIs de redirecionamento do cliente Google. Reinicie os servidores após alterar o `.env`.

```sh
npm test
npm run build
npm run preview
```

`npm run build` gera o site estático em `dist/`. O Tailwind é compilado pelo plugin do Vite; não depende de CDN nem executa um gerador de CSS no navegador. Histórico, configurações e o documento para impressão são carregados sob demanda. Isso organiza o carregamento; React também adiciona seu próprio runtime, portanto a migração não implica menor JavaScript que a versão original em HTML/JS.

## Login com Google

O fluxo usa OAuth 2.0/OpenID Connect no backend, com PKCE, `state`, `nonce` e validação do ID token pela biblioteca oficial do Google. O navegador recebe apenas um cookie de sessão `HttpOnly`, com `SameSite=Lax` e `Secure` em produção. Os tokens do Google não são enviados ao frontend nem persistidos. A saída da conta invalida a sessão no servidor e exige um token CSRF e a origem correta.

Para habilitar o login local:

1. Abra o [Google Cloud Console](https://console.cloud.google.com/) e crie ou selecione um projeto.
2. Em **Google Auth Platform → Branding**, configure o nome `3D Price` e os e-mails de suporte. Em **Audience**, selecione o público apropriado e adicione sua conta como usuário de teste enquanto o aplicativo estiver em teste.
3. Em **Clients**, crie um cliente OAuth do tipo **Web application / Aplicativo da Web**. Cadastre exatamente este **URI de redirecionamento autorizado**: `http://localhost:5173/api/auth/google/callback`. O login usa apenas os escopos `openid`, `email` e `profile`.
4. Copie `.env.example` para `.env`, se ainda não tiver feito isso, e preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. Gere um segredo de sessão com o comando abaixo e coloque o resultado em `SESSION_SECRET`:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
   ```

5. Reinicie `npm run dev`, abra `http://localhost:5173/3d-price-react/` e clique em **Entrar com Google**. Sem uma configuração de credenciais válida no Google Cloud, não é possível concluir um login real.

As credenciais ficam exclusivamente no `.env` ou no gerenciador de segredos da hospedagem; não use o prefixo `VITE_`. O `.env` e o banco são ignorados pelo Git. O passo a passo segue a [documentação do Google para OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

Usuários, sessões, configurações e orçamentos ficam em `DATABASE_PATH` (padrão `.data/3d-price.sqlite`). O usuário é identificado pelo `sub` imutável do Google, com ID interno próprio; mudanças de e-mail não criam uma segunda conta. Novas contas recebem `plan=free`, mantido no servidor por compatibilidade. Todos os recursos são gratuitos: visitantes calculam com dados temporários e contas autenticadas podem guardar seu conteúdo no backend.

## Testar login e conteúdo localmente

Para este teste, Node.js e SQLite são suficientes. O projeto Firebase Spark não precisa ser configurado nem conectado. O banco roda no mesmo computador do backend; apenas o login OAuth se comunica com o Google e precisa de internet.

1. Com as credenciais e o `SESSION_SECRET` já preenchidos no `.env`, execute `npm run dev`. Esse comando mantém frontend e backend funcionando juntos. Se estiverem abertos em terminais separados, encerre essas instâncias antes de iniciar o comando conjunto.
2. Em outro terminal, execute `npm run check:local` para conferir a configuração, a API e a conexão do frontend. O diagnóstico não mostra credenciais, cookies ou dados pessoais.
3. Abra `http://localhost:5173/3d-price-react/`, clique em **Entrar com Google** e conclua o acesso com sua conta. Confira o callback autorizado no Google: `http://localhost:5173/api/auth/google/callback`.
4. Altere um filamento ou a empresa em **Configurações** e salve um orçamento na calculadora. Aguarde o aviso **Dados salvos na sua conta.**
5. Recarregue a página e confira **Orçamentos salvos**. Depois saia, entre novamente com a mesma conta e confirme que o conteúdo voltou. Reiniciar o backend também preserva o conteúdo no SQLite.
6. Entre com outra conta: ela terá configurações e histórico próprios. Ao sair, você volta a uma calculadora temporária com os valores padrão, sem acesso aos dados da conta anterior.
7. Sem login, altere o preço do filamento, o consumo da impressora e outros valores. Confira o cálculo e o PDF; não há botões para salvar orçamento, cadastrar impressoras/filamentos ou gerenciar backups. Recarregue e confirme o retorno aos padrões.

Nas contas autenticadas, as alterações em configurações e no histórico são salvas automaticamente, com um pequeno intervalo entre edições. Campos de cálculo e peças ainda não adicionadas a um orçamento salvo permanecem apenas na aba. O conteúdo da conta não é gravado no `localStorage` do visitante. Dados antigos do navegador só entram na conta ao escolher **Importar dados antigos deste navegador** e confirmar a substituição, ou ao importar um backup em **Configurações**.

O salvamento exige a conta autenticada, a origem e o token CSRF corretos. Cada alteração informa a versão carregada: se outra aba já salvou uma versão mais nova, o servidor rejeita a gravação em vez de sobrescrevê-la. A interface mantém as alterações pendentes, oferece exportação de backup e pede confirmação antes de recarregar descartando essas alterações. Requisições de uma aba com outra identidade também são rejeitadas. O limite de cada envio é 5 MB, incluindo logo e histórico.

Rotas disponíveis:

| Método e rota                   | Finalidade                                         |
| ------------------------------- | -------------------------------------------------- |
| `GET /api/health`               | Verificação de disponibilidade                     |
| `GET /api/auth/session`         | Conta atual e token CSRF para sair                 |
| `GET /api/auth/google`          | Início do login Google                             |
| `GET /api/auth/google/callback` | Retorno OAuth validado pelo servidor               |
| `POST /api/auth/logout`         | Encerra a sessão; requer `Origin` e `X-CSRF-Token` |
| `GET /api/account`              | Conta e plano; exige sessão autenticada            |
| `GET /api/workspace`            | Carrega configurações e orçamentos da conta        |
| `PUT /api/workspace`            | Salva o conteúdo validado com controle de versão   |

As duas rotas de conteúdo exigem `X-Workspace-Owner` igual ao ID da sessão. A gravação também exige `Origin`, `X-CSRF-Token` e um corpo `{ "settings": ..., "version": ... }`. O servidor sempre escolhe a conta pela sessão, nunca por um ID arbitrário enviado pelo cliente.

O campo `plan` não bloqueia funcionalidades nem representa uma assinatura. A autorização de leitura e gravação depende da sessão autenticada, validada no backend, além dos controles da interface.

## Executar o backend em produção

O Node.js serve a API em `/api` e o frontend de `dist/` no caminho definido por `APP_URL`. Use HTTPS no proxy reverso e configure, no ambiente da hospedagem:

```dotenv
NODE_ENV=production
APP_URL=https://seu-dominio.com/3d-price-react/
PORT=3001
DATABASE_PATH=/caminho/volume-privado/3d-price.sqlite
TRUST_PROXY_HOPS=1
```

Defina também as credenciais Google e um `SESSION_SECRET` aleatório. `TRUST_PROXY_HOPS=1` pressupõe exatamente um proxy confiável; ajuste à topologia real e impeça o acesso público direto à porta Node.js. Cadastre no cliente Google o callback `https://seu-dominio.com/api/auth/google/callback`. Se mudar `APP_URL`, gere novamente o build para que o caminho dos assets acompanhe o endereço.

```sh
npm ci
npm run build
npm start
```

Persista o arquivo SQLite em um volume privado, incluindo os arquivos auxiliares durante backups consistentes. Esta configuração usa uma única instância Node.js; múltiplas réplicas exigirão um banco e um armazenamento de sessões compartilhados. `npm run preview` serve somente o frontend estático; use `npm run dev` para testar o login local.

O workflow existente continua publicando somente o frontend no **GitHub Pages**, que não executa este backend Node.js. O login público depende da implantação do servidor. A opção preparada aqui é servir frontend e API juntos na mesma origem; nenhuma implantação ou alteração de domínio foi realizada.

## Estilos

Os estilos próprios usam Sass na sintaxe SCSS. O Vite compila os módulos com `sass-embedded` e minifica o CSS de produção com Lightning CSS. Não é necessário executar um compilador separado: `npm run dev` acompanha as alterações e `npm run build` gera o CSS final.

- `src/styles/index.scss` carrega os módulos com `@use`, uma única vez.
- `src/styles/_tokens.scss` centraliza cores e espaçamentos; as variáveis Sass são resolvidas na compilação.
- `src/styles/_mixins.scss` e `src/styles/_responsive.scss` reúnem os breakpoints e as adaptações de tela.
- Os demais módulos separam estilos básicos, estrutura, componentes compartilhados, calculadora, configurações, histórico e acessibilidade.
- `src/styles/tailwind.css` mantém o tema e os utilitários Tailwind em uma entrada independente, importada antes do SCSS em `src/main.jsx`. A ordem das camadas continua `theme, base, components, utilities`.

O Tailwind v4 [não foi projetado para ser processado com Sass](https://tailwindcss.com/docs/compatibility#sass-less-and-stylus). Por isso, os módulos SCSS usam declarações próprias, sem `@apply` ou imports do Tailwind. Para alterar o visual, edite os arquivos fonte; `dist/` é gerado automaticamente. Sass organiza a manutenção, enquanto a remoção de regras redundantes e a minificação reduzem o CSS enviado ao navegador.

## Recursos

- Cálculos por quantidade, tempo HH:MM, filamento, perdas, energia, desgaste, mão de obra, acabamento, embalagem, extras e markup.
- Venda direta e taxas editáveis de Mercado Livre e Shopee.
- Com login: filamentos e impressoras com cadastro, edição, exclusão e desgaste individual. Sem login: valores ajustáveis para o cálculo atual.
- Orçamentos com múltiplos itens, edição e remoção de itens, cliente, desconto, prazo e observações.
- Com login: salvar, abrir, atualizar, duplicar e excluir orçamentos; exportar CSV. Copiar resumo está disponível para todos.
- Logo própria no orçamento, contatos da empresa e validade.
- Prévia do orçamento com **Imprimir / salvar PDF**, usando a impressão do navegador.
- Com login: backup JSON e importação. Restauração dos padrões disponível para todos, mantendo o histórico da conta quando houver.

## Dados e compatibilidade

Mantém o formato dos backups e reconhece as chaves antigas `3dprice.v2` e `3dprice.v1` apenas para importação explícita após o login. Para levar dados de outro navegador ou dispositivo, exporte o backup na versão original, entre com Google e importe em **Configurações** na versão React.

Os dois sites GitHub Pages usam o mesmo domínio `sarapnegoceki.github.io`. Esta versão não lê nem altera o armazenamento antigo durante o uso público, preservando os dados da versão original. Ao entrar, o conteúdo vem exclusivamente da conta no backend; dados locais antigos podem ser importados com confirmação. No teste local, o banco permanece no computador que executa Node.js; seu conteúdo só estará acessível online quando esse backend for hospedado.

Importações inválidas são rejeitadas antes de substituir os dados. Taxas adicionais que tornam a venda matematicamente inviável impedem salvar um preço inválido. As taxas de marketplace continuam sendo referências editáveis da v5.1, sem atualização comercial nesta migração.

## Organização — MVVM

O frontend segue **Model–View–ViewModel (MVVM)**. As Views recebem dados e comandos por `viewModel`; os ViewModels mantêm estado e coordenam as ações. Os Models concentram as regras e os dados, enquanto os serviços cuidam de HTTP e recursos do navegador. A API Express permanece em `server/`.

| Camada ou pasta                                   | Responsabilidade                                                                 |
| ------------------------------------------------- | -------------------------------------------------------------------------------- |
| `src/views/`                                      | Componentes JSX de apresentação, sem acesso direto a Models ou serviços          |
| `src/viewmodels/`                                 | Estado React, bindings de formulário, comandos e dados preparados para cada tela |
| `src/models/`                                     | Catálogo, construção de orçamentos e fila de gravação independente da interface  |
| `shared/`                                         | Regras de cálculo, totais, padrões e validação compartilhada de conteúdo         |
| `src/services/`                                   | API de autenticação, repositório de conteúdo, arquivos, clipboard e PDF          |
| `src/app/`                                        | Conexão entre a View principal e seu ViewModel, com isolamento por conta         |
| `src/assets/`, `src/styles/`                      | Imagens e estilos                                                                |
| `server/auth/`, `server/workspace/`               | Autenticação e rotas de conteúdo                                                 |
| `server/config.js`, `server/storage.js`           | Ambiente e persistência SQLite                                                   |
| `tests/client/`, `tests/domain/`, `tests/server/` | Testes de ViewModels, Views, limites MVVM, regras e API                          |
| `tests/fixtures/`                                 | Resultados de referência da v5.1                                                 |
| `public/`, `docs/`                                | Arquivos estáticos e documentação                                                |

O mapa completo, os contratos entre camadas e o guia de onde fazer cada alteração estão em [docs/architecture.md](docs/architecture.md). Build, banco, segredos e dependências não entram no Git.

## Validação e publicação

Os testes incluem 33 cenários de cálculo gerados a partir do código original v5.1: venda direta, Mercado Livre, faixas da Shopee, quantidades, minutos, custos extras e desgaste individual. Também verificam descontos, backups antigos, dados inválidos, CSV e escape dos textos no documento de impressão.

Os testes de autenticação verificam login, troca do ID da sessão, rejeição de `state` alterado ou expirado, proteção CSRF, logout, persistência e limite de tentativas. A verificação de ID tokens é testada com assinaturas RSA reais, incluindo assinatura inválida, expiração, emissor, audiência, `nonce` e e-mail não verificado. As trocas HTTP com o Google são simuladas; o teste com uma conta real depende das credenciais configuradas no console.

Os testes de conteúdo verificam isolamento entre usuários, persistência após reiniciar o banco, rejeição de payloads inválidos e conflitos de versão. No frontend, os testes usam React em Strict Mode com um navegador simulado para conferir acesso público durante indisponibilidade da autenticação, ajustes temporários sem acesso a armazenamento ou API de conteúdo, bloqueio das ações de armazenamento para visitantes, troca de conta, respostas atrasadas, falha e repetição do salvamento, proteção de alterações pendentes e importação explícita dos dados antigos.

A configuração segue as documentações oficiais do [Tailwind com Vite](https://tailwindcss.com/docs/installation/using-vite) e do [Vite no GitHub Pages](https://vite.dev/guide/static-deploy.html#github-pages).

Em **Settings → Pages**, a origem é **GitHub Actions**. O workflow `.github/workflows/deploy.yml` instala as dependências pelo lockfile, executa os testes, gera o build e publica `dist/` a cada push em `main`. Não requer tokens pessoais nem credenciais no código.
