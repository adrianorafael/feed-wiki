# API

Base: `/api/v1`. Respostas em JSON, sempre com `Cache-Control: no-store`.

O administrador cria a integração em **Integrações**, escolhe o que ela lê e copia o token, que aparece uma vez. Mande em toda chamada:

```
Authorization: Bearer fwk_...
```

| O que ela lê | Alcança |
| --- | --- |
| Só o público | `publico` |
| O que quem tem conta lê | `publico` e `contas` |
| Tudo o que está publicado | `publico`, `contas` e `equipe` |

Rascunho, revisão por publicar e artigo arquivado nunca saem pela API.

**Antes de mostrar um artigo a quem abriu o chamado, confira `alcance`.** `equipe` é procedimento interno.

## Buscar

`GET /api/v1/artigos?termo=vpn&espaco=infraestrutura&etiqueta=rede&alcance=contas,publico&pagina=1`

Todos os parâmetros são opcionais.

```json
{
  "itens": [{
    "numero": "KB-0000002", "titulo": "Redefinir a própria senha", "resumo": "...", "etiquetas": ["senha"],
    "alcance": "publico", "espaco": { "endereco": "atendimento", "nome": "Atendimento" },
    "publicado_em": "2026-12-22T12:00:00.000Z", "rever_ate": "2027-06-20",
    "url": "https://wiki.exemplo.com.br/artigos/KB-0000002", "trecho": "..."
  }],
  "pagina": 1, "tem_mais": false
}
```

## Ler

`GET /api/v1/artigos/KB-0000002` devolve a mesma ficha com `revisao`, `selo` e `markdown`.

## Ligar a um registro

`POST /api/v1/artigos/KB-0000002/vinculos`, só para integração que pode ligar.

```json
{ "registro": "INC0001234", "usado_na_resolucao": true }
```

Repetir atualiza. Aceita INC, REQ, RITM, SCTASK, PRB, PTASK, CHG e CTASK.

## Artigos de um registro

`GET /api/v1/registros/INC0001234/artigos` devolve `registro` e `itens`, com `usado_na_resolucao`.

## Erros

`{ "erro": "mensagem" }`

| Código | Quando |
| --- | --- |
| 400 | Parâmetro ou JSON inválido |
| 401 | Token ausente, errado ou revogado |
| 403 | A integração não pode ligar artigo |
| 404 | Não existe, ou está fora do que ela lê. A resposta é a mesma |
| 413 e 422 | Corpo grande demais ou fora da forma |
| 429 | Mais de 600 chamadas por minuto. Espere o `Retry-After` |

## Saúde

`GET /api/saude`, sem token: `{ "situacao": "ok" }`, ou 503 se o banco não responde.

## No FeedSM

O FeedSM ainda não chama esta API, e só passa a chamar quando o dono do produto pedir. A mudança do lado de lá será: buscar por `termo` na tela do registro, mostrar `itens` com o alcance e chamar `vinculos` quando o analista usar o artigo.
