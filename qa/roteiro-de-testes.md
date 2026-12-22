# Roteiro de testes: Feed Wiki 0.1.0

Para quem não participou do desenvolvimento. Não conserte nada durante o teste: anote o que viu.

## Ambiente

`npm ci && npm run build && npx next start`, em http://localhost:3000. Sem banco e sem senha. A faixa do topo troca de pessoa. Reiniciar o servidor devolve o estado inicial: seis artigos, com `KB-0000006` em rascunho e `KB-0000004` com a revisão 3 por publicar.

| Pessoa | Pode |
| --- | --- |
| Marina Prado | Administra tudo |
| Rafael Nunes | Edita Infraestrutura, lê o interno de Atendimento |
| Lívia Campos | Edita Atendimento e Pessoas e RH |
| Otávio Reis | Audita: lê tudo, não muda nada |
| Clara Dias | Só tem conta |
| Visitante | Sem conta |

## O que é automático

| Requisitos | Onde |
| --- | --- |
| RF-A01 a A07, RF-A09, A10 | `test:banco`, `test:telas` |
| RF-E01 a E05, E07, E08 | `npm test` (652 exemplos do CommonMark), `test:telas` |
| RF-E06 | `test:telas`: teclado sobe, botão desce |
| RF-L01 a L04 | `npm test`, `test:telas`, `test:banco` |
| RF-B01 a B03 | `test:banco`, `test:telas` |
| RF-H01 a H07 | `test:banco`, `test:telas` |
| RF-F01 a F04 | `test:banco`, `test:telas` |
| RF-D01 a D03 | `test:telas`, `test:banco` |
| RF-M01, M02 | `test:telas`, `test:instalacao` (Supabase Auth de mentira) |
| RNF-01 em parte, RNF-02 | `test:telas`: rolagem, console e CSP em 1280 claro e 360 escuro |

## À mão

| Caso | Faça | Espere |
| --- | --- | --- |
| CT-01 | Como Rafael, abra `KB-0000001`, clique em Editar e use só o teclado: `/`, setas, Enter, `Ctrl B`, `[[`, `Ctrl S` | Dá para escrever e gravar sem mouse. O foco sempre aparece |
| CT-02 | Com leitor de tela, abra o menu `/` e ande com as setas | Cada bloco é lido |
| CT-03 | Cole no editor um trecho do Word, de uma planilha e de um texto em Markdown | Título, lista, negrito e tabela entram. Cor e fonte não |
| CT-04 | Arraste uma foto do celular de até 3 MB para o texto | Entra onde soltou e pede a descrição |
| CT-05 | Aumente o zoom para 200% e 400% no artigo e no editor | Nada some nem fica por cima |
| CT-06 | Imprima um artigo | Sai só o artigo, com título e número |
| CT-07 | Edite no celular, em iOS e Android | O teclado não cobre o menu `/`. A barra rola de lado |
| CT-08 | Numa instalação de verdade, entre com o código do e-mail | O e-mail mostra o código, não um link |
| CT-09 | Numa instalação de verdade, crie o token e chame a API de outra máquina | A busca responde, e revogar derruba na hora |
| CT-10 | Leia um artigo como Clara e como Visitante | Nada indica que existem artigos que a pessoa não pode ler |

## Execução

| Data | Quem | Resultado |
| --- | --- | --- |
| 2026-12-22 | Automação | Ver o [relatório de segurança](../docs/seguranca/2026-12-22-0.1.0.md) |
| | Pessoa | Por executar: CT-01 a CT-10 |
