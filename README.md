<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/liptech-logo-dark.svg">
    <img src="assets/liptech-logo-light.svg" alt="Liptech" width="360">
  </picture>
</p>

# Tailscale Quick Settings (não oficial)

Extensão do GNOME Shell que coloca o Tailscale nas **Configurações Rápidas**, ao lado de Wi‑Fi e VPN. Feita por **Liptech**.

> **Aviso:** este é um projeto **não oficial**, feito pela Liptech. Ele **não é afiliado, patrocinado nem endossado pela Tailscale Inc.** “Tailscale” é marca registrada da Tailscale Inc. e aparece aqui só para dizer com qual software a extensão funciona.
>
> *Unofficial project by Liptech. Not affiliated with, sponsored or endorsed by Tailscale Inc.*

## Recursos

- Liga e desliga a conexão (`tailscale up` / `tailscale down`)
- Lista as máquinas da tailnet, com as online primeiro. Clicar em uma copia o IP 100.x
- Escolhe ou remove o exit node
- Chaves para aceitar rotas, usar o DNS do Tailscale e bloquear conexões de entrada (shields up)
- Botão de login quando o nó precisa autenticar (abre a URL no navegador)
- Ícone no painel enquanto estiver conectado
- Preferências: intervalo de atualização, mostrar máquinas offline, ícone no painel

A extensão usa o comando `tailscale` que já vem com o cliente oficial. Nada roda como root.

## Requisitos

- GNOME Shell 46
- Tailscale instalado, com o serviço `tailscaled` rodando
- Seu usuário definido como operador, para não precisar de sudo (basta uma vez):

  ```bash
  sudo tailscale set --operator=$USER
  ```

## Instalação local

```bash
./install.sh
```

No Wayland, o GNOME só carrega extensões novas depois de sair da sessão e entrar de novo.

## Gerar o pacote para o extensions.gnome.org

```bash
./build.sh
```

O zip fica em `dist/tailscale-quick@liptech.shell-extension.zip`. Envie esse arquivo em <https://extensions.gnome.org/upload/>.

## Desenvolvimento

- Logs: `journalctl -f -o cat /usr/bin/gnome-shell`
- Preferências: `gnome-extensions prefs tailscale-quick@liptech`

| Arquivo | Função |
|---|---|
| `extension.js` | Botão, menu e ícone do painel |
| `tailscale.js` | Comunicação com o comando `tailscale` |
| `prefs.js` | Preferências e página "Sobre" (libadwaita) |
| `schemas/` | Configurações da extensão |
| `assets/` | Logos da Liptech (tema claro e escuro) |

## Licença

GPL-2.0-or-later. Veja [LICENSE](LICENSE).

© Liptech. O logo da Liptech pertence à Liptech.
