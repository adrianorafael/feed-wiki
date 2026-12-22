# Manutenção

## Onde mudar

| Quero | Mexo em |
| --- | --- |
| Quem pode ler ou escrever | Migração nova, e o caso em `qa/banco/permissoes.test.ts` |
| Um bloco do editor | `lib/dominio/markdown`, `components/conteudo.tsx`, `telas/editor`, Ajuda |
| Os modelos de artigo | `lib/dominio/modelos.ts` |
| Um campo do artigo | Migração, `lib/dados/artigos.ts`, `lib/dominio/entradas.ts` e o selo, se fizer parte do conteúdo |
| Os dados da demonstração | `lib/demonstracao/semente.ts` |
| Um prefixo de registro do FeedSM | `lib/dominio/numero.ts` e a regra igual em `*_escrita.sql` |

Mudar o que entra no selo muda todos os selos. Se for preciso, crie uma versão do selo e mantenha a antiga para conferir o passado.

## Diagnosticar

| Sintoma | Causa provável |
| --- | --- |
| `Configuração incompleta: ...` ao subir | Falta a variável citada. Veja o `.env.example` |
| "A demonstração não sobe em produção" | `FEEDWIKI_MODO` não está em `instalacao` |
| `/api/saude` responde 503 | Banco fora, senha errada ou migração por aplicar |
| O código não chega | A pessoa não está cadastrada ou está inativa, ou o modelo de e-mail do Supabase não mostra `{{ .Token }}`. A tela não diz qual, de propósito |
| Muita gente recebe "Muitas tentativas" | O proxy não informa o IP. Defina `FEEDWIKI_CABECALHO_IP` |
| "Conferir selos" aponta uma revisão | Alguém mudou o banco por fora. Compare com o último CSV guardado |

## Atualizar dependências

As versões são exatas. Atualize os pacotes `@tiptap/*` juntos e rode todos os comandos do [README](../README.md#comandos).
