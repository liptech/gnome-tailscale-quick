#!/usr/bin/env bash
# Gera o zip para envio ao extensions.gnome.org em dist/.
# Para GNOME 45+ o gschemas.compiled não deve ir no pacote.
set -euo pipefail
cd "$(dirname "$0")"
UUID="$(python3 -c 'import json;print(json.load(open("metadata.json"))["uuid"])')"
mkdir -p dist

glib-compile-schemas --strict --dry-run schemas/
gnome-extensions pack --force \
  --extra-source=tailscale.js \
  --extra-source=icons \
  --extra-source=assets \
  --extra-source=LICENSE \
  --out-dir=dist .
if unzip -l "dist/$UUID.shell-extension.zip" | grep -q gschemas.compiled; then
  zip -qd "dist/$UUID.shell-extension.zip" schemas/gschemas.compiled
fi

echo "Pacote: dist/$UUID.shell-extension.zip"
unzip -l "dist/$UUID.shell-extension.zip"
