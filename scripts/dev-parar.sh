#!/usr/bin/env bash
# Para o app local, a sincronização e o Supabase local (os dados locais são mantidos).
cd "$(dirname "$0")/.."
for f in .dev/servidor.pid .dev/sincronizar.pid; do
  [ -f "$f" ] && kill "$(cat "$f")" 2>/dev/null; rm -f "$f"
done
npx supabase stop
