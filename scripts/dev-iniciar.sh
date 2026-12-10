#!/usr/bin/env bash
# Sobe o ambiente local: Supabase local + app em http://localhost:3000 + sincronização com o GitHub.
# Roda sozinho toda vez que o container inicia (postStartCommand). Pode rodar de novo à vontade.
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p .dev/logs
log() { echo "[organograma] $*"; }

# 1) Docker interno pronto?
for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done
if ! docker info >/dev/null 2>&1; then
  log "O Docker interno do container não respondeu. Reabra o container (Dev Containers: Rebuild/Reopen)."
  exit 1
fi

# 2) Supabase local (na primeira vez baixa as imagens: alguns minutos)
[ -d node_modules/supabase ] || npm install --no-audit --no-fund
log "Iniciando o Supabase local…"
if ! npx supabase start >.dev/logs/supabase.log 2>&1; then
  log "Falha ao iniciar o Supabase local. Veja .dev/logs/supabase.log"
  log "Dica: se for falta de memória, pare outros containers no Docker Desktop ou aumente a memória do WSL."
  tail -n 20 .dev/logs/supabase.log
  exit 1
fi
npx supabase migration up >>.dev/logs/supabase.log 2>&1 || log "Aviso: 'supabase migration up' falhou (veja .dev/logs/supabase.log)"

# 3) config.local.js: faz o app em localhost usar o banco local (não vai para o GitHub)
eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|PUBLISHABLE_KEY)=')"
CHAVE="${ANON_KEY:-${PUBLISHABLE_KEY:-}}"
cat > config.local.js <<EOF
// Gerado por scripts/dev-iniciar.sh — aponta o app para o Supabase LOCAL. Não versionar.
Object.assign(window.APP_CONFIG, {
  SUPABASE_URL: '${API_URL}',
  SUPABASE_ANON_KEY: '${CHAVE}',
  AMBIENTE: 'local',
});
EOF

# 4) Primeira vez: traz os dados atuais da nuvem para o banco local
if [ ! -f .dev/dados-copiados ]; then
  if node scripts/copiar-dados-da-nuvem.mjs; then date -Iseconds > .dev/dados-copiados
  else log "Não consegui copiar os dados da nuvem agora; o banco local ficou com os dados de exemplo (supabase/seed.sql)."
  fi
fi

# 5) Servidor do app (porta 3000) e sincronização com o GitHub, em segundo plano
ativo() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }
if ! ativo .dev/servidor.pid; then
  nohup node scripts/servidor.mjs 3000 >.dev/logs/servidor.log 2>&1 &
  echo $! > .dev/servidor.pid
fi
if ! ativo .dev/sincronizar.pid; then
  nohup bash scripts/sincronizar.sh >.dev/logs/sincronizar.log 2>&1 &
  echo $! > .dev/sincronizar.pid
fi

log "Pronto."
log "  App local ........ http://localhost:3000"
log "  Tabelas (Studio) . http://localhost:54323"
log "  E-mails de teste . http://localhost:54324"
log "  Registros ........ .dev/logs/"
