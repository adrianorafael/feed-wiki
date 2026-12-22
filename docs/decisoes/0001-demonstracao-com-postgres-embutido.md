# 0001. Demonstração com Postgres embutido

**Estado:** aceita. **Data:** 2026-12-22.

A demonstração precisa funcionar sem banco. O Feed on-call guarda tudo no navegador, com a regra em TypeScript. Aqui a regra que importa, quem lê e quem escreve, mora no banco.

**Decisão:** a demonstração sobe um PGlite na memória e aplica as mesmas migrações. A semente usa as mesmas funções das telas.

**Consequências:** não há segunda versão da regra, e quem vê a demonstração vê a permissão de verdade. Em troca, o pacote do servidor cresce, e a primeira visita espera cerca de 2 segundos. PGlite e postgres.js divergem em vetores, então listas vão como JSON.
