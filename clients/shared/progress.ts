import type { Progress } from './contracts';
export class ProgressQueue {
    private pending:Progress|null=null;
    private active=false;
    private closed=false;
    private lastSent=-Infinity;
    constructor(private send:(value:Progress)=>Promise<void>, private allowed:()=>boolean, private fail:(error:unknown)=>void=()=>{}, private now:()=>number=Date.now) {}
    sample(value:Progress, force=false) {
        if (this.closed || !this.allowed()) { this.pending=null; return; }
        if (!Number.isFinite(value.position) || !Number.isFinite(value.duration) || value.duration<=0) return;
        if (!force && this.now()-this.lastSent<15000) return;
        this.pending={...value,position:Math.max(0,Math.min(value.position,value.duration))};
        void this.drain();
    }
    private async drain() {
        if (this.active) return;
        this.active=true;
        try { while (this.pending && !this.closed) {
            if (!this.allowed()) { this.pending=null; break; }
            const value=this.pending; this.pending=null; this.lastSent=this.now();
            try { await this.send(value); } catch(error) { this.fail(error); }
        } } finally { this.active=false; }
    }
    clear() { this.pending=null; }
    close() { this.closed=true; this.clear(); }
}
