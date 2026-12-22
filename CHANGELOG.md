# Mudanças

Segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o [versionamento semântico](https://semver.org/lang/pt-BR/).

## [0.1.0] - 2026-12-22

### Adicionado

- Artigos `KB-0000001` com rascunho, publicação, alcance, data de rever e arquivamento.
- Editor visual em blocos e editor Markdown do mesmo documento, em CommonMark.
- Citação entre artigos, "Citado por" e link para registro do FeedSM.
- Espaços com leitores e editores, auditor e administrador.
- Histórico com comparação, volta a uma revisão, selo encadeado e trilha em CSV.
- Busca em português, sem diferenciar acento nem plural.
- API para buscar, ler e ligar artigo a registro.
- Demonstração sem banco e instalação com Supabase.

### Dependências

| Pacote | Para quê |
| --- | --- |
| `next`, `react`, `react-dom`, `typescript`, `@types/node`, `@types/react`, `@types/react-dom` | A mesma base do FeedSM |
| `tailwindcss`, `@tailwindcss/postcss`, `lucide-react` | Estilo e ícones do design system |
| `postgres`, `@supabase/ssr`, `@supabase/supabase-js` | Banco e login da instalação |
| `@electric-sql/pglite` | Postgres embutido da demonstração |
| `mdast-util-from-markdown`, `mdast-util-to-markdown`, `@types/mdast` | Ler e escrever CommonMark |
| `mdast-util-gfm-autolink-literal`, `mdast-util-gfm-strikethrough`, `mdast-util-gfm-table`, `mdast-util-gfm-task-list-item` | As quatro extensões do GitHub, na árvore |
| `micromark-extension-gfm-autolink-literal`, `micromark-extension-gfm-strikethrough`, `micromark-extension-gfm-table`, `micromark-extension-gfm-task-list-item` | As mesmas quatro, na leitura |
| `@tiptap/core`, `@tiptap/pm`, `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extensions` | Editor visual |
| `@tiptap/extension-code`, `@tiptap/extension-code-block`, `@tiptap/extension-image`, `@tiptap/extension-list`, `@tiptap/extension-table` | Blocos do editor |
| `diff` | Comparar revisões |
| `zod`, `server-only` | Validar entrada e separar servidor de navegador |
| `vitest`, `commonmark.json`, `eslint`, `eslint-config-next` | Testes, com os exemplos oficiais do CommonMark, e lint |
