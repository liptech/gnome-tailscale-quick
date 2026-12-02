// SPDX-License-Identifier: GPL-2.0-or-later
// Tailscale Quick Settings (não oficial) — Liptech. Sem afiliação com a Tailscale Inc.
// Wrapper assíncrono em volta do CLI `tailscale`.
import Gio from 'gi://Gio';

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

    async _run(args) {
        let proc;
        try {
            proc = Gio.Subprocess.new(
                [this._binary, ...args],
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
        } catch (e) {
            throw new TailscaleError(`Não foi possível executar ${this._binary}: ${e.message}`,
                {notInstalled: true});
        }

        const [stdout, stderr] = await proc.communicate_utf8_async(null, this._cancellable);
        if (!proc.get_successful()) {
            const msg = (stderr || stdout || '').trim() || `tailscale ${args[0]} falhou`;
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
            return null; // não essencial
        }
    }

    // Sem flags: o CLI só liga WantRunning e preserva as preferências atuais.
    up() {
        return this._run(['up']);
    }

    down() {
        return this._run(['down']);
    }

    login() {
        return this._run(['login']);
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
