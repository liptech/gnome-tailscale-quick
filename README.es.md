<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/liptech-logo-dark.svg">
    <img src="assets/liptech-logo-light.svg" alt="Liptech" width="360">
  </picture>
</p>

# Tailscale Quick Settings (no oficial)

[English](README.md) · [Português (Brasil)](README.pt-BR.md) · **Español**

Extensión de GNOME Shell que coloca Tailscale en la **Configuración rápida**, junto a Wi‑Fi y VPN. Hecha por **Liptech**.

> **Aviso:** este es un proyecto **no oficial** de Liptech. **No está afiliado, patrocinado ni respaldado por Tailscale Inc.** «Tailscale» es una marca registrada de Tailscale Inc. y aparece aquí solo para indicar con qué software funciona la extensión.

## Capturas de pantalla

<p align="center">
  <img src="screenshots/tailscale-quick-settings-en.png" alt="Menú de Configuración rápida con la lista de equipos" width="300">
  <img src="screenshots/tailscale-exit-node-en.png" alt="Elección del nodo de salida" width="300">
</p>
<p align="center">
  <img src="screenshots/preferences-general-en.png" alt="Preferencias" width="380">
  <img src="screenshots/preferences-about-en.png" alt="Página Acerca de" width="380">
</p>

<sub>Las capturas usan datos de ejemplo (en inglés).</sub>

## Funciones

- Conecta y desconecta (`tailscale up` / `tailscale down`)
- Lista los equipos de tu tailnet, primero los que están en línea. Al hacer clic en uno se copia su IP 100.x al portapapeles
- Elige o quita el nodo de salida
- Interruptores para aceptar rutas, usar el DNS de Tailscale y bloquear conexiones entrantes (shields up)
- Botón de inicio de sesión cuando el nodo necesita autenticarse (abre la URL en el navegador)
- Icono en el panel mientras está conectado
- Preferencias: intervalo de actualización, mostrar equipos sin conexión, icono en el panel
- Idiomas: inglés, portugués (Brasil) y español

La extensión usa el comando `tailscale` que viene con el cliente oficial. Nada se ejecuta como root. Solo escribe en el portapapeles cuando haces clic en una IP y nunca lee su contenido.

## Requisitos

- GNOME Shell 46
- Tailscale instalado, con el servicio `tailscaled` en ejecución
- Tu usuario configurado como operador, para no necesitar sudo (solo una vez):

  ```bash
  sudo tailscale set --operator=$USER
  ```

## Instalación local

```bash
./install.sh
```

En Wayland, GNOME solo carga extensiones nuevas después de cerrar sesión y volver a entrar.

## Generar el paquete para extensions.gnome.org

```bash
./build.sh
```

El zip queda en `dist/tailscale-quick@liptech.shell-extension.zip`.

## Traducciones

Las traducciones están en `po/`. Después de cambiar textos en el código:

```bash
python3 tools/i18n.py extract
```

Esto actualiza `po/tailscale-quick@liptech.pot`. Traduce los textos nuevos en cada `po/<idioma>.po`. `build.sh` compila las traducciones por sí solo, sin necesitar el paquete `gettext` del sistema.

## Licencia

GPL-2.0-or-later. Consulta [LICENSE](LICENSE).

© Liptech. El logo de Liptech pertenece a Liptech.
