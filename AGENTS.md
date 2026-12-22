# Instruções para agentes

Feed Wiki: base de conhecimento com artigos em CommonMark, compatível com o FeedSM. Leia a [especificação](specs/0001-feed-wiki.md) e a [arquitetura](docs/arquitetura.md) antes de mudar regra.

Next.js 16.5: a documentação certa é a do pacote, em `node_modules/next/dist/docs/`. TipTap: confira o `.d.ts` instalado. Não confie na memória.

## Regras

- Permissão mora no banco. Leitura é RLS; escrita é função `security definer` que confere e anota na trilha. A tela só esconde botão.
- Toda consulta passa por `comoAtor`, em `lib/dados`. Nenhum outro lugar fala com o banco.
- `process.env` só em `lib/env.ts`.
- `lib/dominio` é puro e roda no navegador e no servidor.
- Markdown vira elementos do React. Nunca `dangerouslySetInnerHTML`.
- Bloco novo no editor entra em `lib/dominio/markdown/{arvore,editor}.ts`, `components/conteudo.tsx`, `telas/editor/extensoes.ts` e na Ajuda. O teste dos 652 exemplos do CommonMark precisa continuar passando.
- O que a pessoa não pode ler responde como inexistente, em tela, API e imagem.
- Ação nova da trilha entra em `ACOES`, em `lib/dominio/trilha.ts`.
- `app/feedsm.css` é cópia do FeedSM. Não edite.
- Nada de `style` em linha: a CSP bloqueia. Use classe ou CSSOM.
- Texto em português do Brasil, curto, sem travessão.
- E-mail, token e texto de artigo nunca vão para registro ou erro.
- Migração já publicada não se edita. Crie outra.
- O Feed Wiki funciona sem o FeedSM. Não mude o FeedSM nem comece a integração sem pedido ([ADR 0004](docs/decisoes/0004-relacao-com-a-base-do-feedsm.md)).
- Commit sem atribuição de IA. O hook confere.

## Antes de entregar

`npm run lint`, `npm run typecheck`, `npm test`, `npm run test:banco`, `npm run build`, `npm run test:telas`, `npm run test:instalacao` e `npm run scan`.

## Armadilhas já encontradas

- O TipTap embute folha de estilo e escreve largura de coluna em `style`. Por isso `injectCSS: false` e a extensão `Tabela`.
- PGlite e postgres.js tratam vetor e JSON de jeitos diferentes. Passe `${JSON.stringify(x)}::text::jsonb`.
- O editor reordena marcas. `ORDEM`, em `lib/dominio/markdown/editor.ts`, fixa a volta.
- O editor visual só reescreve o Markdown se alguém mexeu nele. Mantenha assim: abrir e gravar não pode mudar o texto.
- Markdown de poucos KB pode levar minutos para ler. No servidor, leia só por `lerCom`, em `lib/servidor/leitura`, que usa outra thread.
- `KB0000001`, sem hífen, dentro de um texto é da base interna do FeedSM. Só no endereço ele vale como atalho.
