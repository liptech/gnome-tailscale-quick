// SPDX-License-Identifier: GPL-2.0-or-later
// Tailscale Quick Settings (Unofficial) — by Liptech. Not affiliated with Tailscale Inc.
// Async wrapper around the `tailscale` CLI.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

Gio._promisify(Gio.Subprocess.prototype, 'communicate_utf8_async');

export class TailscaleError extends Error {
    constructor(message, {stderr = '', notInstalled = false} = {}) {
        super(message);
        this.name = 'TailscaleError';
        this.stderr = stderr;
        this.notInstalled = notInstalled;
        this.accessDenied = /access denied|--operator|permission denied/i.test(stderr);
    }
}

export class Tailscale {
    constructor(binary = 'tailscale') {
        this._binary = binary;
        this._cancellable = new Gio.Cancellable();
    }

    destroy() {
        this._cancellable.cancel();
    }

    // timeoutSecs: kill the process if tailscaled hangs (0 = no limit, e.g. `login`).
    async _run(args, timeoutSecs = 15) {
        let proc;
        try {
            proc = Gio.Subprocess.new(
                [this._binary, ...args],
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
        } catch (e) {
            throw new TailscaleError(_('Could not run %s: %s').format(this._binary, e.message),
                {notInstalled: true});
        }

        let timedOut = false;
        const timeoutId = timeoutSecs > 0
            ? GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, timeoutSecs, () => {
                timedOut = true;
                proc.force_exit();
                return GLib.SOURCE_REMOVE;
            })
            : 0;
        let stdout, stderr;
        try {
            [stdout, stderr] = await proc.communicate_utf8_async(null, this._cancellable);
        } finally {
            if (timeoutId && !timedOut)
                GLib.source_remove(timeoutId);
        }
        if (timedOut)
            throw new TailscaleError(_('tailscale %s timed out').format(args[0]));
        if (!proc.get_successful()) {
            const msg = (stderr || stdout || '').trim() || _('tailscale %s failed').format(args[0]);
            throw new TailscaleError(msg, {stderr: stderr ?? ''});
        }
        return stdout ?? '';
    }

    async status() {
        return JSON.parse(await this._run(['status', '--json']));
    }

    async prefs() {
        try {
            return JSON.parse(await this._run(['debug', 'prefs']));
        } catch (e) {
            if (e instanceof TailscaleError && e.notInstalled)
                throw e;
            return null; // optional
        }
    }

    // No flags: the CLI only sets WantRunning and keeps the current preferences.
    up() {
        return this._run(['up']);
    }

    down() {
        return this._run(['down']);
    }

    login() {
        return this._run(['login'], 0);
    }

    setExitNode(ip) {
        return this._run(['set', `--exit-node=${ip ?? ''}`]);
    }

    setExitNodeAllowLan(enabled) {
        return this._run(['set', `--exit-node-allow-lan-access=${enabled}`]);
    }

    setAcceptRoutes(enabled) {
        return this._run(['set', `--accept-routes=${enabled}`]);
    }

    setAcceptDns(enabled) {
        return this._run(['set', `--accept-dns=${enabled}`]);
    }

    setShieldsUp(enabled) {
        return this._run(['set', `--shields-up=${enabled}`]);
    }
}
