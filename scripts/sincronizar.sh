#!/usr/bin/env bash
# Mantém o container em dia com o GitHub: a cada INTERVALO segundos busca novidades
# e, se a sua cópia não tiver alterações pendentes, atualiza sozinha.
# Migrações novas do banco (supabase/migrations) são aplicadas no Supabase local.
# Nada é enviado ao GitHub automaticamente: para publicar, use "Sincronizar" no VS Code.
set -uo pipefail
cd "$(dirname "$0")/.."
INTERVALO="${INTERVALO:-60}"
hora() { date '+%H:%M:%S'; }

while true; do
  ramo="$(git rev-parse --abbrev-ref HEAD 2>/dev/null)"
  if [ -n "$ramo" ] && [ "$ramo" != "HEAD" ] && git fetch -q origin "$ramo" 2>/dev/null; then
    atras="$(git rev-list --count "HEAD..origin/$ramo")"
    frente="$(git rev-list --count "origin/$ramo..HEAD")"
    if [ "$atras" -gt 0 ]; then
      if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
        echo "$(hora) $atras novidade(s) no GitHub, mas há alterações locais não salvas: atualize pelo VS Code (Sincronizar)."
      else
        antes="$(git rev-parse HEAD)"
        if [ "$frente" -gt 0 ]; then
          git rebase -q "origin/$ramo" || { git rebase --abort; echo "$(hora) Conflito ao combinar com o GitHub: resolva pelo VS Code."; }
        else
          git merge -q --ff-only "origin/$ramo"
        fi
        depois="$(git rev-parse HEAD)"
        if [ "$antes" != "$depois" ]; then
          echo "$(hora) Atualizado do GitHub: $(git log --format='%h %s' -1)"
          if git diff --name-only "$antes" "$depois" | grep -q '^supabase/migrations/'; then
            npx supabase migration up && echo "$(hora) Migrações novas aplicadas no banco local."
          fi
        fi
      fi
    fi
  fi
  # garante que o vigia do banco local está rodando (containers criados antes dele)
  if ! { [ -f .dev/banco.pid ] && kill -0 "$(cat .dev/banco.pid)" 2>/dev/null; } && [ -f scripts/garantir-banco.sh ]; then
    nohup bash scripts/garantir-banco.sh >>.dev/logs/banco.log 2>&1 &
    echo $! > .dev/banco.pid
  fi
  sleep "$INTERVALO"
done
