# 3D Price — React + Tailwind CSS

**[Acessar o 3D Price React](https://sarapnegoceki.github.io/3d-price-react/)** · [Versão original v5.1](https://github.com/sarapnegoceki/3d-price/releases/tag/v5.1)

Migração da calculadora de impressão 3D para React, Vite e Tailwind CSS. Preserva a logo, o visual responsivo, os cálculos e os recursos locais da v5.1. O repositório original `3d-price` permanece independente.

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
| `styles.css`                            | Identidade visual e utilitários Tailwind compilados          |
| `model.test.js`, `legacy-fixtures.json` | Regressão e compatibilidade com a v5.1                       |

Os módulos ficam na raiz deste projeto pequeno; os arquivos de build e as dependências não entram no Git.

## Validação e publicação

Os testes incluem 33 cenários de cálculo gerados a partir do código original v5.1: venda direta, Mercado Livre, faixas da Shopee, quantidades, minutos, custos extras e desgaste individual. Também verificam descontos, backups antigos, dados inválidos, CSV e escape dos textos no documento de impressão.

A configuração segue as documentações oficiais do [Tailwind com Vite](https://tailwindcss.com/docs/installation/using-vite) e do [Vite no GitHub Pages](https://vite.dev/guide/static-deploy.html#github-pages).

Em **Settings → Pages**, a origem é **GitHub Actions**. O workflow `.github/workflows/deploy.yml` instala as dependências pelo lockfile, executa os testes, gera o build e publica `dist/` a cada push em `main`. Não requer tokens pessoais nem credenciais no código.
