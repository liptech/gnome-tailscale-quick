// SPDX-License-Identifier: GPL-2.0-or-later
// Tailscale Quick Settings (Unofficial) — by Liptech. Not affiliated with Tailscale Inc.
import GObject from 'gi://GObject';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

import {Tailscale, TailscaleError} from './tailscale.js';

const ADMIN_URL = 'https://login.tailscale.com/admin/machines';
const OPERATOR_CMD = 'sudo tailscale set --operator=$USER';

function shortName(peer) {
    // DNSName = "host.tailnet.ts.net." -> "host"
    const dns = (peer.DNSName ?? '').split('.')[0];
    return dns || peer.HostName || '?';
}

function ipv4(peer) {
    return (peer.TailscaleIPs ?? []).find(ip => !ip.includes(':')) ??
        (peer.TailscaleIPs ?? [])[0] ?? '';
}

// Clipboard: only written when the user clicks an IP address (declared in metadata).
function copyToClipboard(text, gicon) {
    St.Clipboard.get_default().set_text(St.ClipboardType.CLIPBOARD, text);
    Main.osdWindowManager.show(-1, gicon, _('Copied: %s').format(text));
}

function notifyError(e) {
    if (e instanceof TailscaleError && e.accessDenied) {
        Main.notify(_('Tailscale: permission denied'),
            _('Run once in a terminal:\n%s').format(OPERATOR_CMD));
    } else {
        Main.notify('Tailscale', e.message);
    }
}

const PeerItem = GObject.registerClass(
class PeerItem extends PopupMenu.PopupBaseMenuItem {
    _init(peer, gicon) {
        super._init();
        const ip = ipv4(peer);

        this.add_child(new St.Label({
            text: peer.Online ? '●' : '○',
            style: peer.Online ? 'color: #33d17a;' : 'opacity: 0.5;',
            y_align: Clutter.ActorAlign.CENTER,
        }));

        const name = new St.Label({
            text: shortName(peer) + (peer.ExitNode ? `  (${_('exit node')})` : ''),
            x_expand: true,
            y_align: Clutter.ActorAlign.CENTER,
        });
        if (!peer.Online)
            name.style = 'opacity: 0.6;';
        this.add_child(name);
        this.label_actor = name;

        this.add_child(new St.Label({
            text: ip,
            style: 'opacity: 0.6; font-feature-settings: "tnum";',
            y_align: Clutter.ActorAlign.CENTER,
        }));

        this.connect('activate', () => copyToClipboard(ip, gicon));
    }
});

const TailscaleToggle = GObject.registerClass(
class TailscaleToggle extends QuickMenuToggle {
    _init(ext) {
        this._ext = ext;
        this._gicon = Gio.icon_new_for_string(`${ext.path}/icons/tailscale-symbolic.svg`);
        super._init({
            title: 'Tailscale',
            subtitle: _('Loading…'),
            gicon: this._gicon,
            toggleMode: false,
        });
        this.menu.setHeader(this._gicon, 'Tailscale', '');
        this.needsLogin = false;
        this._lastKey = null;

        this._selfSection = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(this._selfSection);

        this._peersMenu = new PopupMenu.PopupSubMenuMenuItem(_('Machines'), false);
        this.menu.addMenuItem(this._peersMenu);

        this._exitMenu = new PopupMenu.PopupSubMenuMenuItem(_('Exit node'), false);
        this.menu.addMenuItem(this._exitMenu);

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._routesSwitch = this._addSwitch(_('Accept routes'), (ts, s) => ts.setAcceptRoutes(s));
        this._dnsSwitch = this._addSwitch(_('Use Tailscale DNS'), (ts, s) => ts.setAcceptDns(s));
        this._shieldsSwitch = this._addSwitch(_('Block incoming connections'), (ts, s) => ts.setShieldsUp(s));

        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this.menu.addAction(_('Admin console'), () => {
            Gio.AppInfo.launch_default_for_uri(ADMIN_URL, null);
            Main.panel.closeQuickSettings();
        });
        this.menu.addAction(_('Settings'), () => {
            this._ext.openPreferences();
            Main.panel.closeQuickSettings();
        });

        this._clickedId = this.connect('clicked', () => this._ext.toggleConnection());
        this._openStateId = this.menu.connect('open-state-changed', (_m, open) => {
            if (open)
                this._ext.refresh();
        });
    }

    _addSwitch(label, action) {
        const item = new PopupMenu.PopupSwitchMenuItem(label, false);
        item.connect('toggled', (_i, state) => this._ext.runAction(ts => action(ts, state)));
        this.menu.addMenuItem(item);
        return item;
    }

    get _optionalItems() {
        return [this._peersMenu, this._exitMenu, this._routesSwitch,
            this._dnsSwitch, this._shieldsSwitch];
    }

    // Forces the next update() to re-apply switch/menu state (reverts optimistic UI).
    invalidate() {
        this._lastKey = null;
    }

    setBusy(text) {
        this.subtitle = text;
    }

    setError(text) {
        this.checked = false;
        this.needsLogin = false;
        this.subtitle = text;
        this.menu.setHeader(this._gicon, 'Tailscale', text);
        this._lastKey = null;
        this._optionalItems.forEach(item => (item.visible = false));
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
        this.needsLogin = state === 'NeedsLogin';
        if (running)
            this.subtitle = exitPeer ? _('via %s').format(shortName(exitPeer)) : ipv4(self);
        else if (this.needsLogin)
            this.subtitle = _('Login required');
        else if (state === 'NeedsMachineAuth')
            this.subtitle = _('Awaiting approval');
        else
            this.subtitle = _('Disconnected');
        this.menu.setHeader(this._gicon, 'Tailscale', running ? tailnet : this.subtitle);

        this._optionalItems.forEach(item => (item.visible = running));

        // Avoid rebuilding (and flickering) the menu when nothing changed.
        const key = JSON.stringify([state, showOffline, ipv4(self), self.HostName,
            peers.map(p => [p.ID, p.Online, p.ExitNode, p.ExitNodeOption, p.DNSName]),
            prefs?.RouteAll, prefs?.CorpDNS, prefs?.ShieldsUp]);
        if (key === this._lastKey)
            return;
        this._lastKey = key;

        // This machine / login
        this._selfSection.removeAll();
        if (this.needsLogin) {
            this._selfSection.addAction(_('Log in to Tailscale…'), () => this._ext.login());
        } else if (self.TailscaleIPs) {
            const item = new PopupMenu.PopupMenuItem(
                _('This machine: %s — %s').format(shortName(self), ipv4(self)));
            item.connect('activate', () => copyToClipboard(ipv4(self), this._gicon));
            this._selfSection.addMenuItem(item);
        }

        // Machines
        const sorted = peers
            .filter(p => showOffline || p.Online)
            .sort((a, b) => (b.Online - a.Online) || shortName(a).localeCompare(shortName(b)));
        const online = peers.filter(p => p.Online).length;
        this._peersMenu.label.text = _('Machines (%d/%d online)').format(online, peers.length);
        this._peersMenu.menu.removeAll();
        for (const p of sorted)
            this._peersMenu.menu.addMenuItem(new PeerItem(p, this._gicon));
        if (sorted.length === 0) {
            this._peersMenu.menu.addMenuItem(
                new PopupMenu.PopupMenuItem(_('No machines'), {reactive: false}));
        }

        // Exit node
        this._exitMenu.label.text = _('Exit node: %s').format(exitPeer ? shortName(exitPeer) : _('none'));
        this._exitMenu.menu.removeAll();
        const none = new PopupMenu.PopupMenuItem(_('None'));
        none.setOrnament(exitPeer ? PopupMenu.Ornament.NONE : PopupMenu.Ornament.CHECK);
        none.connect('activate', () => this._ext.runAction(ts => ts.setExitNode('')));
        this._exitMenu.menu.addMenuItem(none);
        const exitNodes = peers.filter(p => p.ExitNodeOption)
            .sort((a, b) => shortName(a).localeCompare(shortName(b)));
        for (const p of exitNodes) {
            const item = new PopupMenu.PopupMenuItem(
                shortName(p) + (p.Online ? '' : `  (${_('offline')})`));
            item.setOrnament(p.ExitNode ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NONE);
            item.connect('activate', () => this._ext.runAction(ts => ts.setExitNode(ipv4(p))));
            this._exitMenu.menu.addMenuItem(item);
        }

        // Switches (setToggleState does not emit 'toggled')
        if (prefs) {
            this._routesSwitch.setToggleState(!!prefs.RouteAll);
            this._dnsSwitch.setToggleState(!!prefs.CorpDNS);
            this._shieldsSwitch.setToggleState(!!prefs.ShieldsUp);
        }
        for (const s of [this._routesSwitch, this._dnsSwitch, this._shieldsSwitch])
            s.reactive = !!prefs;
    }

    destroy() {
        this.menu.disconnect(this._openStateId);
        this.disconnect(this._clickedId);
        this._peersMenu.destroy();
        this._exitMenu.destroy();
        this._routesSwitch.destroy();
        this._dnsSwitch.destroy();
        this._shieldsSwitch.destroy();
        this._selfSection.destroy();
        this._peersMenu = null;
        this._exitMenu = null;
        this._routesSwitch = null;
        this._dnsSwitch = null;
        this._shieldsSwitch = null;
        this._selfSection = null;
        this._ext = null;
        super.destroy();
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
        this.toggle = null;
        this._indicator = null;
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
                return; // disabled while waiting
            this._indicator.toggle.update(status, prefs, this._settings.get_boolean('show-offline'));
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
                ? _('tailscale not installed') : _('tailscaled unavailable'));
            console.debug(`[tailscale-quick] ${e.message}`);
        } finally {
            this._refreshing = false;
        }
    }

    async runAction(fn, busyText = null) {
        if (!this._ts)
            return;
        if (this._busy) {
            // Ignored: put the UI (e.g. a switch already flipped) back in sync afterwards.
            this._indicator.toggle.invalidate();
            return;
        }
        const ts = this._ts;
        this._busy = true;
        if (busyText)
            this._indicator.toggle.setBusy(busyText);
        try {
            await fn(ts);
        } catch (e) {
            if (this._ts !== ts || e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                return;
            notifyError(e);
            this._indicator.toggle.invalidate();
        } finally {
            this._busy = false;
        }
        if (this._ts === ts)
            this.refresh();
    }

    toggleConnection() {
        const toggle = this._indicator.toggle;
        if (toggle.needsLogin)
            this.login();
        else if (toggle.checked)
            this.runAction(ts => ts.down(), _('Disconnecting…'));
        else
            this.runAction(ts => ts.up(), _('Connecting…'));
    }

    login() {
        Main.panel.closeQuickSettings();
        this._openAuthUrl = true;
        // `tailscale login` only returns after login completes; don't wait for it.
        this._ts.login().catch(e => {
            if (e instanceof TailscaleError && e.accessDenied)
                notifyError(e);
        }).finally(() => this._ts && this.refresh());
        for (const s of [1, 2, 4, 8])
            this._later(s, () => this.refresh());
    }
}
