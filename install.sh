#!/usr/bin/env bash
# Instala as skills do Dédalo num diretório de skills.
# Uso: ./install.sh [--link] [--force] <destino>
#   ex.: ./install.sh ~/.claude/skills
#        ./install.sh --link /repo/.claude/skills
#        ./install.sh ~/.agents/skills
# --link  cria symlinks (atualizações do framework valem na hora)
# --force substitui skills de mesmo nome já existentes no destino

set -euo pipefail
LINK=0; FORCE=0; DEST=""
for a in "$@"; do
  case "$a" in
    --link) LINK=1 ;;
    --force) FORCE=1 ;;
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    *) DEST="$a" ;;
  esac
done
[ -n "$DEST" ] || { sed -n '2,9p' "$0"; exit 1; }

SRC="$(cd "$(dirname "$0")" && pwd)/skills"
mkdir -p "$DEST"

for skill in "$SRC"/*/; do
  name=$(basename "$skill")
  target="$DEST/$name"
  if [ -e "$target" ] || [ -L "$target" ]; then
    if [ "$FORCE" -eq 1 ]; then rm -rf "$target"; else echo "pulando $name (já existe; use --force)"; continue; fi
  fi
  if [ "$LINK" -eq 1 ]; then ln -s "${skill%/}" "$target"; else cp -R "${skill%/}" "$target"; fi
  chmod +x "$target"/scripts/*.sh 2>/dev/null || true
  echo "instalado $name → $target"
done
