#!/usr/bin/env bash
# Para o app local, a sincronização e o Supabase local (os dados locais são mantidos).
cd "$(dirname "$0")/.."
for f in .dev/servidor.pid .dev/sincronizar.pid .dev/banco.pid; do
  [ -f "$f" ] && kill "$(cat "$f")" 2>/dev/null; rm -f "$f"
done
rm -f .dev/banco-ok
npx supabase stop
