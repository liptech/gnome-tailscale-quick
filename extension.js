// SPDX-License-Identifier: GPL-2.0-or-later
// Tailscale Quick Settings (não oficial) — Liptech. Sem afiliação com a Tailscale Inc.
import GObject from 'gi://GObject';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Tailscale, TailscaleError} from './tailscale.js';

const ADMIN_URL = 'https://login.tailscale.com/admin/machines';
const OPERATOR_HINT = 'Execute uma vez no terminal:\nsudo tailscale set --operator=$USER';

function shortName(peer) {
    // DNSName = "host.tailnet.ts.net." -> "host"
    const dns = (peer.DNSName ?? '').split('.')[0];
    return dns || peer.HostName || '?';
}

function ipv4(peer) {
    return (peer.TailscaleIPs ?? []).find(ip => !ip.includes(':')) ??
        (peer.TailscaleIPs ?? [])[0] ?? '';
}

function copyToClipboard(text, gicon) {
    St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, text);
    Main.osdWindowManager.show(-1, gicon, `Copiado: ${text}`);
}

const PeerItem = GObject.registerClass(
class PeerItem extends PopupMenu.PopupBaseMenuItem {
    _init(peer, gicon) {
        super._init();
        this._ip = ipv4(peer);

        const dot = new St.Label({
            text: peer.Online ? '●' : '○',
            style: peer.Online ? 'color: #33d17a;' : 'opacity: 0.5;',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this.add_child(dot);

        const name = new St.Label({
            text: shortName(peer) + (peer.ExitNode ? '  (exit node)' : ''),
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        if (!peer.Online)
            name.style = 'opacity: 0.6;';
        this.add_child(name);
        this.label_actor = name;

        this.add_child(new St.Label({
            text: this._ip,
            style: 'opacity: 0.6; font-feature-settings: "tnum";',
            y_align: Clutter.ActorAlign.CENTER,
        }));

        this.connect('activate', () => copyToClipboard(this._ip, gicon));
    }
});

const TailscaleToggle = GObject.registerClass(
class TailscaleToggle extends QuickMenuToggle {
    _init(ext) {
        this._ext = ext;
        this._gicon = Gio.icon_new_for_string(`${ext.path}/icons/tailscale-symbolic.svg`);
        super._init({
            title: 'Tailscale',
            subtitle: 'Carregando…',
            gicon: this._gicon,
            toggleMode: false,
        });
        this.menu.setHeader(this._gicon, 'Tailscale', '');

        this._selfSection = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(this._selfSection);

        this._peersMenu = new PopupMenu.PopupSubMenuMenuItem('Máquinas', false);
        this.menu.addMenuItem(this._peersMenu);

        this._exitMenu = new PopupMenu.PopupSubMenuMenuItem('Exit node', false);
        this.menu.addMenuItem(this._exitMenu);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._routesSwitch = new PopupMenu.PopupSwitchMenuItem('Aceitar rotas', false);
        this._routesSwitch.connect('toggled', (_i, state) =>
            this._ext.runAction(ts => ts.setAcceptRoutes(state)));
        this.menu.addMenuItem(this._routesSwitch);

        this._dnsSwitch = new PopupMenu.PopupSwitchMenuItem('Usar DNS do Tailscale', false);
        this._dnsSwitch.connect('toggled', (_i, state) =>
            this._ext.runAction(ts => ts.setAcceptDns(state)));
        this.menu.addMenuItem(this._dnsSwitch);

        this._shieldsSwitch = new PopupMenu.PopupSwitchMenuItem('Bloquear conexões de entrada', false);
        this._shieldsSwitch.connect('toggled', (_i, state) =>
            this._ext.runAction(ts => ts.setShieldsUp(state)));
        this.menu.addMenuItem(this._shieldsSwitch);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this.menu.addAction('Console de administração', () => {
            Gio.AppInfo.launch_default_for_uri(ADMIN_URL, null);
            Main.panel.closeQuickSettings();
        });
        this.menu.addAction('Configurações', () => {
            this._ext.openPreferences();
            Main.panel.closeQuickSettings();
        });

        this.connect('clicked', () => this._ext.toggleConnection());
        this.menu.connect('open-state-changed', (_m, open) => {
            if (open)
                this._ext.refresh();
        });

        this._lastKey = null;
    }

    setBusy(text) {
        this.subtitle = text;
    }

    setError(text) {
        this.checked = false;
        this.subtitle = text;
        this.menu.setHeader(this._gicon, 'Tailscale', text);
        this._lastKey = null;
        for (const item of [this._peersMenu, this._exitMenu, this._routesSwitch,
            this._dnsSwitch, this._shieldsSwitch])
            item.visible = false;
        this._selfSection.removeAll();
    }

    update(status, prefs, showOffline) {
        const state = status.BackendState;
        const running = state === 'Running';
        const peers = Object.values(status.Peer ?? {});
        const self = status.Self ?? {};
        const tailnet = status.CurrentTailnet?.Name ?? '';
        const exitPeer = peers.find(p => p.ExitNode);

        this.checked = running;
        if (running)
            this.subtitle = exitPeer ? `via ${shortName(exitPeer)}` : ipv4(self);
        else if (state === 'NeedsLogin')
            this.subtitle = 'Login necessário';
        else
            this.subtitle = 'Desconectado';
        this.menu.setHeader(this._gicon, 'Tailscale', running ? tailnet : this.subtitle);

        for (const item of [this._peersMenu, this._exitMenu, this._routesSwitch,
            this._dnsSwitch, this._shieldsSwitch])
            item.visible = running;

        // Evita reconstruir o menu (e piscar) se nada mudou.
        const key = JSON.stringify([state, showOffline, ipv4(self), self.HostName,
            peers.map(p => [p.ID, p.Online, p.ExitNode, p.ExitNodeOption, p.DNSName]),
            prefs?.RouteAll, prefs?.CorpDNS, prefs?.ShieldsUp]);
        if (key === this._lastKey)
            return;
        this._lastKey = key;

        // Esta máquina / login
        this._selfSection.removeAll();
        if (state === 'NeedsLogin') {
            this._selfSection.addAction('Entrar na conta Tailscale…', () => this._ext.login());
        } else if (self.TailscaleIPs) {
            const item = new PopupMenu.PopupMenuItem(`Esta máquina: ${shortName(self)}  —  ${ipv4(self)}`);
            item.connect('activate', () => copyToClipboard(ipv4(self), this._gicon));
            this._selfSection.addMenuItem(item);
        }

        // Máquinas
        const sorted = peers
            .filter(p => showOffline || p.Online)
            .sort((a, b) => (b.Online - a.Online) || shortName(a).localeCompare(shortName(b)));
        const online = peers.filter(p => p.Online).length;
        this._peersMenu.label.text = `Máquinas (${online}/${peers.length} online)`;
        this._peersMenu.menu.removeAll();
        for (const p of sorted)
            this._peersMenu.menu.addMenuItem(new PeerItem(p, this._gicon));
        if (sorted.length === 0)
            this._peersMenu.menu.addMenuItem(new PopupMenu.PopupMenuItem('Nenhuma máquina', {reactive: false}));

        // Exit node
        this._exitMenu.label.text = `Exit node: ${exitPeer ? shortName(exitPeer) : 'nenhum'}`;
        this._exitMenu.menu.removeAll();
        const none = new PopupMenu.PopupMenuItem('Nenhum');
        none.setOrnament(exitPeer ? PopupMenu.Ornament.NONE : PopupMenu.Ornament.CHECK);
        none.connect('activate', () => this._ext.runAction(ts => ts.setExitNode('')));
        this._exitMenu.menu.addMenuItem(none);
        const exitNodes = peers.filter(p => p.ExitNodeOption)
            .sort((a, b) => shortName(a).localeCompare(shortName(b)));
        for (const p of exitNodes) {
            const item = new PopupMenu.PopupMenuItem(shortName(p) + (p.Online ? '' : '  (offline)'));
            item.setOrnament(p.ExitNode ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            item.connect('activate', () => this._ext.runAction(ts => ts.setExitNode(ipv4(p))));
            this._exitMenu.menu.addMenuItem(item);
        }

        // Switches (sem disparar 'toggled')
        if (prefs) {
            this._routesSwitch.setToggleState(!!prefs.RouteAll);
            this._dnsSwitch.setToggleState(!!prefs.CorpDNS);
            this._shieldsSwitch.setToggleState(!!prefs.ShieldsUp);
        }
        for (const s of [this._routesSwitch, this._dnsSwitch, this._shieldsSwitch])
            s.reactive = !!prefs;
    }
});

const TailscaleIndicator = GObject.registerClass(
class TailscaleIndicator extends SystemIndicator {
    _init(ext) {
        super._init();
        this._indicator = this._addIndicator();
        this._indicator.gicon = Gio.icon_new_for_string(`${ext.path}/icons/tailscale-symbolic.svg`);
        this._indicator.visible = false;

        this.toggle = new TailscaleToggle(ext);
        this.quickSettingsItems.push(this.toggle);
    }

    setConnected(connected, showIcon) {
        this._indicator.visible = connected && showIcon;
    }

    destroy() {
        this.quickSettingsItems.forEach(item => item.destroy());
        super.destroy();
    }
});

export default class TailscaleQuickExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._ts = new Tailscale();
        this._busy = false;
        this._refreshing = false;
        this._openAuthUrl = false;
        this._timeouts = new Set();

        this._indicator = new TailscaleIndicator(this);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);

        this._settingsIds = [
            this._settings.connect('changed::refresh-interval', () => this._startPolling()),
            this._settings.connect('changed::show-offline', () => this.refresh()),
            this._settings.connect('changed::show-panel-icon', () => this.refresh()),
        ];

        this._startPolling();
        this.refresh();
    }

    disable() {
        this._stopPolling();
        for (const id of this._timeouts)
            GLib.source_remove(id);
        this._timeouts = null;
        this._settingsIds.forEach(id => this._settings.disconnect(id));
        this._settingsIds = null;
        this._ts.destroy();
        this._ts = null;
        this._indicator.destroy();
        this._indicator = null;
        this._settings = null;
    }

    _startPolling() {
        this._stopPolling();
        const secs = Math.max(3, this._settings.get_int('refresh-interval'));
        this._pollId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, secs, () => {
            this.refresh();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stopPolling() {
        if (this._pollId) {
            GLib.source_remove(this._pollId);
            this._pollId = 0;
        }
    }

    _later(secs, fn) {
        const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, secs * 1000, () => {
            this._timeouts?.delete(id);
            fn();
            return GLib.SOURCE_REMOVE;
        });
        this._timeouts.add(id);
    }

    async refresh() {
        if (!this._ts || this._refreshing || this._busy)
            return;
        this._refreshing = true;
        const ts = this._ts;
        try {
            const [status, prefs] = await Promise.all([ts.status(), ts.prefs()]);
            if (this._ts !== ts)
                return; // desabilitada durante a chamada
            const toggle = this._indicator.toggle;
            toggle.update(status, prefs, this._settings.get_boolean('show-offline'));
            this._indicator.setConnected(status.BackendState === 'Running',
                this._settings.get_boolean('show-panel-icon'));

            if (this._openAuthUrl && status.AuthURL) {
                this._openAuthUrl = false;
                Gio.AppInfo.launch_default_for_uri(status.AuthURL, null);
            }
        } catch (e) {
            if (this._ts !== ts || e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                return;
            this._indicator.setConnected(false, false);
            this._indicator.toggle.setError(e instanceof TailscaleError && e.notInstalled
                ? 'tailscale não instalado' : 'tailscaled indisponível');
            console.debug(`[tailscale-quick] ${e.message}`);
        } finally {
            this._refreshing = false;
        }
    }

    async runAction(fn, busyText = null) {
        if (!this._ts || this._busy)
            return;
        const ts = this._ts;
        this._busy = true;
        if (busyText)
            this._indicator.toggle.setBusy(busyText);
        try {
            await fn(ts);
        } catch (e) {
            if (this._ts !== ts || e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                return;
            if (e instanceof TailscaleError && e.accessDenied)
                Main.notify('Tailscale: permissão negada', OPERATOR_HINT);
            else
                Main.notify('Tailscale', e.message);
        } finally {
            this._busy = false;
        }
        if (this._ts === ts)
            this.refresh();
    }

    toggleConnection() {
        const toggle = this._indicator.toggle;
        if (toggle.subtitle === 'Login necessário') {
            this.login();
            return;
        }
        if (toggle.checked)
            this.runAction(ts => ts.down(), 'Desconectando…');
        else
            this.runAction(ts => ts.up(), 'Conectando…');
    }

    login() {
        Main.panel.closeQuickSettings();
        this._openAuthUrl = true;
        // `tailscale login` só retorna depois que o login termina; não esperamos.
        this._ts.login().catch(e => {
            if (e instanceof TailscaleError && e.accessDenied)
                Main.notify('Tailscale: permissão negada', OPERATOR_HINT);
        }).finally(() => this._ts && this.refresh());
        for (const s of [1, 2, 4, 8])
            this._later(s, () => this.refresh());
    }
}
