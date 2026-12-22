# 0002. Escrita só por função do banco

**Estado:** aceita. **Data:** 2026-12-22.

O histórico precisa ser auditável. Se a trilha depender de cada tela lembrar de anotar, um dia falta uma linha.

**Decisão:** ninguém tem `insert`, `update` ou `delete`. Cada escrita é uma função `security definer` que confere a permissão, grava e anota na mesma transação.

**Consequências:** não dá para mudar um artigo sem deixar rastro, nem com erro no app. Mudar regra pede migração, e o teste de banco vira obrigatório.
