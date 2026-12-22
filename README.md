# Feed Wiki

Base de conhecimento dos times e dos usuários. Artigos numerados, como `KB-0000001`, escritos por quem tem permissão, com histórico que se pode auditar. Trabalha junto com o FeedSM e funciona sozinho.

- **Escrita:** texto rico em blocos, com menu `/`, ou Markdown. É o mesmo documento, guardado em [CommonMark](https://commonmark.org/).
- **Ligações:** `[[` cita outro artigo. Cada artigo mostra quem o cita, e `INC0001234` leva ao registro no FeedSM.
- **Alcance:** só a equipe, quem tem conta ou público.
- **Histórico:** toda gravação fica, com autor, comparação e selo encadeado. A trilha sai em CSV.
- **API:** o FeedSM, ou outro sistema, busca, lê e liga artigo a registro.

## Ver funcionando

Precisa de Node 22.18 ou 24.3 em diante. Não precisa de banco nem de credencial.

```bash
npm ci
git config core.hooksPath .githooks
npm run dev
```

Abra http://localhost:3000. A demonstração usa pessoas fictícias, e a faixa do topo troca de pessoa. Tudo recomeça quando o servidor reinicia.

## Instalar

1. Crie um projeto no Supabase, ou use o do FeedSM, e aplique `supabase/migrations`, na ordem.
2. Dê senha ao papel `wiki_app`, como explica [Banco de dados](docs/banco-de-dados.md#instalar).
3. No Supabase, mude os e-mails "Magic Link" e "Confirm signup" para mostrar `{{ .Token }}`. O padrão manda só um link, e o app pede o código. Deixe "Confirm email" ligado: é ele que prova de quem é o e-mail. O app só aceita sessão que nasceu do código, e recusa senha e outros logins do mesmo projeto.
4. Copie `.env.example` para `.env.local`, preencha e use `FEEDWIKI_MODO=instalacao`.
5. Crie o primeiro administrador: `node --env-file=.env.local scripts/primeiro-administrador.mjs "Nome" email`.
6. Publique. Depois entre, crie um espaço, cadastre as pessoas e escolha quem edita.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm test` | Markdown, editor, login e regras puras |
| `npm run test:banco` | Migrações do zero, RLS, concorrência e selo num Postgres temporário |
| `npm run build && npm run test:telas` | Todas as telas em 1280 e 360 px, e os caminhos de escrever, administrar e ler |
| `npm run build && npm run test:instalacao` | O modo de instalação de ponta a ponta, com um Supabase Auth de mentira |
| `npm run lint` e `npm run typecheck` | Camadas e tipos |
| `npm run scan` | Segredo, SQL montado à mão, linguagem e documentação |

Os testes de tela precisam do Playwright com Chromium. Os de banco, do Postgres 16 ou mais novo.

## Documentação

| Documento | Para quê |
| --- | --- |
| [Especificação](specs/0001-feed-wiki.md) | O que o produto faz e o que ficou fora |
| [Arquitetura](docs/arquitetura.md) | Camadas e o caminho de um artigo |
| [API](docs/api.md) | Ligar o FeedSM ou outro sistema |
| [Banco de dados](docs/banco-de-dados.md) | Papéis, tabelas, RLS e instalação |
| [Segurança](docs/seguranca.md) | Permissões, dados e o que fazer se vazar |
| [Design system](docs/design-system.md) | O que vem do FeedSM e o que a base acrescenta |
| [Manutenção](docs/manutencao.md) | Onde mudar e como diagnosticar |
| [Decisões](docs/decisoes) | Por que é assim |
| [Roteiro de testes](qa/roteiro-de-testes.md) | O que é automático e o que se confere à mão |
