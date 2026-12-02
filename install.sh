#!/usr/bin/env bash
# Builds and installs the extension for the current user (local/dev use).
set -euo pipefail
cd "$(dirname "$0")"
UUID="$(python3 -c 'import json;print(json.load(open("metadata.json"))["uuid"])')"
./build.sh >/dev/null
gnome-extensions install --force "dist/$UUID.shell-extension.zip"
# Local installs need the compiled schema (extensions.gnome.org does this itself).
glib-compile-schemas "$HOME/.local/share/gnome-shell/extensions/$UUID/schemas"

echo "Installed to ~/.local/share/gnome-shell/extensions/$UUID"
if ! gnome-extensions enable "$UUID" 2>/dev/null; then
  echo "On Wayland, log out/in, then: gnome-extensions enable $UUID"
fi
