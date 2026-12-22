#!/usr/bin/env bash
# dedalo / run-card — mede o diff da branch contra o orçamento.
# Uso: diff-budget.sh [--base origin/main] [--budget 300] [--overshoot 10] [--exclude 'glob' ...]
# Conta linhas adicionadas + removidas desde o merge-base com a base, incluindo mudanças
# não commitadas e arquivos novos não rastreados. Globs usam o casamento do bash, em que
# '*' também cobre '/'. Por exemplo, '*generated*' casa com 'src/generated/x.ts'.
# Saída: tabela por arquivo + resumo. Exit 0 = dentro (ou estouro tolerado), 2 = acima, 1 = erro.

set -u
BASE=""
BUDGET=300
OVERSHOOT=10
EXCLUDES=()

while [ $# -gt 0 ]; do
  case "$1" in
    --base) BASE="$2"; shift 2 ;;
    --budget) BUDGET="$2"; shift 2 ;;
    --overshoot) OVERSHOOT="$2"; shift 2 ;;
    --exclude) EXCLUDES+=("$2"); shift 2 ;;
    -h|--help) sed -n '2,8p' "$0"; exit 0 ;;
    *) echo "argumento desconhecido: $1" >&2; exit 1 ;;
  esac
done

git rev-parse --git-dir >/dev/null 2>&1 || { echo "não é um repositório git" >&2; exit 1; }

if [ -z "$BASE" ]; then
  BASE=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null || echo "origin/main")
fi
MB=$(git merge-base "$BASE" HEAD 2>/dev/null) || { echo "merge-base com '$BASE' não encontrado" >&2; exit 1; }

is_excluded() {
  local p="$1" g
  for g in "${EXCLUDES[@]+"${EXCLUDES[@]}"}"; do
    # Glob proposital no lado direito (padrões de exclusão).
    # shellcheck disable=SC2053
    if [[ "$p" == $g ]] || [[ "${p##*/}" == $g ]]; then return 0; fi
  done
  return 1
}

total=0; excluded=0; files=0; binaries=0
printf '%-8s %-8s %s\n' "+" "-" "arquivo"

# Rastreados: merge-base -> working tree (inclui staged e unstaged).
while IFS=$'\t' read -r add del path; do
  [ -z "${path:-}" ] && continue
  # Renomeações aparecem como "a => b" ou "dir/{a => b}"; usa o destino.
  case "$path" in *" => "*) path=$(printf '%s' "$path" | sed -E 's/\{[^}]* => ([^}]*)\}/\1/; s/.* => //');; esac
  if [ "$add" = "-" ]; then
    binaries=$((binaries+1)); printf '%-8s %-8s %s (binário)\n' "-" "-" "$path"; continue
  fi
  n=$((add+del))
  if is_excluded "$path"; then
    excluded=$((excluded+n)); printf '%-8s %-8s %s (excluído)\n' "$add" "$del" "$path"
  else
    total=$((total+n)); files=$((files+1)); printf '%-8s %-8s %s\n' "$add" "$del" "$path"
  fi
done < <(git diff --numstat -M "$MB" -- 2>/dev/null)

# Não rastreados (arquivos novos ainda não adicionados).
while IFS= read -r path; do
  [ -z "$path" ] && continue
  if grep -Iq . "$path" 2>/dev/null || [ ! -s "$path" ]; then
    n=$(wc -l < "$path" | tr -d ' ')
  else
    binaries=$((binaries+1)); printf '%-8s %-8s %s (binário, não rastreado)\n' "-" "-" "$path"; continue
  fi
  if is_excluded "$path"; then
    excluded=$((excluded+n)); printf '%-8s %-8s %s (excluído, não rastreado)\n' "$n" "0" "$path"
  else
    total=$((total+n)); files=$((files+1)); printf '%-8s %-8s %s (não rastreado)\n' "$n" "0" "$path"
  fi
done < <(git ls-files --others --exclude-standard 2>/dev/null)

limit=$(( BUDGET + BUDGET * OVERSHOOT / 100 ))
if [ "$total" -le "$BUDGET" ]; then status="OK"; code=0
elif [ "$total" -le "$limit" ]; then status="TOLERADO (justifique no PR)"; code=0
else status="ACIMA (B5 se não der para enxugar)"; code=2
fi

echo
echo "base:       $BASE (merge-base ${MB:0:10})"
echo "contado:    $total linhas em $files arquivos"
echo "excluído:   $excluded linhas"
[ "$binaries" -gt 0 ] && echo "binários:   $binaries arquivo(s) (não contados)"
echo "orçamento:  $BUDGET (+${OVERSHOOT}% = $limit)"
echo "status:     $status"
exit "$code"
