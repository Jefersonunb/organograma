#!/usr/bin/env bash
# Mantém o Supabase local de pé: se não estiver rodando, tenta subir (de novo a cada
# poucos minutos, por exemplo quando faltou memória). Quando sobe, aplica as migrações
# e, na primeira vez, copia os dados atuais da nuvem.
set -uo pipefail
cd "$(dirname "$0")/.."
hora() { date '+%H:%M:%S'; }
espera=60

while true; do
  if ! npx --no-install supabase --version >/dev/null 2>&1; then
    echo "$(hora) CLI do Supabase ausente: reinstalando…"
    npm install --no-audit --no-fund --include=optional >/dev/null 2>&1 \
      || npm install --no-audit --no-fund --no-save "@supabase/cli-linux-$( [ "$(uname -m)" = aarch64 ] && echo arm64 || echo x64 )" >/dev/null 2>&1
  fi
  if npx supabase status >/dev/null 2>&1; then
    espera=60
    if [ ! -f .dev/banco-ok ]; then
      npx supabase migration up && echo "$(hora) Migrações em dia."
      if [ ! -f .dev/dados-copiados ]; then
        node scripts/copiar-dados-da-nuvem.mjs && date -Iseconds > .dev/dados-copiados
      fi
      date -Iseconds > .dev/banco-ok
      echo "$(hora) Banco local pronto: http://localhost:3000"
    fi
  else
    rm -f .dev/banco-ok
    echo "$(hora) Iniciando o Supabase local…"
    if npx supabase start >.dev/logs/supabase.log 2>&1; then
      continue
    fi
    echo "$(hora) Não subiu (veja .dev/logs/supabase.log). Se for falta de memória, pare outros containers no Docker Desktop. Nova tentativa em $((espera / 60)) min."
    tail -n 5 .dev/logs/supabase.log
    npx supabase stop >/dev/null 2>&1
    sleep "$espera"
    espera=$(( espera < 600 ? espera * 2 : 600 ))
    continue
  fi
  sleep 60
done
