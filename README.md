<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/liptech-logo-dark.svg">
    <img src="assets/liptech-logo-light.svg" alt="Liptech" width="360">
  </picture>
</p>

# Tailscale Quick Settings (Unofficial)

**English** · [Português (Brasil)](README.pt-BR.md) · [Español](README.es.md)

A GNOME Shell extension that puts Tailscale in **Quick Settings**, next to Wi‑Fi and VPN. Made by **Liptech**.

> **Disclaimer:** this is an **unofficial** project by Liptech. It is **not affiliated with, sponsored or endorsed by Tailscale Inc.** “Tailscale” is a registered trademark of Tailscale Inc., used here only to say which software the extension works with.

## Screenshots

<p align="center">
  <img src="screenshots/tailscale-quick-settings-en.png" alt="Quick Settings menu with the list of machines" width="300">
  <img src="screenshots/tailscale-exit-node-en.png" alt="Choosing an exit node" width="300">
</p>
<p align="center">
  <img src="screenshots/preferences-general-en.png" alt="Preferences" width="380">
  <img src="screenshots/preferences-about-en.png" alt="About page" width="380">
</p>

<sub>Screenshots use example data.</sub>

## Features

- Connect and disconnect (`tailscale up` / `tailscale down`)
- List the machines in your tailnet, online ones first. Clicking one copies its 100.x IP to the clipboard
- Choose or clear the exit node
- Switches for accept routes, Tailscale DNS and blocking incoming connections (shields up)
- Log-in button when the node needs to authenticate (opens the URL in your browser)
- Panel icon while connected
- Preferences: refresh interval, show offline machines, panel icon
- Languages: English, Portuguese (Brazil), Spanish

The extension uses the `tailscale` command that ships with the official client. Nothing runs as root. It only writes to the clipboard when you click an IP and never reads from it.

## Requirements

- GNOME Shell 46
- Tailscale installed, with the `tailscaled` service running
- Your user set as the operator, so sudo isn't needed (only once):

  ```bash
  sudo tailscale set --operator=$USER
  ```

## Local install

```bash
./install.sh
```

On Wayland, GNOME only loads new extensions after you log out and back in.

## Build the package for extensions.gnome.org

```bash
./build.sh
```

The zip is written to `dist/tailscale-quick@liptech.shell-extension.zip`.

## Translations

Translations live in `po/`. After changing strings in the code:

```bash
python3 tools/i18n.py extract
```

This updates `po/tailscale-quick@liptech.pot`. Translate the new strings in each `po/<lang>.po`. `build.sh` compiles them, so the system `gettext` package isn't needed.

## Development

- Logs: `journalctl -f -o cat /usr/bin/gnome-shell`
- Preferences: `gnome-extensions prefs tailscale-quick@liptech`

| File | Purpose |
|---|---|
| `extension.js` | Toggle, menu and panel icon |
| `tailscale.js` | Talks to the `tailscale` command |
| `prefs.js` | Preferences and About page (libadwaita) |
| `schemas/` | Extension settings |
| `po/`, `tools/i18n.py` | Translations |
| `assets/` | Liptech logos (light and dark theme) |

## License

GPL-2.0-or-later. See [LICENSE](LICENSE).

© Liptech. The Liptech logo belongs to Liptech.
