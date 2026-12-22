# Segurança

Nível N3 do padrão: há nome e e-mail de pessoas, procedimento interno e trilha.

## Como se defende

| Risco | Defesa | Onde |
| --- | --- | --- |
| Ler o que não pode | RLS por papel. Proibido responde como inexistente | `supabase/migrations/*_leitura.sql` |
| Mudar o que não pode | Escrita só por função que confere a permissão | `*_escrita.sql` |
| Script no artigo | Markdown vira elementos do React. HTML aparece como texto. CSP com nonce | `components/conteudo.tsx`, `lib/seguranca/csp.ts` |
| Link perigoso | Só `https`, `http`, `mailto`, caminho deste site e âncora | `linkSeguro` |
| Imagem que rastreia ou ataca | Imagem de fora vira link. A enviada é conferida pelos bytes, sem SVG | `lib/dominio/imagem.ts` |
| Pedido forjado por outro site | Server Actions conferem a origem. O envio de imagem exige cabeçalho próprio | `app/anexos/route.ts` |
| Descobrir quem tem conta | Mesma resposta para qualquer e-mail, e o envio vem depois | `lib/servidor/login.ts` |
| Adivinhar código ou token | Limite por IP e por e-mail. Token de 256 bits | `lib/servidor/limite.ts` |
| Entrar no lugar de outra pessoa por outro login do mesmo Supabase | Só vale sessão que nasceu do código por e-mail | `entrouPorCodigo` |
| Texto feito para travar o servidor | A leitura do Markdown corre em outra thread, com prazo e memória, e só depois de conferida a permissão. Teto para o que as referências copiam e para o que fica guardado. Orçamento para comparar | `lib/servidor/leitura`, `arvore.ts`, `diferencas.ts` |
| Mudar o histórico | Gatilhos e selo encadeado | [Banco de dados](banco-de-dados.md#histórico) |
| Fórmula na planilha | Célula que começa com `=`, `+`, `-` ou `@` vira texto | `lib/dominio/trilha.ts` |

## Dados pessoais

Nome e e-mail de trabalho. O e-mail aparece só para o administrador. O visitante não vê quem escreveu. Desativar uma pessoa tira o acesso no pedido seguinte; o nome continua no histórico, que é a finalidade dele.

O registro do servidor leva o código do erro. Nunca e-mail, token nem texto de artigo.

## Se algo vazar

- **Token de integração:** revogue em Integrações. Vale na hora. A trilha mostra o que ela ligou.
- **Senha de `wiki_app`:** `\password wiki_app`, troque `FEEDWIKI_BANCO_URL` e publique de novo. Com essa senha, quem vazou assumia qualquer papel do app: confira a trilha e os selos.
- **Artigo interno publicado como público:** mude o alcance ou arquive. Vale na próxima leitura, mas o que já foi copiado não volta.
- **Segredo escrito num artigo:** troque o segredo. O histórico guarda a revisão para sempre, e a equipe do espaço e os auditores continuam lendo.

## Riscos aceitos na 0.1.0

- Quem edita publica sem aprovação de outra pessoa.
- O cookie de sessão não é `HttpOnly`, por projeto do `@supabase/ssr`. A CSP é a barreira contra script.
- Editor mal-intencionado ainda ocupa uma das duas vagas de gravação por até 10 s a cada texto feito para travar. Dois juntos fazem as outras gravações de texto grande esperar. A leitura do site, não.
- Quem abre muitos artigos enormes ao mesmo tempo atrasa a primeira abertura de outros artigos grandes. Os já lidos e os de até 4 mil letras não esperam.
- Sem proxy na frente, quem chama inventa o `X-Forwarded-For` e escapa do limite por IP. Na instalação própria, ponha um proxy que o reescreva.
- Um dono do banco pode refazer a corrente de selos. O CSV guardado fora denuncia.
