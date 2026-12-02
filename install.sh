#!/usr/bin/env bash
# Empacota e instala a extensão para o usuário atual (uso local/desenvolvimento).
set -euo pipefail
cd "$(dirname "$0")"
UUID="$(python3 -c 'import json;print(json.load(open("metadata.json"))["uuid"])')"
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

glib-compile-schemas --strict --dry-run schemas/
gnome-extensions pack --force \
  --extra-source=tailscale.js \
  --extra-source=icons \
  --extra-source=assets \
  --extra-source=LICENSE \
  --out-dir="$OUT" .
gnome-extensions install --force "$OUT/$UUID.shell-extension.zip"

echo "Instalada em ~/.local/share/gnome-shell/extensions/$UUID"
if ! gnome-extensions enable "$UUID" 2>/dev/null; then
  echo "No Wayland, faça logout/login e depois: gnome-extensions enable $UUID"
fi
