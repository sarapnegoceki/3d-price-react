# 3D Price — React + Sass + Tailwind CSS

**[Acessar o 3D Price React](https://sarapnegoceki.github.io/3d-price-react/)** · [Versão original v5.1](https://github.com/sarapnegoceki/3d-price/releases/tag/v5.1)

Migração da calculadora de impressão 3D para React, Vite, Sass e Tailwind CSS. Preserva a logo, o visual responsivo, os cálculos e os recursos locais da v5.1. O repositório original `3d-price` permanece independente.

## Executar

Requer Node.js 24 LTS e npm.

```sh
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite, incluindo `/3d-price-react/`.

```sh
npm test
npm run build
npm run preview
```

`npm run build` gera o site estático em `dist/`. O Tailwind é compilado pelo plugin do Vite; não depende de CDN nem executa um gerador de CSS no navegador. Histórico, configurações e o documento para impressão são carregados sob demanda. Isso organiza o carregamento; React também adiciona seu próprio runtime, portanto a migração não implica menor JavaScript que a versão original em HTML/JS.

## Estilos

Os estilos próprios usam Sass na sintaxe SCSS. O Vite compila os módulos com `sass-embedded` e minifica o CSS de produção com Lightning CSS. Não é necessário executar um compilador separado: `npm run dev` acompanha as alterações e `npm run build` gera o CSS final.

- `styles.scss` carrega os módulos com `@use`, uma única vez.
- `styles/_tokens.scss` centraliza cores e espaçamentos; as variáveis Sass são resolvidas na compilação.
- `styles/_mixins.scss` e `styles/_responsive.scss` reúnem os breakpoints e as adaptações de tela.
- Os demais módulos separam estilos básicos, estrutura, componentes compartilhados, calculadora, configurações, histórico e acessibilidade.
- `styles/tailwind.css` mantém o tema e os utilitários Tailwind em uma entrada independente, importada antes do SCSS em `main.jsx`. A ordem das camadas continua `theme, base, components, utilities`.

O Tailwind v4 [não foi projetado para ser processado com Sass](https://tailwindcss.com/docs/compatibility#sass-less-and-stylus). Por isso, os módulos SCSS usam declarações próprias, sem `@apply` ou imports do Tailwind. Para alterar o visual, edite os arquivos fonte; `dist/` é gerado automaticamente. Sass organiza a manutenção, enquanto a remoção de regras redundantes e a minificação reduzem o CSS enviado ao navegador.

## Recursos preservados

- Cálculos por quantidade, tempo HH:MM, filamento, perdas, energia, desgaste, mão de obra, acabamento, embalagem, extras e markup.
- Venda direta e taxas editáveis de Mercado Livre e Shopee.
- Filamentos e impressoras: adicionar, editar, excluir e configurar desgaste individual.
- Orçamentos com múltiplos itens, edição e remoção de itens, cliente, desconto, prazo e observações.
- Salvar, abrir, atualizar, duplicar e excluir orçamentos; exportar CSV e copiar resumo.
- Logo própria no orçamento, contatos da empresa e validade.
- Prévia do orçamento com **Imprimir / salvar PDF**, usando a impressão do navegador.
- Backup JSON, importação e restauração dos padrões, mantendo o histórico.

## Dados e compatibilidade

Mantém o formato dos backups e as chaves `3dprice.v2` e `3dprice.v1` da versão anterior. Para levar dados de outro navegador ou dispositivo, exporte o backup na versão original e importe em **Configurações** na versão React.

Os dois sites GitHub Pages usam o mesmo domínio `sarapnegoceki.github.io`. No mesmo navegador, compartilham o armazenamento local por compatibilidade; mudanças nos dados podem aparecer nas duas versões. Faça um backup antes de testar. Não há sincronização entre dispositivos, autenticação, backend ou pagamentos nesta etapa.

Importações inválidas são rejeitadas antes de substituir os dados. Taxas adicionais que tornam a venda matematicamente inviável impedem salvar um preço inválido. As taxas de marketplace continuam sendo referências editáveis da v5.1, sem atualização comercial nesta migração.

## Organização

| Arquivo                                 | Responsabilidade                                             |
| --------------------------------------- | ------------------------------------------------------------ |
| `App.jsx`                               | Navegação e estrutura da aplicação                           |
| `Calculator.jsx`                        | Campos, resultado e lista de itens                           |
| `Settings.jsx`, `History.jsx`           | Configurações e histórico sob demanda                        |
| `useStudio.js`                          | Estado React, persistência e ações do usuário                |
| `model.js`                              | Cálculos e validação de backup, sem dependência da interface |
| `documents.js`                          | Documento para impressão/PDF, carregado sob demanda          |
| `styles.scss`, `styles/_*.scss`         | Identidade visual modular em Sass                            |
| `styles/tailwind.css`                   | Tema e utilitários Tailwind compilados separadamente         |
| `model.test.js`, `legacy-fixtures.json` | Regressão e compatibilidade com a v5.1                       |

Os módulos React ficam na raiz deste projeto pequeno, e os módulos Sass em `styles/`; os arquivos de build e as dependências não entram no Git.

## Validação e publicação

Os testes incluem 33 cenários de cálculo gerados a partir do código original v5.1: venda direta, Mercado Livre, faixas da Shopee, quantidades, minutos, custos extras e desgaste individual. Também verificam descontos, backups antigos, dados inválidos, CSV e escape dos textos no documento de impressão.

A configuração segue as documentações oficiais do [Tailwind com Vite](https://tailwindcss.com/docs/installation/using-vite) e do [Vite no GitHub Pages](https://vite.dev/guide/static-deploy.html#github-pages).

Em **Settings → Pages**, a origem é **GitHub Actions**. O workflow `.github/workflows/deploy.yml` instala as dependências pelo lockfile, executa os testes, gera o build e publica `dist/` a cada push em `main`. Não requer tokens pessoais nem credenciais no código.
