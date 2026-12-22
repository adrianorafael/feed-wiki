#!/usr/bin/env bash
# O modo de instalação de ponta a ponta, sem serviço externo: Postgres
# temporário, migrações sem superusuário, um Supabase Auth de mentira e o
# percurso no navegador. Usa o build que já existe e derruba tudo no fim.
# Uso: npm run build && bash qa/instalacao/rodar.sh
#   PG_BIN, TMPDIR, PORTA_PG, PORTA_APP e PORTA_AUTH são opcionais.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."

export PORTA_PG="${PORTA_PG:-55441}" PORTA_APP="${PORTA_APP:-3192}" PORTA_AUTH="${PORTA_AUTH:-3193}"
PG_BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)}"
[ -x "$PG_BIN/initdb" ] || { echo "initdb não encontrado; defina PG_BIN" >&2; exit 2; }
[ -f .next/BUILD_ID ] || { echo "Rode npm run build antes." >&2; exit 2; }
for p in "$PORTA_PG" "$PORTA_APP" "$PORTA_AUTH"; do
  if (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null; then echo "A porta $p já está em uso." >&2; exit 2; fi
done
TMP="$(mktemp -d "${TMPDIR:-/tmp}/wiki-instalacao.XXXXXX")"
COMO=(); APP=""
# O Postgres não roda como root: nesse caso o cluster é do usuário postgres.
if [ "$(id -u)" -eq 0 ]; then
  chown postgres "$TMP"; COMO=(runuser -u postgres --)
  if ! (cd / && "${COMO[@]}" test -w "$TMP"); then rmdir "$TMP"; TMP="$(mktemp -d /tmp/wiki-instalacao.XXXXXX)"; chown postgres "$TMP"; fi
fi
parar() {
  local s=$?
  trap - EXIT INT TERM
  [ -z "$APP" ] || kill -KILL -- "-$APP" 2>/dev/null || true
  [ ! -f "$TMP/dados/postmaster.pid" ] || (cd / && ${COMO[@]+"${COMO[@]}"} "$PG_BIN/pg_ctl" -D "$TMP/dados" -m immediate -w stop >/dev/null 2>&1) || true
  if [ "$s" -ne 0 ] && [ -s "$TMP/app.log" ]; then echo "Fim do registro do app:" >&2; tail -20 "$TMP/app.log" >&2; fi
  rm -rf "$TMP"
  exit "$s"
}
trap parar EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

(
  cd /
  # No Supabase, `postgres` não é superusuário. Aqui também não, para a migração provar que não precisa.
  ${COMO[@]+"${COMO[@]}"} "$PG_BIN/initdb" -D "$TMP/dados" --auth-local=trust --auth-host=scram-sha-256 -U supabase_admin -E UTF8 --locale=C.UTF-8 --no-sync >"$TMP/initdb.log" 2>&1 || { tail -5 "$TMP/initdb.log" >&2; exit 1; }
  ${COMO[@]+"${COMO[@]}"} "$PG_BIN/pg_ctl" -D "$TMP/dados" -l "$TMP/postgres.log" -w \
    -o "-p $PORTA_PG -k $TMP -c listen_addresses=127.0.0.1 -c fsync=off" start >/dev/null || { tail -5 "$TMP/postgres.log" >&2; exit 1; }
)
psql_() { "$PG_BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$TMP" -p "$PORTA_PG" -d postgres "$@"; }
psql_ -U supabase_admin -c 'create role postgres login createrole createdb replication bypassrls; alter database postgres owner to postgres'
psql_ -U supabase_admin -f qa/banco/stubs.sql -c 'grant usage on schema auth to postgres; grant all on all tables in schema auth to postgres'
for f in supabase/migrations/*.sql; do psql_ -U postgres --single-transaction -f "$f"; done
# Sorteada a cada rodada.
SENHA="$(openssl rand -hex 16)" # scan-secrets:allow (sorteada, não é segredo guardado)
psql_ -U postgres -c "alter role wiki_app password '$SENHA'"
echo "ok migrações aplicadas do zero, sem superusuário"

export FEEDWIKI_BANCO_URL="postgres://wiki_app:$SENHA@127.0.0.1:$PORTA_PG/postgres"
setsid env -i "PATH=$PATH" "HOME=$TMP" NEXT_TELEMETRY_DISABLED=1 FEEDWIKI_MODO=instalacao "FEEDWIKI_URL=http://localhost:$PORTA_APP" \
  "FEEDWIKI_BANCO_URL=$FEEDWIKI_BANCO_URL" "NEXT_PUBLIC_SUPABASE_URL=http://localhost:$PORTA_AUTH" NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=chave-publicavel-ficticia \
  node_modules/.bin/next start -p "$PORTA_APP" >"$TMP/app.log" 2>&1 &
APP=$!; disown
SOCKET_DO_BANCO="$TMP" REGISTRO_DO_APP="$TMP/app.log" node qa/instalacao/percurso.mjs
echo "ok tudo em $SECONDS s"
