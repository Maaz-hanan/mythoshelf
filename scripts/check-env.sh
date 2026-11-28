#!/usr/bin/env bash
# Prints the versions of tools MythoShelf needs. Read-only: changes nothing.
show() {
  local name="$1"; shift
  if command -v "$1" >/dev/null 2>&1; then
    printf "%-14s %s\n" "$name" "$("$@" 2>&1 | head -n1)"
  else
    printf "%-14s %s\n" "$name" "NOT INSTALLED"
  fi
}

echo "== MythoShelf environment check =="
printf "%-14s %s\n" "macOS" "$(sw_vers -productVersion 2>/dev/null || echo unknown)"
printf "%-14s %s\n" "Chip" "$(uname -m)"
printf "%-14s %s\n" "Shell" "$SHELL"
printf "%-14s %s\n" "Directory" "$(pwd)"
show "node" node -v
show "npm" npm -v
show "git" git --version
show "brew" brew --version
show "docker" docker --version
if command -v docker >/dev/null 2>&1; then
  show "docker compose" docker compose version
  if docker info >/dev/null 2>&1; then echo "docker daemon  running"; else echo "docker daemon  NOT RUNNING"; fi
fi
show "psql" psql --version

echo
echo "== Ports (should be free: 5173 web, 4000 api, 5432 postgres, 8025 mailpit) =="
for p in 5173 4000 5432 8025; do
  if lsof -iTCP:"$p" -sTCP:LISTEN -n -P >/dev/null 2>&1; then
    echo "port $p  IN USE"
  else
    echo "port $p  free"
  fi
done

echo
echo "== Project files =="
ls -la docs 2>/dev/null || echo "docs/ missing"
