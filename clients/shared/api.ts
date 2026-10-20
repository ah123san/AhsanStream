/** Viewer SDK. Device adapters own secure storage and PKCE randomness. */
import { connectionPagePath, type AppReturn } from './connect';
import { legacyViewerApiBase, viewerApiBase, viewerApiHeader, parseViewerContract, validateViewerReply, ViewerProtocolError } from './protocol';
export type Connection = {
    token: string;
    expiresAt: number;
    scope: 'viewer';
};
export class ClientError extends Error {
    constructor(message: string, public status = 0) { super(message); }
}
export class StreamClient {
    readonly origin: string;
    private connection: Connection | null = null;
    private epoch = 0;
    private active = new Set<AbortController>();
    private selectedApi: 'v1'|'legacy'|null = null;
    private negotiation: Promise<'v1'|'legacy'>|null = null;
    get connectionEpoch() { return this.epoch; }
    constructor(origin: string, private transport: typeof fetch = fetch, private api: 'auto'|'v1'|'legacy' = 'auto') {
        const url = new URL(origin);
        if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
            throw new Error('Use the configured HTTPS website origin.');
        this.origin = url.origin;
    }
    setConnection(value: Connection | null) { if (value && (!/^as1\.[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(value.token) || value.scope !== 'viewer' || !Number.isSafeInteger(value.expiresAt)))
        throw new Error('Invalid viewer connection.');
        if (value !== this.connection) { this.epoch++; for (const request of this.active) request.abort(); this.active.clear(); }
        this.connection = value; }
    private async chooseApi(): Promise<'v1'|'legacy'> {
        if (this.api !== 'auto') return this.api;
        if (this.selectedApi) return this.selectedApi;
        if (!this.negotiation) this.negotiation = (async () => {
            try {
                const contract = parseViewerContract(await this.request('contract', { anonymous: true, baseOverride: 'v1' }));
                if (!contract.nativeEnabled) throw new ClientError('App connections are not enabled yet. Use the website.', 503);
                return 'v1' as const;
            } catch (error) {
                if (error instanceof ClientError && [404,405].includes(error.status)) return 'legacy' as const;
                throw error;
            }
        })();
        try { this.selectedApi = await this.negotiation; return this.selectedApi; }
        finally { this.negotiation = null; }
    }
    connectionUrl(challenge: string, destination?: AppReturn | null) { return this.origin + connectionPagePath(challenge, destination); }
    async activate(code: string, verifier: string) { return this.request<Connection>('activate', { method: 'POST', json: { code, verifier }, anonymous: true }); }
    async get<T>(path: string) { return this.request<T>(path); }
    async form<T>(path: string, values: Record<string, string | string[]>) { const body = new URLSearchParams(); for (const [key, value] of Object.entries(values))
        for (const entry of Array.isArray(value) ? value : [value])
            body.append(key, entry); return this.request<T>(path, { method: 'POST', body, contentType: 'application/x-www-form-urlencoded' }); }
    async progress(value: {
        titleId: string;
        episodeId: string;
        position: number;
        duration: number;
    }) { return this.request('progress', { method: 'POST', json: value }); }
    async disconnect() {
        // Adapters clear local state immediately; remote revocation retains its own key.
        const revocation = new StreamClient(this.origin, this.transport, this.selectedApi || this.api);
        revocation.setConnection(this.connection);
        return revocation.request('logout', { method: 'POST', json: {} });
    }
    progressSink() {
        const connection = this.connection;
        return (value: { titleId: string; episodeId: string; position: number; duration: number }) => {
            if (!connection || this.connection !== connection) return Promise.resolve();
            return this.progress(value).then(() => {});
        };
    }
    mediaUrl(value: string) { const url = new URL(value, this.origin); if (url.protocol !== 'https:' || url.username || url.password)
        throw new Error('Invalid media URL.'); return url.href; }
    mediaHeaders(value: string): Record<string,string> { const url = new URL(this.mediaUrl(value)); return url.origin === this.origin && /^\/assets\/[a-zA-Z0-9_.-]+$/.test(url.pathname) && this.connection ? { Authorization: `Bearer ${this.connection.token}` } : {}; }
    async captions(value: string, signal?: AbortSignal): Promise<string> {
        const epoch = this.epoch;
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
        this.active.add(controller);
        const abort = () => controller.abort();
        signal?.addEventListener('abort', abort, { once: true });
        if (signal?.aborted) controller.abort();
        try {
            const response = await this.transport(this.mediaUrl(value), { headers: this.mediaHeaders(value), credentials: 'omit', redirect: 'error', signal: controller.signal });
            if (!response.ok) throw new ClientError('Captions could not load.', response.status);
            if (Number(response.headers.get('content-length')) > 1024*1024) throw new ClientError('Caption file is too large.');
            let text = '';
            if (response.body?.getReader) {
                const reader = response.body.getReader(), decoder = new TextDecoder(); let size = 0;
                try { for (;;) { const part = await reader.read(); if (part.done) break;
                    size += part.value.byteLength; if (size > 1024*1024) { await reader.cancel(); throw new ClientError('Caption file is too large.'); }
                    text += decoder.decode(part.value, { stream: true });
                } text += decoder.decode(); } finally { reader.releaseLock(); }
            } else { text = await response.text(); if (new TextEncoder().encode(text).length > 1024*1024) throw new ClientError('Caption file is too large.'); }
            if (epoch !== this.epoch) throw new ClientError('This account connection changed.', 409);
            if (controller.signal.aborted) throw new ClientError('Caption loading was cancelled.');
            return text;
        } catch (error) {
            if (epoch !== this.epoch) throw new ClientError('This account connection changed.', 409);
            throw error;
        } finally { clearTimeout(timer); this.active.delete(controller); signal?.removeEventListener('abort', abort); }
    }
    private async request<T>(path: string, { method = 'GET', json, body, contentType, anonymous = false, baseOverride }: {
        method?: string;
        json?: unknown;
        body?: URLSearchParams;
        contentType?: string;
        anonymous?: boolean;
        baseOverride?: 'v1'|'legacy';
    } = {}): Promise<T> {
        if (!/^[a-z][a-zA-Z0-9_./-]*(?:\?[^#]*)?$/.test(path) || path.includes('..') || path.includes('//'))
            throw new Error('Invalid viewer API route.');
        if (!anonymous && (!this.connection || this.connection.expiresAt <= Date.now() / 1000))
            throw new ClientError('Connect your account again.', 401);
        const connection = this.connection, epoch = this.epoch;
        const api = baseOverride || await this.chooseApi();
        if (!anonymous && epoch !== this.epoch) throw new ClientError('This account connection changed.', 409);
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
        // Late anonymous activation must reach ConnectionFlow so it can revoke it.
        if (!anonymous) this.active.add(controller);
        try {
            const headers: Record<string, string> = { Accept: 'application/json' };
            if (api === 'v1') headers[viewerApiHeader] = '1';
            if (!anonymous)
                headers.Authorization = `Bearer ${connection!.token}`;
            if (json !== undefined)
                headers['Content-Type'] = 'application/json';
            else if (contentType)
                headers['Content-Type'] = contentType;
            const response = await this.transport(`${this.origin}${api === 'v1' ? viewerApiBase : legacyViewerApiBase}${path}`, { method, headers, body: json !== undefined ? JSON.stringify(json) : body, signal: controller.signal, credentials: 'omit', redirect: 'error' });
            const claimed = Number(response.headers.get('content-length'));
            if (Number.isFinite(claimed) && claimed > 2 * 1024 * 1024)
                throw new ClientError('This response is too large.');
            let raw = '';
            if (response.body?.getReader) {
                const reader = response.body.getReader(), decoder = new TextDecoder();
                let bytes = 0;
                try {
                    for (;;) {
                        const part = await reader.read();
                        if (part.done)
                            break;
                        bytes += part.value.byteLength;
                        if (bytes > 2 * 1024 * 1024) {
                            void reader.cancel().catch(() => { });
                            throw new ClientError('This response is too large.');
                        }
                        raw += decoder.decode(part.value, { stream: true });
                    }
                    raw += decoder.decode();
                }
                finally {
                    reader.releaseLock();
                }
            }
            else {
                raw = await response.text();
                if (new TextEncoder().encode(raw).length > 2 * 1024 * 1024)
                    throw new ClientError('This response is too large.');
            }
            if (!anonymous && epoch !== this.epoch) throw new ClientError('This account connection changed.', 409);
            let result: unknown;
            try {
                result = JSON.parse(raw);
            }
            catch {
                throw new ClientError('Account connection is unavailable. Use the website.', response.status);
            }
            if (!response.ok)
                throw new ClientError(result && typeof result === 'object' && 'error' in result && typeof result.error === 'string' ? result.error : 'Could not complete this action.', response.status);
            if (api === 'v1') {
                if (response.headers.get(viewerApiHeader) !== '1') throw new ClientError('This website uses an incompatible app API. Update the app.', 409);
                validateViewerReply(path, method, result);
            }
            return result as T;
        }
        catch (error) {
            if (!anonymous && epoch !== this.epoch) throw new ClientError('This account connection changed.', 409);
            if (error instanceof ClientError)
                throw error;
            if (error instanceof ViewerProtocolError) throw new ClientError(error.message, 502);
            if (controller.signal.aborted)
                throw new ClientError('The request timed out. Check your connection and retry.');
            throw new ClientError('Could not connect. Check your internet connection.');
        }
        finally {
            clearTimeout(timer);
            this.active.delete(controller);
        }
    }
}
