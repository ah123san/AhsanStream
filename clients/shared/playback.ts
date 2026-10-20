/** In-memory recovery only. No credentials or viewing history are persisted here. */
export function finiteSeek(position: number, duration: number, delta = 0, margin = 0): number | null {
    if (![position, duration, delta, margin].every(Number.isFinite) || duration <= 0) return null;
    return Math.max(0, Math.min(Math.max(0, duration - margin), position + delta));
}

export class PlaybackBookmark {
    private position: number | null = null;
    constructor(readonly scope: string, readonly video: string) {}
    remember(position: number, duration: number, enabled: boolean) {
        if (!enabled) { this.position = null; return; }
        const value = finiteSeek(position, duration);
        if (value !== null) this.position = value;
    }
    resume(fallback: number, enabled: boolean) {
        if (!enabled) { this.position = null; return 0; }
        return this.position ?? fallback;
    }
}

export class PlaybackBookmarks {
    private current: PlaybackBookmark | null = null;
    select(scope: string, video: string) {
        if (this.current?.scope !== scope || this.current.video !== video)
            this.current = new PlaybackBookmark(scope, video);
        return this.current;
    }
}

type Clock = { set: (callback: () => void, delay: number) => unknown; clear: (timer: unknown) => void };
const clock: Clock = { set: (callback, delay) => setTimeout(callback, delay), clear: timer => clearTimeout(timer as ReturnType<typeof setTimeout>) };
export class PlaybackWatchdog {
    private timer: unknown = null;
    private generation = 0;
    private closed = false;
    constructor(private notice: (slow: boolean) => void, private scheduler: Clock = clock) {}
    waiting() {
        if (this.closed || this.timer !== null) return;
        const generation = ++this.generation;
        this.timer = this.scheduler.set(() => {
            if (!this.closed && generation === this.generation) this.notice(true);
        }, 15000);
    }
    ready() { if (!this.closed) { this.cancel(); this.notice(false); } }
    stop() { if (!this.closed) this.cancel(); }
    close() { this.closed = true; this.cancel(); }
    private cancel() {
        this.generation++;
        if (this.timer !== null) this.scheduler.clear(this.timer);
        this.timer = null;
    }
}
