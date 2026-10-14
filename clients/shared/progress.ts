import type { Progress } from './contracts';
export class ProgressQueue {
    private pending:Progress|null=null;
    private active:Promise<void>|null=null;
    private closed=false;
    private finishing=false;
    private lastSent=-Infinity;
    constructor(private send:(value:Progress)=>Promise<void>, private allowed:()=>boolean, private fail:(error:unknown)=>void=()=>{}, private now:()=>number=Date.now) {}
    sample(value:Progress, force=false) {
        if (this.closed || this.finishing) return;
        if (!this.allowed()) { this.pending=null; return; }
        if (!Number.isFinite(value.position) || !Number.isFinite(value.duration) || value.duration<=0) return;
        if (!force && this.now()-this.lastSent<15000) return;
        this.pending={...value,position:Math.max(0,Math.min(value.position,value.duration))};
        this.start();
    }
    private start() {
        if (this.active || !this.pending || this.closed) return;
        const task=this.drain();this.active=task;
        void task.finally(()=>{this.active=null;this.start();});
    }
    private async drain() {
        while (this.pending && !this.closed) {
            if (!this.allowed()) { this.pending=null; break; }
            const value=this.pending; this.pending=null; this.lastSent=this.now();
            try { await this.send(value); } catch(error) { try { this.fail(error); } catch {} }
        }
    }
    clear() { this.pending=null; }
    close() { this.closed=true; this.clear(); }
    /** Retain the final position behind an in-flight write; privacy and account guards still apply. */
    async finish(value:Progress) {
        if (this.closed) return;
        if (!this.finishing) { this.sample(value,true);this.finishing=true; }
        try { await this.active; } finally { this.close(); }
    }
}
