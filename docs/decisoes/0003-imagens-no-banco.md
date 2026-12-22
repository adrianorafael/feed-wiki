# 0003. Imagens no banco

**Estado:** aceita. **Data:** 2026-12-22.

A imagem de um artigo interno precisa da mesma permissão do artigo. No Storage do Supabase, seria outra política a manter igual.

**Decisão:** a imagem fica em `wiki.anexos`, com até 3 MB, e a RLS dela segue o artigo.

**Consequências:** uma permissão só, um backup só, e a demonstração funciona igual. O banco cresce mais. Se passar de alguns gigabytes, mover o conteúdo para o Storage e manter a rota `/anexos/[id]` não muda nenhum artigo.
