'use strict';
// 판서. 듣기, 번역, 판서 순서로 남는 힘으로만 적는다. 여기서 무엇이 멈춰도 자막은 그대로 간다.
const { ground, norm } = require('./core/board'), GB = 1e9, NEED = 3.4, SIZE = { ko: [150, 50, 420], en: [320, 110, 900] };
class Board {
  constructor(o) { Object.assign(this, o); this.state = 'off'; this.want = false; this.fails = 0; this.reset(); } // o: spawn, packs, free, on(종류, 값)
  reset() { this.buf = []; this.sec = []; this.title = ''; this.last = ''; this.seen = []; this.end = false; }
  mode(s) { if (s !== this.state) { this.state = s; this.on('bstate', s); } }
  start() { this.want = true; if (this.proc) return; const path = this.packs.path('sum'); if (!path) { this.want = false; return this.mode('nopack'); } if (this.free() < NEED * GB) { this.want = false; return this.mode('mem'); } this.mode('load');
    const p = this.proc = this.spawn('GoCaption Board'); p.on('message', ({ k, v }) => { if (p !== this.proc) return; if (k === 'ready') { this.ready = true; if (this.held) p.postMessage({ k: 'pause', v: true }); this.show(); this.pump(); } else if (k === 'board') this.got(v); else if (k === 'err') { console.error('board', v.k, v.m); if (v.k === 'load') return p.kill(); this.fly = null; this.show(); this.pump(); } });
    p.on('exit', () => { if (p !== this.proc) return; this.proc = null; this.ready = false; const f = this.fly; this.fly = null; if (f && !f.again) this.buf.unshift({ text: f.text, at: f.at, again: true }); if (++this.fails > 3) { this.want = false; return this.mode('fail'); } this.mode('load'); setTimeout(() => this.want && !this.proc && this.start(), 1500 * this.fails); }); p.postMessage({ k: 'load', v: { path, kind: 'gemma' } }); }
  stop(why = 'off') { this.want = false; const p = this.proc, f = this.fly; this.proc = null; this.ready = false; this.fly = null; if (f && !f.again) this.buf.unshift({ text: f.text, at: f.at, again: true }); clearTimeout(this.t); p?.kill(); this.mode(why); }
  show() { this.mode(!this.ready ? 'load' : this.held && (this.fly || this.buf.length) ? 'hold' : this.fly ? 'write' : 'ready'); }
  push(text, ui) { if (!this.want || !text) return; if (ui !== this.ui) { this.reset(); this.ui = ui; } this.buf.push({ text, at: Date.now() }); while (this.buf.length > 1 && this.buf.reduce((a, x) => a + x.text.length, 0) > 4000) this.buf.shift(); this.pump(); }
  flush() { this.end = this.buf.length > 0; this.pump(); }
  pump() { clearTimeout(this.t); if (!this.ready || this.fly || !this.buf.length) return; const [MIN, FEW, MAX] = SIZE[this.ui], n = this.buf.reduce((a, x) => a + x.text.length, 0), old = Date.now() - this.buf[0].at; if (n < FEW && this.end || n < MIN && !(n > FEW && old > 20000) && !this.end) { this.end = false; this.t = setTimeout(() => this.pump(), 5000); return; }
    let text = '', at = 0, end = 0, again = false; while (this.buf.length && text.length < MAX) { const x = this.buf.shift(); text += (text ? ' ' : '') + x.text; at ||= x.at; end = x.at; again ||= !!x.again; } if (!this.buf.length) this.end = false; const head = !this.title || this.sec.length >= 3; this.fly = { text, at, end, again }; this.proc.postMessage({ k: 'board', v: { id: 1, title: head ? '' : this.title, lines: this.sec.slice(-8), text, ui: this.ui, head } }); this.show(); }
  got(v) { const f = this.fly; this.fly = null; if (!f) return; this.fails = 0; const g = ground(v.raw, f.text, this.last); this.last = f.text; if (g.title && g.title !== this.title) { this.title = g.title; this.sec = []; } const T = norm(this.title); g.lines = g.lines.filter(l => { const n = norm(l); if (n.length < 2 || n === T || this.seen.includes(n)) return false; this.seen.push(n); return true; }); if (this.seen.length > 60) this.seen.splice(0, 20); this.sec.push(...g.lines); if (g.lines.length) this.on('badd', { title: this.title, lines: g.lines, cut: g.cut, ms: v.ms, wait: Date.now() - f.end, first: Date.now() - f.at }); this.show(); this.pump(); }
  busy(v) { if (this.ready) this.proc.postMessage({ k: 'busy', v }); }
  hold(v) { if (v === this.held) return; this.held = v; if (this.ready) { this.proc.postMessage({ k: 'pause', v }); this.show(); } } // 번역이 밀려 있으면 기다린다
}
module.exports = { Board };
