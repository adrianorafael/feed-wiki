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
| CT-11 | Na hospedagem escolhida, grave e abra um artigo com mais de 4 mil letras | Grava e abre formatado em poucos segundos |

## Defeitos

Achados antes da entrega por três revisões independentes: segurança, uso e requisitos. Todos os desta lista foram corrigidos. Têm teste automático, menos o link da prévia (DEF-003), a tabela larga em 360 px (DEF-008), o DEF-012, o DEF-013 e o DEF-015.

| ID | Severidade | O que era |
| --- | --- | --- |
| DEF-001 | Alta | Referências repetidas a um endereço longo derrubavam o servidor |
| DEF-002 | Alta | Markdown feito para custar caro travava o servidor |
| DEF-003 | Alta | Voltar, buscar e link da prévia descartavam o texto sem perguntar |
| DEF-004 | Alta | Texto acima do limite era cortado ao passar para o Visual |
| DEF-005 | Média | Comparar revisões de linhas longas travava o servidor |
| DEF-006 | Média | O conflito escondia mudança de título, resumo e etiquetas |
| DEF-007 | Média | A busca não ligava singular e plural |
| DEF-008 | Média | Tabela: perdia a quebra de linha, trocava o alinhamento de coluna e vazava em 360 px |
| DEF-009 | Média | Várias imagens: só a última pedia descrição. |
| DEF-010 | Baixa | Corrida deixava artigo público em espaço que não aceita |
| DEF-011 | Baixa | Leitor percebia que havia revisão por publicar |
| DEF-012 | Alta | A primeira correção do DEF-002 deixava quem só lê travar o servidor pela ação de gravar |
| DEF-013 | Média | As leituras guardadas enchiam a memória |
| DEF-014 | Alta | A thread de leitura só respondia uma vez: uma gravação grande sim, outra não, era recusada |
| DEF-015 | Média | Restaurar muitas vezes enchia a fila de abrir, e o visitante recebia o texto cru por um minuto |

Em aberto, todos baixos: colar HTML descarta imagem de outro site sem avisar; colar uma lista dentro de uma célula parte a tabela; trocar de modo zera o desfazer.

## Execução

| Data | Quem | Resultado |
| --- | --- | --- |
| 2026-12-22 | Automação | Ver o [relatório de segurança](../docs/seguranca/2026-12-22-0.1.0.md) |
| | Pessoa | Por executar: CT-01 a CT-11 |
