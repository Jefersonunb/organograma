#!/bin/sh
# Troca o banco usado pelo app quando SUPABASE_URL e SUPABASE_ANON_KEY são informados.
set -e
CFG=/usr/share/nginx/html/config.js
if [ -n "${SUPABASE_URL:-}" ] && [ -n "${SUPABASE_ANON_KEY:-}" ]; then
  sed -i "s#SUPABASE_URL: '[^']*'#SUPABASE_URL: '${SUPABASE_URL}'#; s#SUPABASE_ANON_KEY: '[^']*'#SUPABASE_ANON_KEY: '${SUPABASE_ANON_KEY}'#" "$CFG"
  echo "organograma: usando o banco ${SUPABASE_URL}"
else
  echo "organograma: usando o banco definido em config.js"
fi
