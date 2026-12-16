# Publicação no Render com Neon

A aplicação usa um **Web Service Node.js no Render** para servir o frontend de `dist/` e a API `/api` no mesmo endereço HTTPS. O banco PostgreSQL da Neon guarda usuários, sessões, configurações e orçamentos. O banco de produção começa vazio; nenhum dado do SQLite local é enviado automaticamente.

O fluxo de publicação é: push na `main` → testes com PostgreSQL → build → deploy do mesmo commit no Render → confirmação de saúde e versão. Pull requests executam testes e build, sem publicar.

## 1. Criar o banco na Neon

1. Crie um projeto e um banco para o 3D Price na [Neon](https://console.neon.tech/), na região AWS US East 1 para acompanhar o serviço do Render em Virginia.
2. Em **Connect**, copie a conexão PostgreSQL com **Connection pooling** habilitado e TLS (`sslmode=require`). Essa conexão será o `DATABASE_URL` do backend.
3. Guarde a conexão no ambiente do Render. Ela não é uma variável `VITE_` e não entra no GitHub nem no frontend.

O backend usa um pool de até cinco conexões e verifica o certificado TLS para hosts remotos. Na primeira inicialização, cria as tabelas vazias `users`, `sessions` e `workspaces`. Um bloqueio transacional serializa a criação durante deploys simultâneos. Esse bootstrap inicial não substitui migrações versionadas para futuras alterações da estrutura.

As gravações de conteúdo usam comparação de versão no próprio PostgreSQL. Duas abas não conseguem sobrescrever silenciosamente a mesma versão. Sessões também ficam no PostgreSQL, incluindo expiração e encerramento.

## 2. Criar o serviço no Render

No [Render](https://dashboard.render.com/), use **New → Blueprint** e selecione este repositório e a branch `main`. O arquivo `render.yaml` define:

| Campo              | Valor                                       |
| ------------------ | ------------------------------------------- |
| Tipo               | Web Service                                 |
| Runtime            | Node.js 24                                  |
| Região             | Virginia                                    |
| Build              | `npm ci --include=dev && npm run build`     |
| Start              | `npm start`                                 |
| Health check       | `/api/health`                               |
| Auto-deploy nativo | Off; o GitHub Actions controla a publicação |

Preencha as variáveis solicitadas pelo Blueprint:

| Variável               | Valor                                 |
| ---------------------- | ------------------------------------- |
| `DATABASE_URL`         | Conexão PostgreSQL da Neon com TLS    |
| `GOOGLE_CLIENT_ID`     | Cliente OAuth Google da aplicação     |
| `GOOGLE_CLIENT_SECRET` | Segredo desse cliente                 |
| `SESSION_SECRET`       | Gerado automaticamente pelo Blueprint |

`NODE_ENV=production` e `TRUST_PROXY_HOPS=1` também estão definidos no Blueprint. O Render fornece `PORT`, `RENDER_EXTERNAL_URL` e `RENDER_GIT_COMMIT`. A aplicação escuta em `0.0.0.0`; a URL externa é usada tanto pelo build quanto pelo backend, com o frontend na raiz.

O Blueprint começa no plano Free. Esse plano suspende serviços inativos e pode demorar para responder ao primeiro acesso. Escolha um plano pago no painel se precisar manter a aplicação disponível continuamente. [Limites do plano gratuito](https://render.com/docs/free).

Para usar um domínio próprio, configure `APP_URL=https://seu-dominio.com/` no serviço antes do build e cadastre o mesmo domínio no Google.

## 3. Autorizar o endereço no Google

No cliente OAuth do [Google Cloud Console](https://console.cloud.google.com/), acrescente o endereço exato:

```text
https://SEU-SERVICO.onrender.com/api/auth/google/callback
```

Mantenha o callback local se ainda usar desenvolvimento no computador. Se o consentimento Google estiver em modo de teste, adicione as contas que usarão o aplicativo como usuários de teste.

## 4. Configurar o GitHub Actions

No serviço Render, abra **Settings → Deploy Hook** e copie sua URL. Em **Settings → Secrets and variables → Actions** do repositório GitHub, configure:

| Tipo                | Nome                     | Valor                                                                     |
| ------------------- | ------------------------ | ------------------------------------------------------------------------- |
| Repository secret   | `RENDER_DEPLOY_HOOK_URL` | URL secreta de Deploy Hook do Render                                      |
| Repository variable | `RENDER_APP_URL`         | URL pública da aplicação, por exemplo `https://SEU-SERVICO.onrender.com/` |

O deploy hook é uma credencial: coloque-o no secret, sem publicá-lo no código ou em logs. O workflow não precisa da senha da Neon nem das credenciais Google; esses valores ficam no Render.

A cada push na `main`, `.github/workflows/deploy.yml`:

1. Instala dependências e sobe um PostgreSQL 17 descartável no runner.
2. Executa todos os testes, incluindo concorrência de gravações, sessões e API contra PostgreSQL.
3. Gera o frontend.
4. Usa o deploy hook com `ref` igual ao SHA testado.
5. Aguarda `/api/health` informar `status=ok` e o mesmo `commit`.

O deploy não é marcado como concluído apenas por receber o pedido. Se o banco estiver indisponível, a versão ainda for a anterior ou o prazo expirar, a action falha. O script evita imprimir a URL secreta.

O auto-deploy nativo do Render permanece desligado para evitar uma segunda publicação fora desse fluxo. Um deploy manual específico também pode desligá-lo, conforme a documentação do Render.

## 5. Conferir o primeiro acesso

- Abra o endereço do Render e faça um cálculo sem login.
- Entre com Google, salve um orçamento e recarregue para confirmar a persistência.
- Saia e entre novamente: o orçamento deve continuar na conta.
- Confira o workflow na aba **Actions** após um push na `main`. O deploy deve apontar para o mesmo SHA em `/api/health`.

## Desenvolvimento e testes

Sem `DATABASE_URL`, o desenvolvimento mantém SQLite em `DATABASE_PATH`. O arquivo local existente é preservado. Em produção, `DATABASE_URL` é obrigatória; a aplicação não cria um SQLite temporário no Render.

Para testar PostgreSQL fora do CI, use um banco exclusivo de testes e defina `TEST_DATABASE_URL` antes de `npm test`. Cada teste cria um schema temporário com nome aleatório e remove apenas esse schema ao terminar. Não use a URL de produção para testes. Sem essa variável, os três testes de integração PostgreSQL são ignorados localmente; o CI exige a variável e os executa.

## Referências

- [Render: Blueprint YAML](https://render.com/docs/blueprint-spec)
- [Render: deploy hooks e GitHub Actions](https://render.com/docs/deploy-hooks)
- [Render: variáveis disponíveis no build e no runtime](https://render.com/docs/environment-variables)
- [Neon: conexões com pooling](https://neon.com/docs/connect/connection-pooling)
- [node-postgres: TLS](https://node-postgres.com/features/ssl)
