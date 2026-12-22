# Design system

O Feed Wiki usa o design system do FeedSM. `app/feedsm.css` é cópia: cores, tipografia IBM Plex, espaços, botões, campos, tabelas, etiquetas, claro e escuro. Não edite; copie de novo quando o FeedSM mudar.

`app/globals.css` acrescenta só o que a base precisa:

| Peça | Classe | Uso |
| --- | --- | --- |
| Texto do artigo | `conteudo-artigo` | Leitura, prévia e editor, com a mesma aparência |
| Aviso | `aviso` | Nota, dica, importante, atenção e cuidado |
| Link sem destino | `falta` | Artigo que não existe ou não se pode ler |
| Editor | `editor-caixa`, `editor-barra`, `paleta`, `bolha` | Barra, menu `/` e barra da seleção |
| Comparação | `comparacao` | Linha que entrou ou saiu, com sinal além da cor |
| Resultado | `resultado` | Item da busca e das listas |

## Regras da base

- O texto corrido é justificado, com hifenização. No editor, alinha à esquerda, para a linha não dançar ao digitar.
- Cor nunca é o único sinal: aviso tem ícone e nome, comparação tem `+` e `-`.
- Uma ação principal por área. "Escrever artigo", no topo, acompanha quem edita em toda tela.
- A marca é o símbolo do FeedSM com o nome "Feed Wiki", como no Feed on-call.
