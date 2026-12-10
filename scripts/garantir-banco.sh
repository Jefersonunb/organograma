#!/usr/bin/env bash
# Mantém o Supabase local de pé: se não estiver rodando, sobe; quando responde, aplica as
# migrações e, na primeira vez, copia os dados atuais da nuvem.
# Em computadores lentos ou com pouca memória os serviços demoram a ficar "saudáveis":
# por isso sobe sem esperar a checagem de saúde e acompanha até o banco e a API responderem.
# O Studio (painel de tabelas) fica desligado para economizar memória. Para ligá-lo:
#   SUPABASE_COMPLETO=1 bash scripts/garantir-banco.sh
set -uo pipefail
cd "$(dirname "$0")/.."
hora() { date '+%H:%M:%S'; }
EXCLUIR="studio,postgres-meta,imgproxy,edge-runtime,logflare,vector,supavisor"
[ "${SUPABASE_COMPLETO:-}" = 1 ] && EXCLUIR="imgproxy,edge-runtime,logflare,vector,supavisor"
CHAVE="$(grep -o "SUPABASE_ANON_KEY: '[^']*'" config.local.js 2>/dev/null | cut -d"'" -f2)"

cli_ok() { npx --no-install supabase --version >/dev/null 2>&1; }
db_ok() { docker exec supabase_db_organograma pg_isready -U postgres -h 127.0.0.1 >/dev/null 2>&1; }
api_ok() { curl -fsS -o /dev/null --max-time 5 -H "apikey: $CHAVE" "http://127.0.0.1:54321/rest/v1/" 2>/dev/null; }

while true; do
  if ! cli_ok; then
    echo "$(hora) CLI do Supabase ausente: reinstalando…"
    npm install --no-audit --no-fund --include=optional >/dev/null 2>&1 \
      || npm install --no-audit --no-fund --no-save "@supabase/cli-linux-$( [ "$(uname -m)" = aarch64 ] && echo arm64 || echo x64 )" >/dev/null 2>&1
  fi

  if db_ok && api_ok; then
    if [ ! -f .dev/banco-ok ]; then
      npx supabase migration up >>.dev/logs/supabase.log 2>&1 && echo "$(hora) Migrações em dia."
      if [ ! -f .dev/dados-copiados ]; then
        node scripts/copiar-dados-da-nuvem.mjs && date -Iseconds > .dev/dados-copiados
      fi
      date -Iseconds > .dev/banco-ok
      echo "$(hora) Banco local pronto: http://localhost:3000"
    fi
    sleep 60
    continue
  fi

  rm -f .dev/banco-ok
  if docker ps --format '{{.Names}}' | grep -q '^supabase_db_organograma$'; then
    # já existe: só falta terminar de subir. Depois de 15 min, completa os serviços que faltarem.
    if [ -f .dev/subindo-desde ] && [ $(( $(date +%s) - $(cat .dev/subindo-desde) )) -gt 900 ]; then
      echo "$(hora) Faz mais de 15 min: iniciando de novo os serviços que faltam…"
      npx supabase start --ignore-health-check -x "$EXCLUIR" >>.dev/logs/supabase.log 2>&1
      date +%s > .dev/subindo-desde
    else
      echo "$(hora) Supabase ainda subindo; aguardando o banco e a API responderem…"
    fi
    sleep 30
    continue
  fi

  echo "$(hora) Iniciando o Supabase local (sem o Studio, para economizar memória)…"
  date +%s > .dev/subindo-desde
  if ! npx supabase start --ignore-health-check -x "$EXCLUIR" >.dev/logs/supabase.log 2>&1; then
    echo "$(hora) Não subiu (veja .dev/logs/supabase.log). Se for falta de memória, pare outros containers no Docker Desktop. Nova tentativa em 2 min."
    tail -n 4 .dev/logs/supabase.log
    sleep 120
  fi
done
