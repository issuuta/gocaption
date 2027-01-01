'use strict';
// 번역과 요약 프로세스를 돌본다. 여기서 무엇이 늦거나 죽어도 듣기와 원어 자막은 그대로 간다.
const { digits } = require('./core/num'), { EN, tgtPack } = require('./ui/langs.js'); const GB = 1e9, NEED = { mt: 1.9, sum: 3.4, work: 3.9 };
class Trans {
  constructor(o) { Object.assign(this, o); this.src = this.tgt = ''; this.pend = []; this.fly = null; this.state = 'off'; this.fails = 0; this.job = null; } // o: spawn, packs, free, on(종류, 값)
  mode(s) { if (s !== this.state) { this.state = s; this.on('state', s); } }
  set(src, tgt) { if (tgt === src || !tgt) tgt = ''; if (src === this.src && tgt === this.tgt && this.state !== 'mem' && this.state !== 'fail' && this.state !== 'nopack') return; const a = this.pack; this.src = src; this.tgt = tgt; this.pend = []; this.fly = null; this.fails = 0; this.pack = tgt ? tgtPack(src, tgt).id : ''; if (a !== this.pack) this.kill(); this.ensure(); }
  kill() { const p = this.proc; this.proc = null; this.ready = false; clearTimeout(this.dog); p?.kill(); }
  ensure() {
    if (!this.pack) return this.mode('off'); if (this.proc) return this.mode(this.ready ? 'ready' : 'load'); const path = this.packs.path(this.pack); if (!path) return this.mode('nopack');
    if (this.free() < NEED[this.pack] * GB && this.job) { this.cancel(); this.on('note', { key: 'sumout' }); } if (this.free() < NEED[this.pack] * GB) return this.mode('mem');
    this.mode('load'); const p = this.proc = this.spawn('GoCaption Translate'); p.on('message', ({ k, v }) => { if (p !== this.proc) return; if (k === 'ready') { this.ready = true; this.mode('ready'); this.pump(); } else if (k === 'tr') this.got(v); else if (k === 'err') { console.error('trans', v.k, v.m); if (v.k === 'load') p.kill(); else this.got({ ...v, bad: true }); } });
    p.on('exit', () => { if (p !== this.proc) return; this.proc = null; this.ready = false; clearTimeout(this.dog); const f = this.fly; this.fly = null; if (f && !f.again) this.pend.unshift({ ...f, again: true }); if (++this.fails > 3) { this.pend = []; return this.mode('fail'); } this.mode('load'); setTimeout(() => this.pack && !this.proc && this.ensure(), 1000 * this.fails); }); p.postMessage({ k: 'load', v: { path, kind: this.pack === 'mt' ? 'hy' : 'gemma' } });
  }
  push(id, text) { if (!this.tgt || this.state === 'nopack' || this.state === 'mem' || this.state === 'fail') return; this.pend = this.pend.filter(x => x.id !== id); this.pend.push({ id, text, at: Date.now() }); this.pump(); }
  get waiting() { return this.pend.length + (this.fly ? 1 : 0); }
  pump() { if (!this.ready || this.fly || !this.pend.length) return; const late = this.pend.length > 3, u = this.fly = late ? this.pend.pop() : this.pend.shift(); // 밀리면 새 말부터 옮기고, 지난 말은 틈이 날 때 기록에 채운다
    this.proc.postMessage({ k: 'tr', v: { id: u.id, text: this.src === 'ko' ? digits(u.text) : u.text, to: this.tgt, en: EN[this.tgt] } }); const p = this.proc; this.dog = setTimeout(() => p === this.proc && p.kill(), 60000); }
  got(v) { clearTimeout(this.dog); const u = this.fly; this.fly = null; if (u && u.id === v.id && !v.bad && v.to === this.tgt && v.text) { this.fails = 0; this.on('tr', { id: v.id, text: v.text, ms: Date.now() - u.at, to: v.to }); } if (this.pend.length > 2 && Date.now() - (this.told || 0) > 20000) { this.told = Date.now(); this.on('note', { key: 'trlag' }); } this.pump(); }
  busy(v) { for (const p of [this.ready && this.proc, this.job]) p && p.postMessage({ k: 'busy', v }); } // 듣기가 계산하는 동안에는 비켜 준다
  // 요약
  async sum(text, ui, on) {
    if (this.job) return; const path = this.packs.path('sum'); if (!path) return this.on('sum', { need: 'pack' }); const need = NEED.work * GB; let had = false;
    if (this.free() < need && this.proc) { this.kill(); had = true; await new Promise(y => setTimeout(y, 1200)); } if (this.free() < need) { const f = this.free(); this.ensure(); return this.on('sum', { need: 'mem', a: NEED.work.toFixed(1), b: (f / GB).toFixed(1) }); } if (this.job) return;
    const p = this.job = this.spawn('GoCaption Summary'); let end = false; const fin = v => { if (end) return; end = true; if (this.job === p) this.job = null; p.kill(); this.on('sum', v); setTimeout(() => this.ensure(), 800); }; this.fin = fin;
    p.on('message', ({ k, v }) => { if (k === 'sum') v.done || v.stopped ? fin(v) : end || this.on('sum', v); else if (k === 'err') { console.error('sum', v.m); fin({ need: 'fail' }); } }); p.on('exit', () => fin({ need: 'fail' }));
    this.on('sum', { start: true }); p.postMessage({ k: 'load', v: { path, kind: 'gemma' } }); p.postMessage({ k: 'pause', v: !!on }); p.postMessage({ k: 'sum', v: { text, ui } });
  }
  cancel() { this.fin?.({ stopped: true }); }
  pause(v) { this.job?.postMessage({ k: 'pause', v }); if (v) this.ensure(); }
  end() { this.pack = ''; this.kill(); const j = this.job; this.job = null; j?.kill(); }
}
module.exports = { Trans };
