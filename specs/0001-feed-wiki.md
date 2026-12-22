# 0001. Feed Wiki: base de conhecimento dos times e dos usuários

| | |
| --- | --- |
| Estado | Aprovada pelo pedido de planejar, especificar e desenvolver |
| Data | 2026-12-22 |
| Versão alvo | 0.1.0 |
| Nível de segurança | N3: nome e e-mail de terceiros, procedimentos internos e trilha de quem fez o quê |
| Relação com o FeedSM | A mesma identidade visual, a mesma stack e o mesmo login. Instalação e banco lógico próprios |

## 1. Problema

O chamado se repete porque a resposta está na cabeça de alguém. O time precisa de um procedimento para seguir durante o atendimento. Quem pede precisa de uma explicação que evite o chamado. Os dois precisam confiar que o texto é atual e saber quem mudou o quê.

O Feed Wiki guarda essas respostas em artigos numerados (`KB-0000001`), escritos por editores autorizados, com todo o histórico à vista. Está para o FeedSM como o Confluence está para o Jira. Funciona também sozinho.

## 2. O que já existe no FeedSM

O FeedSM tem uma base de conhecimento interna (specs 0010 e 0029 de lá): artigo `KB0000001`, categorias, portais e erro conhecido ligado ao problema. O Feed Wiki não muda nada nela. Diferenças que justificam o produto à parte:

| | Base interna do FeedSM | Feed Wiki |
| --- | --- | --- |
| Quem usa | Quem tem conta no FeedSM | Qualquer time, com ou sem FeedSM |
| Editor | Markdown em caixa de texto | Texto rico em blocos e Markdown, o mesmo documento |
| Imagens, tabelas em edição, avisos, blocos recolhíveis | Não | Sim |
| Histórico | Versões publicadas | Toda gravação, com selo encadeado e trilha |
| Ligação | Interna | API e vínculo pelo número do registro |

**Decidido:** o Feed Wiki tem vida própria por enquanto, e o FeedSM vai mostrar os artigos daqui mais tarde, quando o dono do produto pedir ([ADR 0004](../docs/decisoes/0004-relacao-com-a-base-do-feedsm.md)). Até lá, o hífen separa as duas: `KB0000001` é do FeedSM e `KB-0000001` é daqui.

## 3. Referências de produto

| Produto | O que trazemos |
| --- | --- |
| ServiceNow Knowledge | Número KB, artigo usado na resolução do chamado, "este artigo ajudou?", data de revisão |
| Confluence | Espaços com permissão própria, vínculo com o registro do atendimento, modelos |
| Notion | Menu "/" para inserir blocos, barra de formatação na seleção, atalhos de Markdown ao digitar |
| Wikipedia | Links entre artigos, "o que aponta para cá", link para artigo inexistente visível, histórico e comparação de revisões |

## 4. Quem usa

| Papel | Vale em | Faz |
| --- | --- | --- |
| Visitante | Toda a instalação | Lê artigo público, sem conta |
| Pessoa | Toda a instalação | Lê o que é público e o que é para quem tem conta. Diz se ajudou |
| Leitor do espaço | Um espaço | Também lê o que é só da equipe |
| Editor do espaço | Um espaço | Cria, edita, publica, restaura e arquiva. Vê o histórico |
| Auditor | Toda a instalação | Lê tudo, inclusive rascunho, histórico e trilha. Não muda nada |
| Administrador | Toda a instalação | Tudo, inclusive pessoas, espaços e integrações |

Ninguém vira editor sozinho: o administrador cadastra a pessoa e dá a permissão no espaço.

## 5. Vocabulário

| Termo | Significado |
| --- | --- |
| Artigo | A unidade da base. Tem número, título e um espaço |
| Espaço | O conjunto de artigos de um time ou assunto, com seus editores |
| Revisão | Uma gravação do texto. Nunca muda e nunca some |
| Publicado | A revisão que os leitores veem |
| Alcance | Quem pode ler: só a equipe, quem tem conta ou qualquer pessoa |
| Rever até | A data em que alguém confirma que o texto continua certo |
| Selo | O resumo criptográfico que liga cada revisão à anterior |

## 6. Requisitos

### 6.1 Artigos (RF-A)

- **RF-A01.** Todo artigo recebe um número `KB-` com sete dígitos na criação. O número nunca muda nem é reusado. O endereço é `/artigos/KB-0000001`. `kb-1`, `KB0000001` e `KB-1` levam ao endereço certo.
- **RF-A02.** Criar pede título, espaço e, se quiser, um modelo: procedimento do time, orientação ao usuário, solução de problema ou política. O artigo nasce rascunho e só da equipe.
- **RF-A03.** Situações: rascunho, publicado e arquivado. Artigo não é apagado. Arquivado sai da busca e pode voltar como rascunho.
- **RF-A04.** Gravar cria uma revisão. Gravar sem mudança não cria. O leitor continua vendo a revisão publicada até alguém publicar a nova.
- **RF-A05.** Se outra pessoa gravou antes, a gravação é recusada, o texto fica na tela e a pessoa vê o que mudou.
- **RF-A06.** Publicar escolhe o alcance e, se quiser, a data de rever. Tornar público exige que o administrador tenha liberado o espaço e uma confirmação explícita.
- **RF-A07.** Alcance mudado vale na próxima leitura.
- **RF-A08.** O artigo mostra número, espaço, autor da revisão, data e índice dos títulos. Passada a data de rever, uma faixa avisa.
- **RF-A09.** Quem tem conta diz se o artigo ajudou. O "não" aceita um comentário, que só editores e auditores leem.
- **RF-A10.** Baixar o artigo em `.md`.

### 6.2 Escrita (RF-E)

- **RF-E01.** Dois modos do mesmo documento: texto rico e Markdown, com prévia. Trocar de modo não perde conteúdo: o que o texto rico não sabe editar aparece como bloco de Markdown, intacto.
- **RF-E02.** O armazenamento é CommonMark, com quatro extensões do GitHub que continuam legíveis em qualquer leitor: tabela, riscado, lista de tarefas e link automático.
- **RF-E03.** Avisos usam a citação `> [!NOTE]`, e blocos recolhíveis usam `<details>`. Nenhuma sintaxe inventada.
- **RF-E04.** "/" em linha vazia abre o menu de blocos: texto, títulos 1 a 3, listas, tarefas, citação, aviso, recolhível, código, tabela, imagem, divisor e artigo.
- **RF-E05.** A seleção mostra negrito, itálico, riscado, código e link. Atalhos de Markdown funcionam ao digitar.
- **RF-E06.** Mover bloco para cima e para baixo pelo teclado (`Alt+Shift+setas`) e por botão.
- **RF-E07.** Imagem por botão, colar ou arrastar: PNG, JPEG, GIF ou WebP de até 3 MB. O texto alternativo é pedido.
- **RF-E08.** Sair com texto não gravado pede confirmação.

### 6.3 Ligações (RF-L)

- **RF-L01.** `[[` ou o menu "/" busca um artigo e insere um link comum de Markdown para `/artigos/KB-0000001`. O número escrito solto também vira link.
- **RF-L02.** Link para artigo que não existe, ou que a pessoa não pode ler, aparece marcado. O texto é o mesmo nos dois casos, para não confirmar que existe.
- **RF-L03.** "Citado por" lista os artigos publicados que citam este e que a pessoa pode ler.
- **RF-L04.** Com o endereço do FeedSM configurado, `INC0001234` e os demais números viram link para `/registros/{numero}`.

### 6.4 Busca (RF-B)

- **RF-B01.** Título, etiquetas, resumo e texto, sem diferenciar acento, em português, com começo de palavra. Título pesa mais. Digitar o número leva ao artigo.
- **RF-B02.** Só aparece o que a pessoa pode ler. O filtro é do banco, não da tela.
- **RF-B03.** Filtros por espaço e etiqueta.

### 6.5 Histórico e auditoria (RF-H)

- **RF-H01.** O histórico mostra cada revisão com autor, data, comentário e quais foram publicadas.
- **RF-H02.** Comparar uma revisão com a anterior, a publicada ou qualquer outra, linha a linha.
- **RF-H03.** Restaurar cria uma revisão nova com o conteúdo antigo, como rascunho. Nada é sobrescrito.
- **RF-H04.** A trilha registra criação, gravação, publicação, mudança de alcance, restauração, arquivamento, vínculo, pessoas, espaços, permissões e integrações, com autor e hora. Falha de permissão não entra.
- **RF-H05.** Revisão e trilha recusam alteração e exclusão no banco, inclusive do dono das tabelas.
- **RF-H06.** Cada revisão guarda o selo da anterior. "Conferir selos" recalcula tudo e aponta a primeira revisão que não bate.
- **RF-H07.** O auditor filtra a trilha e baixa em CSV, com os selos.

### 6.6 FeedSM e outros sistemas (RF-F)

- **RF-F01.** API `/api/v1` com token por integração: buscar, ler em Markdown, listar por registro e vincular artigo a registro.
- **RF-F02.** Cada integração tem um alcance máximo: público, quem tem conta ou tudo. Toda resposta diz o alcance do artigo, para o sistema que chama não mostrar procedimento interno a quem abriu o chamado.
- **RF-F03.** O token aparece uma vez e o banco guarda só o resumo SHA-256. Revogar vale na hora.
- **RF-F04.** Editor também vincula na tela, digitando o número do registro.

### 6.7 Administração (RF-D)

- **RF-D01.** Pessoas: cadastrar, mudar papel, desativar. Sempre resta um administrador ativo.
- **RF-D02.** Espaços: criar, renomear, liberar artigo público, arquivar, membros.
- **RF-D03.** Integrações: criar e revogar.

### 6.8 Modos (RF-M)

- **RF-M01.** Demonstração: sem banco e sem credencial, com dados fictícios e troca de pessoa. O banco é um Postgres embutido, com as mesmas migrações e a mesma RLS. Recomeça quando o servidor reinicia. Não sobe em produção na Vercel.
- **RF-M02.** Instalação: Postgres do Supabase e código por e-mail.

## 7. Requisitos não funcionais

- **RNF-01.** WCAG 2.2 AA, só pelo teclado, claro e escuro, 1280 e 360 px.
- **RNF-02.** CSP com nonce, sem estilo em linha e sem HTML do artigo injetado como texto.
- **RNF-03.** Artigo de até 200.000 caracteres. Página de leitura sem o JavaScript do editor.
- **RNF-04.** Texto em português do Brasil, sem travessão.

## 8. Dados

Esquema `wiki`: `pessoas`, `espacos`, `membros`, `artigos`, `revisoes`, `referencias`, `vinculos`, `avaliacoes`, `anexos`, `integracoes`, `trilha` e `limites`. RLS em todas. A sessão só lê. Toda escrita passa por função que confere a permissão e registra a trilha. Detalhes em `docs/banco-de-dados.md`.

## 9. Telas

| Rota | Tela |
| --- | --- |
| `/` | Início: busca, recentes e o que pede atenção |
| `/buscar` | Resultados |
| `/espacos` e `/espacos/[endereco]` | Espaços e artigos do espaço |
| `/artigos/[numero]` | Leitura |
| `/artigos/[numero]/editar` | Editor |
| `/artigos/[numero]/historico` e `/historico/[revisao]` | Revisões e comparação |
| `/escrever-artigo` | Título, espaço e modelo |
| `/meu-trabalho` | Rascunhos, revisões por publicar e artigos a rever |
| `/auditoria` | Trilha |
| `/administracao/pessoas`, `/espacos`, `/integracoes` | Administração |
| `/ajuda` | Como escrever |
| `/entrar` | Código por e-mail, ou troca de pessoa na demonstração |

Toda tela tem estado vazio, erro e "não encontrado". Artigo sem permissão responde como inexistente.

## 10. Linguagem

| | |
| --- | --- |
| Quem lê | Analista com um chamado aberto e pressa. Colaborador com um problema e sem vocabulário técnico |
| Tom | Neutro e direto, como o FeedSM. Sem exclamação |
| Pares que não se misturam | Gravar (cria revisão) e publicar (leitores veem). Arquivar e excluir (não existe). Espaço e etiqueta |
| Nunca dizer | "Você não tem permissão para ver este artigo": confirmaria que ele existe |
| Sempre dizer | Quem mudou, quando e se o texto está dentro do prazo de rever |
| Fonte | Vocabulário do FeedSM e do Feed on-call. Não abri os produtos da seção 3 nesta sessão: as referências são de conhecimento geral, a revisar por quem os usa |

## 11. Segurança

| Risco (OWASP 2025) | Requisito |
| --- | --- |
| Controle de acesso quebrado | RLS para leitura, função com conferência para escrita, artigo proibido igual a inexistente |
| Injeção | SQL só parametrizado. Markdown vira elementos, nunca HTML em texto. Esquemas de link por lista |
| Falha de autenticação | Supabase Auth com código, resposta igual para qualquer e-mail, limite por IP e por e-mail |
| Falha de integridade | Revisão e trilha imutáveis, selo encadeado |
| Arquivo enviado | Tipo pelos primeiros bytes, 3 MB, sem SVG, servido com `nosniff` e CSP própria |
| Dado pessoal | Só nome e e-mail. E-mail aparece só ao administrador |

## 12. Fora da 0.1.0

Aprovação por outra pessoa antes de publicar, comentários no artigo, edição simultânea, árvore de páginas, tradução, importação do Confluence ou da base interna do FeedSM, mudança no código do FeedSM para consumir a API, SSO SAML e busca por significado.

## 13. Aceite

1. Os 652 exemplos do CommonMark passam pelo texto rico e voltam com o mesmo significado ou como bloco intacto.
2. Quem não é editor do espaço não grava, nem chamando a ação ou o banco direto.
3. Artigo só da equipe não aparece para quem é de fora em leitura, busca, referência, imagem nem API permitida só ao público.
4. Uma revisão alterada à força no banco é apontada por "Conferir selos".
5. Duas gravações sobre a mesma revisão: a segunda é recusada sem perder o texto.
6. As telas não têm rolagem horizontal em 360 px e a CSP não registra violação.
