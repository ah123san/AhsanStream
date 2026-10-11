import type { Connection } from './api';

export type AppReturn = { platform: 'mobile' | 'desktop'; state: string };
export type PendingConnection = AppReturn & {
    schemaVersion: 1;
    verifier: string;
    createdAt: number;
    expiresAt: number;
};
const lifetime = 10 * 60 * 1000;
const codePattern = /^ac1\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[0-9a-f]{64}$/;
const schemes = { mobile: 'ahsanstream', desktop: 'ahsan' } as const;

/** Only two fixed app destinations are accepted; callers cannot supply a redirect URL. */
export function appReturn(platform: unknown, state: unknown): AppReturn | null {
    if ((platform === undefined || platform === null || platform === '') && (state === undefined || state === null || state === '')) return null;
    if ((platform !== 'mobile' && platform !== 'desktop') || typeof state !== 'string' || !/^[0-9a-f]{32}$/.test(state))
        throw new Error('Start a new connection from your app.');
    return { platform, state };
}
export function connectionPagePath(challenge: string, destination?: AppReturn | null) {
    if (!/^[0-9a-f]{64}$/.test(challenge)) throw new Error('Invalid connection challenge.');
    const query = new URLSearchParams({ challenge });
    if (destination) {
        const safe = appReturn(destination.platform, destination.state)!;
        query.set('platform', safe.platform); query.set('state', safe.state);
    }
    return '/profile/devices?' + query;
}
export function callbackUrl(code: string, destination: AppReturn) {
    const safe = appReturn(destination.platform, destination.state)!;
    if (!codePattern.test(code)) throw new Error('Invalid connection code.');
    return `${schemes[safe.platform]}://connect?${new URLSearchParams({ code, state: safe.state })}`;
}
export function isAppCallback(value: unknown, platform: AppReturn['platform']): value is string {
    return typeof value === 'string' && value.startsWith(schemes[platform] + '://connect?');
}
export function parsePending(value: string | null, platform: AppReturn['platform'], now: number): PendingConnection | null {
    if (!value || value.length > 1024) return null;
    try {
        const p = JSON.parse(value) as PendingConnection;
        if (!p || p.schemaVersion !== 1 || p.platform !== platform || !appReturn(p.platform, p.state) ||
            typeof p.verifier !== 'string' || !/^[0-9a-f]{64}$/.test(p.verifier) ||
            !Number.isSafeInteger(p.createdAt) || !Number.isSafeInteger(p.expiresAt) ||
            p.createdAt < 0 || p.createdAt > now || p.expiresAt !== p.createdAt + lifetime || p.expiresAt <= now) return null;
        return { schemaVersion: 1, platform, state: p.state, verifier: p.verifier, createdAt: p.createdAt, expiresAt: p.expiresAt };
    } catch { return null; }
}
export function parseCallback(value: string, pending: PendingConnection, now: number): string {
    if (!parsePending(JSON.stringify(pending), pending.platform, now) || value.length > 512 || !isAppCallback(value, pending.platform))
        throw new Error('This app connection has expired or is invalid. Start again.');
    const url = new URL(value), entries = [...url.searchParams.entries()];
    if (url.protocol !== schemes[pending.platform] + ':' || url.hostname !== 'connect' || url.username || url.password || url.port || url.pathname || url.hash ||
        entries.length !== 2 || url.searchParams.getAll('code').length !== 1 || url.searchParams.getAll('state').length !== 1 ||
        url.searchParams.get('state') !== pending.state || !codePattern.test(url.searchParams.get('code') || ''))
        throw new Error('This return link does not match your app connection. Start again.');
    return url.searchParams.get('code')!;
}

export type ConnectionFlowDependencies = {
    platform: AppReturn['platform'];
    store: {
        readPending(): Promise<string | null>;
        writePending(value: string | null): Promise<void>;
        writeConnection(value: Connection | null): Promise<void>;
    };
    randomHex(bytes: number): string | Promise<string>;
    challenge(verifier: string): Promise<string>;
    connectionUrl(challenge: string, destination: AppReturn): string;
    openBrowser(url: string): Promise<void>;
    redeem(code: string, verifier: string): Promise<Connection>;
    revoke(connection: Connection): Promise<void>;
    install(connection: Connection): void;
    now?(): number;
};

/** Both native clients use this queue. Secure-store writes and code redemption are never raced. */
export class ConnectionFlow {
    private pending: PendingConnection | null = null;
    private loaded = false;
    private epoch = 0;
    private tasks = Promise.resolve();
    constructor(private dependencies: ConnectionFlowDependencies) {}
    private now() { return (this.dependencies.now || Date.now)(); }
    private run<T>(action: () => Promise<T>): Promise<T> {
        const task = this.tasks.then(action, action);
        this.tasks = task.then(() => {}, () => {});
        return task;
    }
    private async load() {
        if (this.loaded) return;
        const raw = await this.dependencies.store.readPending();
        this.pending = parsePending(raw, this.dependencies.platform, this.now()); this.loaded = true;
        if (raw && !this.pending) await this.dependencies.store.writePending(null);
    }
    restorePending() { return this.run(() => this.load()); }
    /** Invalidate in-flight work immediately; retained pending data may survive an OS restart. */
    invalidate() { this.epoch++; }
    begin() {
        const epoch = ++this.epoch;
        return this.run(async () => {
            await this.load();
            const verifier = await this.dependencies.randomHex(32), state = await this.dependencies.randomHex(16);
            const createdAt = this.now(), pending: PendingConnection = { schemaVersion: 1, platform: this.dependencies.platform, verifier, state, createdAt, expiresAt: createdAt + lifetime };
            if (!parsePending(JSON.stringify(pending), pending.platform, createdAt)) throw new Error('Secure app connection is unavailable. Use the website.');
            const challenge = await this.dependencies.challenge(verifier);
            const url = this.dependencies.connectionUrl(challenge, pending);
            if (epoch !== this.epoch) return;
            await this.dependencies.store.writePending(JSON.stringify(pending)); this.pending = pending;
            if (epoch !== this.epoch) { await this.dependencies.store.writePending(null); this.pending = null; return; }
            try { await this.dependencies.openBrowser(url); }
            catch { await this.dependencies.store.writePending(null); this.pending = null; throw new Error('Could not open your browser. Try again or use the website.'); }
        });
    }
    acceptCode(code: string) { return this.accept(code, false); }
    acceptCallback(url: string) { return this.accept(url, true); }
    private accept(value: string, callback: boolean) {
        const submittedEpoch = this.epoch;
        return this.run(async () => {
            if (submittedEpoch !== this.epoch) return false;
            await this.load();
            if (submittedEpoch !== this.epoch) return false;
            const pending = this.pending && parsePending(JSON.stringify(this.pending), this.dependencies.platform, this.now());
            if (!pending) {
                if (this.pending) { this.pending = null; await this.dependencies.store.writePending(null); throw new Error('This app connection has expired. Start again.'); }
                if (callback) return false; // Ignore a duplicate OS delivery after the code was consumed.
                throw new Error('Open a new account connection from this app first.');
            }
            const code = callback ? parseCallback(value, pending, this.now()) : value.trim();
            if (!codePattern.test(code)) throw new Error('Paste the complete connection code from the website.');
            const epoch = ++this.epoch;
            this.pending = null;
            await this.dependencies.store.writePending(null); // Consume locally before any network mutation.
            if (epoch !== this.epoch) return false;
            const connection = await this.dependencies.redeem(code, pending.verifier);
            let persisted = false, installed = false;
            try {
                if (epoch !== this.epoch) return false;
                await this.dependencies.store.writeConnection(connection); persisted = true;
                if (epoch !== this.epoch) return false;
                this.dependencies.install(connection);
                installed = true;
                return true;
            } finally {
                if (!installed) {
                    try { if (persisted) await this.dependencies.store.writeConnection(null); }
                    finally { await this.dependencies.revoke(connection).catch(() => {}); }
                }
            }
        });
    }
    clear() {
        this.epoch++;
        return this.run(async () => {
            this.pending = null; this.loaded = true;
            await this.dependencies.store.writePending(null);
            await this.dependencies.store.writeConnection(null);
        });
    }
}
