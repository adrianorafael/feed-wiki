# Banco de dados

Tudo mora no esquema `wiki`. Pode dividir o projeto do Supabase com o FeedSM: só lê `auth.users`.

## Instalar

1. Aplique as três migrações, na ordem, com o usuário `postgres` do Supabase:

   ```bash
   for f in supabase/migrations/*.sql; do psql "$CONEXAO_DE_DONO" -v ON_ERROR_STOP=1 --single-transaction -f "$f"; done
   ```

2. Dê senha ao papel do app. No `psql`, `\password wiki_app` pergunta sem deixar a senha no histórico.
3. `FEEDWIKI_BANCO_URL` usa o pooler em modo transação: usuário `wiki_app.<projeto>`, porta 6543.

Não exponha o esquema `wiki` na Data API do Supabase. O app não usa, e `anon` e `authenticated` não têm acesso.

## Papéis

| Papel | Quem | Pode |
| --- | --- | --- |
| `wiki_app` | A conexão do app | Nada, até assumir um dos papéis abaixo |
| `wiki_pessoa` | Quem entrou | Ler pela RLS e chamar funções de escrita |
| `wiki_visitante` | Quem não entrou | Ler artigo público |
| `wiki_integracao` | Token da API | Ler o alcance dela e ligar artigo |
| `wiki_sistema` | Login e limites | Funções de entrada |

A identidade vai em `request.jwt.claims`, por transação. Ninguém tem `insert`, `update` ou `delete` direto.

## Tabelas

| Tabela | Guarda |
| --- | --- |
| `pessoas`, `espacos`, `membros` | Quem é, onde e com que papel |
| `artigos` | Número, situação, alcance e qual revisão está no ar |
| `revisoes` | Cada gravação, com título, resumo, texto, autor e selo. Só cresce |
| `referencias` | Quem cita quem, na revisão atual e na publicada |
| `anexos` | Imagens dos artigos |
| `vinculos`, `avaliacoes` | Registro do FeedSM e "ajudou?" |
| `integracoes` | Alcance e resumo SHA-256 do token |
| `trilha` | Quem fez o quê. Só cresce |
| `limites` | Contagem de tentativas, com chave embaralhada |

## Histórico

Gatilhos recusam mudar, apagar ou esvaziar `revisoes` e `trilha`, também para o dono das tabelas. Artigo não se apaga.

Cada revisão guarda um selo: o SHA-256 do que ela diz mais o selo da anterior. Quem desliga o gatilho e muda um texto quebra a corrente, e **Conferir selos** aponta onde.

O selo não impede um dono do banco de refazer a corrente inteira. Contra isso, baixe o CSV da trilha de tempos em tempos e guarde fora do banco: ele leva o selo de cada revisão.

## Busca

`wiki.para_busca` tira acento e leva o plural ao singular, no texto e no que se procura. Quem mudar essa regra refaz a coluna `busca`, como a migração `*_correcoes.sql`.

## Erros das funções

| Código | Significa |
| --- | --- |
| `42501` | Sem permissão |
| `WK404` | Não existe, ou a pessoa não pode saber |
| `WK409` | Outra pessoa gravou antes |
| `WK422` | Pedido que não faz sentido |
| `55000` | Tentativa de mudar o histórico |

## Voltar atrás

Antes de haver artigos de verdade, `drop schema wiki cascade` desfaz a instalação. Depois disso, não: restaure um backup.
