#!/usr/bin/env bash
# Builds the extensions.gnome.org upload zip into dist/.
# Translations are compiled with tools/i18n.py (no system gettext needed).
# GNOME 45+ compiles GSettings schemas itself, so gschemas.compiled is not shipped.
set -euo pipefail
cd "$(dirname "$0")"
UUID="$(python3 -c 'import json;print(json.load(open("metadata.json"))["uuid"])')"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
# Build in a local temp dir: zip cannot update files in place on network mounts.
ZIP="$STAGE/$UUID.shell-extension.zip"
mkdir -p dist "$STAGE/nopo"

glib-compile-schemas --strict --dry-run schemas/
gnome-extensions pack --force \
  --extra-source=tailscale.js \
  --extra-source=icons \
  --extra-source=assets \
  --extra-source=LICENSE \
  --podir="$STAGE/nopo" \
  --out-dir="$STAGE" .
python3 tools/i18n.py compile "$STAGE" >/dev/null
(cd "$STAGE" && zip -qr "$ZIP" locale)
if unzip -l "$ZIP" | grep -q gschemas.compiled; then
  zip -qd "$ZIP" schemas/gschemas.compiled
fi

cp "$ZIP" dist/
echo "Package: dist/$UUID.shell-extension.zip"
unzip -l "dist/$UUID.shell-extension.zip"
