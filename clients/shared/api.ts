/** Viewer SDK. Device adapters own secure storage and PKCE randomness. */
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
    constructor(origin: string, private transport: typeof fetch = fetch) {
        const url = new URL(origin);
        if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash)
            throw new Error('Use the configured HTTPS website origin.');
        this.origin = url.origin;
    }
    setConnection(value: Connection | null) { if (value && (!/^as1\.[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(value.token) || value.scope !== 'viewer' || !Number.isSafeInteger(value.expiresAt)))
        throw new Error('Invalid viewer connection.'); this.connection = value; }
    connectionUrl(challenge: string) { if (!/^[0-9a-f]{64}$/.test(challenge))
        throw new Error('Invalid connection challenge.'); return `${this.origin}/profile/devices?challenge=${challenge}`; }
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
    async disconnect() { return this.request('logout', { method: 'POST', json: {} }); }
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
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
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
            return text;
        } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
    }
    private async request<T>(path: string, { method = 'GET', json, body, contentType, anonymous = false }: {
        method?: string;
        json?: unknown;
        body?: URLSearchParams;
        contentType?: string;
        anonymous?: boolean;
    } = {}): Promise<T> {
        if (!/^[a-z][a-zA-Z0-9_./-]*(?:\?[^#]*)?$/.test(path) || path.includes('..') || path.includes('//'))
            throw new Error('Invalid viewer API route.');
        if (!anonymous && (!this.connection || this.connection.expiresAt <= Date.now() / 1000))
            throw new ClientError('Connect your account again.', 401);
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
        try {
            const headers: Record<string, string> = { Accept: 'application/json' };
            if (!anonymous)
                headers.Authorization = `Bearer ${this.connection!.token}`;
            if (json !== undefined)
                headers['Content-Type'] = 'application/json';
            else if (contentType)
                headers['Content-Type'] = contentType;
            const response = await this.transport(`${this.origin}/api/client/${path}`, { method, headers, body: json !== undefined ? JSON.stringify(json) : body, signal: controller.signal, credentials: 'omit', redirect: 'error' });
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
            let result: any;
            try {
                result = JSON.parse(raw);
            }
            catch {
                throw new ClientError('Account connection is unavailable. Use the website.', response.status);
            }
            if (!response.ok)
                throw new ClientError(typeof result?.error === 'string' ? result.error : 'Could not complete this action.', response.status);
            return result as T;
        }
        catch (error) {
            if (error instanceof ClientError)
                throw error;
            if (controller.signal.aborted)
                throw new ClientError('The request timed out. Check your connection and retry.');
            throw new ClientError('Could not connect. Check your internet connection.');
        }
        finally {
            clearTimeout(timer);
        }
    }
}
