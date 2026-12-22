# Arquitetura

Next.js 16 (App Router), React 19, Tailwind 4, TypeScript e Postgres do Supabase: a mesma stack do FeedSM.

```
app/          rotas: leem a sessão, chamam lib/servidor e montam a tela
telas/        telas com estado no navegador (editor, administração)
components/   peças de interface e leitura do Markdown
lib/dominio/  regra pura: número, Markdown, comparação, validação
lib/dados/    a única porta do banco
lib/servidor/ sessão, ações, API, limites
supabase/     migrações: tabelas, permissão de leitura e funções de escrita
```

`lib/dominio` não importa React, Next nem banco. O ESLint confere.

## O caminho de um artigo

1. A pessoa grava. `telas/editor` entrega Markdown e a revisão em que se baseou.
2. A ação em `lib/servidor/acoes.ts` valida a forma com zod.
3. `lib/dados` abre uma transação, assume o papel `wiki_pessoa` com a identidade de quem pede e chama `wiki.gravar_revisao`.
4. A função confere a permissão, tranca o artigo, recusa se a base está velha, grava a revisão com selo, refaz as citações e anota na trilha. Tudo ou nada.
5. Quem lê continua vendo a revisão publicada. Publicar é outro passo.

## Markdown

`lib/dominio/markdown/arvore.ts` lê e escreve. É um leitor só, para a página, a prévia, a busca de citações e o editor. A árvore (mdast) vira elementos do React em `components/conteudo.tsx`. HTML escrito no artigo aparece como texto.

`lib/dominio/markdown/editor.ts` converte a árvore em documento do TipTap e volta. O que o editor visual não sabe editar vira bloco `bruto`, com o Markdown intacto. O teste passa os 652 exemplos do CommonMark por esse caminho.

Avisos usam `> [!NOTE]` e blocos recolhíveis usam `<details>`. São as formas do GitHub e continuam legíveis em outro leitor.

## Dois modos

| | Demonstração | Instalação |
| --- | --- | --- |
| Banco | Postgres embutido (PGlite), na memória | Postgres do Supabase |
| Quem é a pessoa | Escolhida na faixa do topo | Código por e-mail |
| Migrações, RLS e funções | As mesmas | As mesmas |

A demonstração recusa subir com `VERCEL_ENV=production`.

## Limites conhecidos

- Artigo: 200.000 caracteres. Imagem: 3 MB, guardada no banco.
- Duas pessoas não editam ao mesmo tempo. A segunda é avisada, compara e decide.
- A comparação desiste depois de 1,5 segundo em textos enormes sem nada em comum.
- A demonstração guarda tudo num processo só. Não serve para mais de uma instância.
