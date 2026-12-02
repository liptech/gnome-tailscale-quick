<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/liptech-logo-dark.svg">
    <img src="assets/liptech-logo-light.svg" alt="Liptech" width="360">
  </picture>
</p>

# Tailscale Quick Settings (não oficial)

[English](README.md) · **Português (Brasil)** · [Español](README.es.md)

Extensão do GNOME Shell que coloca o Tailscale nas **Configurações Rápidas**, ao lado de Wi‑Fi e VPN. Feita por **Liptech**.

> **Aviso:** este é um projeto **não oficial**, feito pela Liptech. Ele **não é afiliado, patrocinado nem endossado pela Tailscale Inc.** “Tailscale” é marca registrada da Tailscale Inc. e aparece aqui só para dizer com qual software a extensão funciona.

## Capturas de tela

<p align="center">
  <img src="screenshots/tailscale-quick-settings-pt-BR.png" alt="Menu das Configurações Rápidas com a lista de máquinas" width="300">
  <img src="screenshots/tailscale-exit-node-en.png" alt="Escolha do exit node" width="300">
</p>
<p align="center">
  <img src="screenshots/preferences-general-en.png" alt="Preferências" width="380">
  <img src="screenshots/preferences-about-en.png" alt="Página Sobre" width="380">
</p>

<sub>As capturas usam dados de exemplo.</sub>

## Recursos

- Liga e desliga a conexão (`tailscale up` / `tailscale down`)
- Lista as máquinas da tailnet, com as online primeiro. Clicar em uma copia o IP 100.x para a área de transferência
- Escolhe ou remove o exit node
- Chaves para aceitar rotas, usar o DNS do Tailscale e bloquear conexões de entrada (shields up)
- Botão de login quando o nó precisa autenticar (abre a URL no navegador)
- Ícone no painel enquanto estiver conectado
- Preferências: intervalo de atualização, mostrar máquinas offline, ícone no painel
- Idiomas: inglês, português (Brasil) e espanhol

A extensão usa o comando `tailscale` que já vem com o cliente oficial. Nada roda como root. Ela só escreve na área de transferência quando você clica num IP e nunca lê o que está lá.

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

O zip fica em `dist/tailscale-quick@liptech.shell-extension.zip`.

## Traduções

As traduções ficam em `po/`. Depois de mudar textos no código:

```bash
python3 tools/i18n.py extract
```

Isso atualiza `po/tailscale-quick@liptech.pot`. Traduza os textos novos em cada `po/<idioma>.po`. O `build.sh` compila as traduções sozinho, sem precisar do pacote `gettext` do sistema.

## Licença

GPL-2.0-or-later. Veja [LICENSE](LICENSE).

© Liptech. O logo da Liptech pertence à Liptech.
