// SPDX-License-Identifier: GPL-2.0-or-later
// Tailscale Quick Settings (Unofficial) — by Liptech. Not affiliated with Tailscale Inc.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences, gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class TailscaleQuickPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window._settings = settings;

        window.add(this._generalPage(settings));
        window.add(this._aboutPage(window));
    }

    _generalPage(settings) {
        const page = new Adw.PreferencesPage({
            title: _('General'),
            icon_name: 'preferences-system-symbolic',
        });

        const group = new Adw.PreferencesGroup({title: _('General')});
        page.add(group);

        const interval = Adw.SpinRow.new_with_range(3, 300, 1);
        interval.title = _('Refresh interval');
        interval.subtitle = _('Seconds between queries to tailscaled');
        settings.bind('refresh-interval', interval, 'value', Gio.SettingsBindFlags.DEFAULT);
        group.add(interval);

        const offline = new Adw.SwitchRow({title: _('Show offline machines')});
        settings.bind('show-offline', offline, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(offline);

        const icon = new Adw.SwitchRow({
            title: _('Panel icon'),
            subtitle: _('Show the icon in the top bar while connected'),
        });
        settings.bind('show-panel-icon', icon, 'active', Gio.SettingsBindFlags.DEFAULT);
        group.add(icon);

        page.add(new Adw.PreferencesGroup({
            title: _('Permissions'),
            description: _('To connect/disconnect without sudo, run once:\n%s')
                .replace('%s', 'sudo tailscale set --operator=$USER'),
        }));

        return page;
    }

    _aboutPage(window) {
        const page = new Adw.PreferencesPage({
            title: _('About'),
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

        // Liptech logo: light or dark variant following the theme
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
            label: `<span size="large" weight="bold">${escapeMarkup(_('Tailscale Quick Settings (Unofficial)'))}</span>`,
            use_markup: true,
        }));
        box.append(new Gtk.Label({
            label: _('Version %s').replace('%s', this.metadata['version-name'] ?? this.metadata.version ?? '—'),
            css_classes: ['dim-label'],
        }));
        box.append(new Gtk.Label({
            label: [
                _('<b>Unofficial</b> project, developed by <b>Liptech</b>.'),
                _('Not affiliated with, sponsored or endorsed by Tailscale Inc.'),
                _('“Tailscale” is a registered trademark of Tailscale Inc.'),
            ].join('\n'),
            use_markup: true,
            wrap: true,
            justify: Gtk.Justification.CENTER,
        }));
        box.append(new Gtk.Label({
            label: _('License GPL-2.0-or-later. No warranty.'),
            css_classes: ['dim-label', 'caption'],
        }));
        if (this.metadata.url) {
            box.append(new Gtk.LinkButton({
                uri: this.metadata.url,
                label: _('Source code'),
                halign: Gtk.Align.CENTER,
            }));
        }

        group.add(box);
        return page;
    }
}

function escapeMarkup(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
