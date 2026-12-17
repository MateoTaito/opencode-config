#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
TARGET="${OPENCODE_CONFIG_DIR:-$HOME/.config/opencode}"
CODEX_DIR="$HOME/.local/share/opencode-quota"
CODEX_BIN="$HOME/.local/bin/codex"
TMP_DIR="$(mktemp -d)"
BACKUP=""

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

install_file() {
  local src="$1"
  local rel="$2"
  local dest="$TARGET/$rel"

  mkdir -p "$(dirname -- "$dest")"

  if [ -f "$dest" ] && cmp -s "$src" "$dest"; then
    return 0
  fi

  if [ -e "$dest" ] || [ -L "$dest" ]; then
    if [ -z "$BACKUP" ]; then
      BACKUP="$TARGET.backup-$(date +%Y%m%d-%H%M%S)"
    fi
    mkdir -p "$BACKUP/$(dirname -- "$rel")"
    cp -a -- "$dest" "$BACKUP/$rel"
  fi

  cp -- "$src" "$dest"
  echo "  ↑ $rel"
}

echo "Aplicando configuración de OpenCode en $TARGET"
mkdir -p "$TARGET"

template="$(<"$REPO_DIR/config/opencode.json.in")"
printf '%s\n' "${template//@HOME@/$HOME}" > "$TMP_DIR/opencode.json"
install_file "$TMP_DIR/opencode.json" "opencode.json"

while IFS= read -r -d '' src; do
  rel="${src#"$REPO_DIR/config/"}"
  install_file "$src" "$rel"
done < <(find "$REPO_DIR/config" -type f ! -name 'opencode.json.in' -print0 | LC_ALL=C sort -z)

echo "Configurando Codex para el panel de cuota"
if [ -x "$CODEX_DIR/node_modules/.bin/codex" ] &&
   cmp -s "$REPO_DIR/deps/codex/package.json" "$CODEX_DIR/package.json" &&
   cmp -s "$REPO_DIR/deps/codex/package-lock.json" "$CODEX_DIR/package-lock.json"; then
  echo "  Codex ya está instalado"
else
  if ! command -v npm >/dev/null 2>&1; then
    echo "Error: se requiere Node.js/npm para instalar @openai/codex." >&2
    exit 1
  fi
  mkdir -p "$CODEX_DIR"
  cp -- "$REPO_DIR/deps/codex/package.json" "$CODEX_DIR/package.json"
  cp -- "$REPO_DIR/deps/codex/package-lock.json" "$CODEX_DIR/package-lock.json"
  npm ci --prefix "$CODEX_DIR" --no-audit --no-fund
fi
mkdir -p "$HOME/.local/bin"
ln -sfn "$CODEX_DIR/node_modules/.bin/codex" "$CODEX_BIN"

if [ -x "$HOME/.local/bin/blender-mcp" ] && [ -x "$HOME/.local/bin/blender" ]; then
  echo "  Binarios del MCP de Blender encontrados"
else
  echo "  Aviso: faltan ~/.local/bin/blender-mcp o ~/.local/bin/blender; el MCP de Blender no conectará hasta instalarlos"
fi

if [ -n "$BACKUP" ]; then
  echo "Respaldo de archivos reemplazados: $BACKUP"
fi
if ! "$CODEX_BIN" login status >/dev/null 2>&1; then
  echo "Siguiente paso: inicia sesión en Codex con $CODEX_BIN login"
fi
echo "Listo. Recarga OpenCode (/reload) o reinícialo."
