#!/usr/bin/env bash
# Sobe o ambiente local: app em http://localhost:3000, sincronização com o GitHub
# e Supabase local (em segundo plano, tentando de novo se faltar memória).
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
# CLI do Supabase pronta? (o binário vem num pacote opcional do npm que às vezes não baixa)
if ! npx --no-install supabase --version >/dev/null 2>&1; then
  log "Instalando a CLI do Supabase…"
  npm install --no-audit --no-fund --include=optional >.dev/logs/npm.log 2>&1 \
    || npm install --no-audit --no-fund --no-save "@supabase/cli-linux-$( [ "$(uname -m)" = aarch64 ] && echo arm64 || echo x64 )" >>.dev/logs/npm.log 2>&1
fi

# 2) config.local.js: o app em localhost:3000 usa SEMPRE o banco local (nunca a nuvem).
#    As chaves abaixo são as chaves padrão de desenvolvimento do Supabase local.
if [ ! -f config.local.js ]; then
  cat > config.local.js <<'EOF'
// Gerado por scripts/dev-iniciar.sh — aponta o app para o Supabase LOCAL. Não versionar.
Object.assign(window.APP_CONFIG, {
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0',
  AMBIENTE: 'local',
});
EOF
fi

# 3) Servidor do app, sincronização com o GitHub e vigia do banco, em segundo plano
ativo() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }
if ! ativo .dev/servidor.pid; then
  nohup node scripts/servidor.mjs 3000 >.dev/logs/servidor.log 2>&1 &
  echo $! > .dev/servidor.pid
fi
if ! ativo .dev/sincronizar.pid; then
  nohup bash scripts/sincronizar.sh >.dev/logs/sincronizar.log 2>&1 &
  echo $! > .dev/sincronizar.pid
fi
if ! ativo .dev/banco.pid; then
  nohup bash scripts/garantir-banco.sh >.dev/logs/banco.log 2>&1 &
  echo $! > .dev/banco.pid
fi

log "Pronto. O banco local sobe em segundo plano (na primeira vez, alguns minutos)."
log "  App local ........ http://localhost:3000"
log "  Tabelas (Studio) . http://localhost:54323 (só com SUPABASE_COMPLETO=1)"
log "  E-mails de teste . http://localhost:54324"
log "  Registros ........ .dev/logs/ (banco.log mostra o andamento do banco)"
