// SPDX-License-Identifier: GPL-2.0-or-later
// Tailscale Quick Settings (não oficial) — Liptech
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const DISCLAIMER =
    'Projeto <b>não oficial</b>, desenvolvido por <b>Liptech</b>.\n' +
    'Não é afiliado, patrocinado nem endossado pela Tailscale Inc.\n' +
    '“Tailscale” é marca registrada da Tailscale Inc.';

export default class TailscaleQuickPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window._settings = settings;

        window.add(this._generalPage(settings));
        window.add(this._aboutPage(window));
    }

    _generalPage(settings) {
        const page = new Adw.PreferencesPage({
            title: 'Geral',
            icon_name: 'preferences-system-symbolic',
        });

        const group = new Adw.PreferencesGroup({title: 'Geral'});
        page.add(group);

        const interval = Adw.SpinRow.new_with_range(3, 300, 1);
        interval.title = 'Intervalo de atualização';
        interval.subtitle = 'Segundos entre consultas ao tailscaled';
        settings.bind('refresh-interval', interval, 'value', Gio.SettingsBindFlags.DEFAULT);
        group.add(interval);

        const offline = new Adw.SwitchRow({title: 'Mostrar máquinas offline'});
        settings.bind('show-offline', offline, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(offline);

        const icon = new Adw.SwitchRow({
            title: 'Ícone no painel',
            subtitle: 'Mostrar o ícone na barra superior quando conectado',
        });
        settings.bind('show-panel-icon', icon, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(icon);

        page.add(new Adw.PreferencesGroup({
            title: 'Permissões',
            description: 'Para ligar/desligar sem sudo, execute uma vez:\nsudo tailscale set --operator=$USER',
        }));

        return page;
    }

    _aboutPage(window) {
        const page = new Adw.PreferencesPage({
            title: 'Sobre',
            icon_name: 'help-about-symbolic',
        });
        const group = new Adw.PreferencesGroup();
        page.add(group);

        const box = new Gtk.Box({
            orientation: Gtk.Orientation.VERTICAL,
            spacing: 18,
            margin_top: 24,
            margin_bottom: 24,
        });

        // Logo Liptech: versão clara ou escura conforme o tema
        const logo = new Gtk.Picture({
            can_shrink: true,
            content_fit: Gtk.ContentFit.CONTAIN,
            height_request: 140,
            alternative_text: 'Liptech',
        });
        const styleManager = Adw.StyleManager.get_default();
        const updateLogo = () => {
            const variant = styleManager.dark ? 'dark' : 'light';
            logo.set_filename(`${this.path}/assets/liptech-logo-${variant}.svg`);
        };
        updateLogo();
        const darkId = styleManager.connect('notify::dark', updateLogo);
        window.connect('close-request', () => {
            styleManager.disconnect(darkId);
            return false;
        });
        box.append(logo);

        box.append(new Gtk.Label({
            label: `<span size="large" weight="bold">${this.metadata.name}</span>`,
            use_markup: true,
        }));
        box.append(new Gtk.Label({
            label: `Versão ${this.metadata['version-name'] ?? this.metadata.version ?? '—'}`,
            css_classes: ['dim-label'],
        }));
        box.append(new Gtk.Label({
            label: DISCLAIMER,
            use_markup: true,
            wrap: true,
            justify: Gtk.Justification.CENTER,
        }));
        box.append(new Gtk.Label({
            label: 'Licença GPL-2.0-or-later. Sem nenhuma garantia.',
            css_classes: ['dim-label', 'caption'],
        }));
        if (this.metadata.url) {
            box.append(new Gtk.LinkButton({
                uri: this.metadata.url,
                label: 'Código-fonte',
                halign: Gtk.Align.CENTER,
            }));
        }

        group.add(box);
        return page;
    }
}
