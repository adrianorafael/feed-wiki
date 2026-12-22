# 0004. Relação com a base interna do FeedSM

**Estado:** aceita pelo dono do produto. **Data:** 2026-12-22.

O FeedSM já tem uma base de conhecimento (specs 0010 e 0029 de lá), com artigos `KB0000001`.

**Decisão:** por enquanto o Feed Wiki tem vida própria. Depois, o FeedSM se integra a ele para mostrar os artigos. Quem pede essa mudança é o dono do produto. Até lá, nada muda no código do FeedSM.

**Consequências:**

- O Feed Wiki usa `KB-0000001`, com hífen, em banco próprio. Dentro de um texto, `KB0000001` não vira link daqui.
- Nada aqui pode depender do FeedSM para funcionar. O endereço dele continua opcional.
- A [API](../api.md) já atende a integração futura. Ela pode mudar enquanto ninguém a usa.

**Fica para a hora da integração:** o que fazer com os artigos `KB0000001` que já existirem no FeedSM. A recomendação é importar e deixar a base de lá só para leitura, para não dividir a busca.
