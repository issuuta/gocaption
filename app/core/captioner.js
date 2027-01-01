'use strict';
// 고캡션 자막 엔진. 소리 조각을 받아 말하는 동안의 자막(partial)과 굳은 자막(final)을 낸다.
// 받아쓰기(run)와 말소리 확인(vad)은 밖에서 넣어 주므로 시험할 때 가상 시간으로도 돌릴 수 있다.
const SR = 16000, FR = 512;
const { plain, join, timed } = require('./text');
const DEF = { minStep: 0.3, endSil: 0.5, pad: 0.3, maxSeg: 7, keepTail: 2, vadOn: 0.5, vadOff: 0.35, onFrames: 3, timed: true, minHead: 0 };

const SMALL = new Set('And But Or So To Of In On At By For From With Without As If When While Where Which Who Whose That Than Then The A An This These Those It Its He She They We You His Her Their Our Your After Before Because Since Until Unless Although Though Is Are Was Were Be Been Being Has Have Had Do Does Did Will Would Can Could Should May Might Must Not Nor Into Onto Over Under About Between Through During Against Among There Here How What Why Also Even Just Only Very More Most Some Any All Both Each Every Such'.split(' '));
class Captioner {
  constructor({ run, vad, opts = {}, emit, fix }) { Object.assign(this, { run, vad, emit, fix, o: { ...DEF, ...opts } }); this.reset(); }
  reset() {
    this.buf = new Float32Array(SR * 40); this.base = 0; this.end = 0;      // buf[0]은 base번째 소리 표본
    this.vadAt = 0; this.hot = 0; this.speech = false; this.segStart = -1; this.voice = 0; this.floor = 0;
    this.prev = []; this.last = null; this.decAt = 0; this.id = 1; this.vadQ = [];
  }
  feed(pcm) {
    const need = this.end - this.base + pcm.length;
    if (need > this.buf.length) {
      const from = this.segStart >= 0 ? Math.max(this.base, this.segStart - SR) : Math.max(this.base, this.end - SR * 3), keep = this.buf.subarray(from - this.base, this.end - this.base);
      const nb = keep.length + pcm.length > this.buf.length ? new Float32Array((keep.length + pcm.length) * 2) : this.buf; nb.set(keep.slice(), 0); this.buf = nb; this.base = from;
    }
    this.buf.set(pcm, this.end - this.base); this.end += pcm.length;
  }
  slice(a, b) { a = Math.max(a, this.base); return this.buf.slice(a - this.base, Math.min(b, this.end) - this.base); }
  async listen() { // 말소리가 있는 곳을 찾는다
    const n = Math.floor((this.end - this.vadAt) / FR) * FR; if (!n) return;
    const p = await this.vad(this.slice(this.vadAt, this.vadAt + n));
    for (let i = 0; i < p.length; i++) {
      const at = this.vadAt + i * FR;
      if (p[i] >= this.o.vadOn) { if (++this.hot >= this.o.onFrames || this.speech) { if (!this.speech) { this.speech = true; if (this.segStart < 0) this.open(at - (this.hot - 1) * FR); } this.voice = at + FR; } }
      else { if (p[i] < this.o.vadOff) { this.hot = 0; if (this.speech && at - this.voice > this.o.endSil * SR) this.speech = false; } else if (this.speech) this.voice = at + FR; }
    }
    this.vadAt += n;
  }
  quiet(a, b) { // a와 b 사이에서 0.2초 동안 소리가 가장 작은 자리
    const x = this.slice(a | 0, b | 0), W = SR * .2 | 0, H = SR * .02 | 0; if (x.length < W * 2) return 0; const e = []; for (let i = 0; i + H <= x.length; i += H) { let s = 0; for (let k = i; k < i + H; k++) s += x[k] * x[k]; e.push(s); }
    let best = 0, m = 1e9, s = 0; const n = W / H | 0; for (let i = 0; i < e.length; i++) { s += e[i]; if (i >= n) s -= e[i - n]; if (i >= n - 1 && s < m) { m = s; best = i; } } return (a | 0) + (best - n / 2 + 1) * H | 0;
  }
  open(at) { this.segStart = Math.max(this.floor, this.base, at - this.o.pad * SR | 0); this.prev = []; this.last = null; this.agreed = 0; this.decAt = this.segStart; }
  async decode(to) {
    const from = this.segStart, r = await this.run(this.slice(from, to)), words = timed((r.text || '').trim(), r.words, from, to);
    let k = 0; while (k < words.length && k < this.prev.length && plain(words[k].text) === plain(this.prev[k].text)) k++;
    if (this.o.lang === 'en' && this.mid && words.length && SMALL.has(words[0].text.replace(/[^A-Za-z]/g, ''))) words[0].text = words[0].text.toLowerCase();
    this.agreed = k; this.prev = words; this.decAt = to; this.last = { words, to }; return words;
  }
  out(type, words, stable, cont) {
    if (type === 'final') this.mid = !!cont && !/[.?!]$/.test(words.at(-1)?.text || '.');
    if (this.fix && words.length) { const f = this.fix(words); if (f !== words) { let n = 0, k = 0; for (const w of f) { if (w.first !== false) n += w.src || 1; if (n <= stable) k++; } words = f; stable = k; } }
    if (type === 'partial' && words.length) { const l = words.at(-1), t = l.text.replace(/[.?!,]+$/, ''); if (t && t !== l.text) words = [...words.slice(0, -1), { ...l, text: t }]; }
    this.emit({ type, id: this.id, words, stable, st: join(words.slice(0, stable)).length, text: join(words), t0: words[0]?.t0, t1: words.at(-1)?.t1, cont: !!cont });
  }
  // 한 번에 받아쓰기를 많아야 한 번 한다. 일을 했으면 true
  async step() { this.busy = true; try { return await this.work(); } finally { this.busy = false; } }
  async work() {
    await this.listen(); if (this.segStart < 0) return false;
    const now = this.vadAt, o = this.o;
    if (!this.speech) { // 말이 끝남
      const to = Math.min(this.end, this.voice + o.pad * SR | 0);
      const words = this.last && this.last.to >= this.voice + 0.15 * SR ? this.last.words : await this.decode(to);
      if (words.length) { this.out('final', words, words.length); this.id++; } else this.out('drop', [], 0);
      this.floor = this.voice; this.segStart = -1; this.prev = []; this.last = null; return true;
    }
    if (now - this.decAt < o.minStep * SR) return false;
    if (!o.timed && now - this.segStart > o.maxSeg * SR) { const cut = this.quiet(this.segStart + (now - this.segStart) * .45, now - SR); if (cut) { const head = await this.decode(cut); if (head.length) { this.out('final', head, head.length, true); this.id++; } this.segStart = this.floor = cut; this.prev = []; this.agreed = 0; this.last = null; this.decAt = cut; return true; } }
    const words = await this.decode(now);
    if (o.timed && now - this.segStart > o.maxSeg * SR && this.agreed > 1) { // 쉬지 않고 길게 말하면 굳은 낱말에서 끊는다
      const lim = now - o.keepTail * SR; let best = -1, score = -1;
      for (let i = 0; i < this.agreed && i + 1 < words.length; i++) {
        if (words[i].t1 > lim) break;
        const gap = (words[i + 1].t0 - words[i].t1) / SR, s = (/[.?!。]$/.test(words[i].text) ? 3 : /[,]$/.test(words[i].text) ? 1 : 0) + Math.min(gap, 1) * 4 + (words[i].t1 - this.segStart) / (now - this.segStart) * 1.5 - ((words[i].t1 - this.segStart) / SR < o.minHead ? 2 : 0);
        if (s > score) { score = s; best = i; }
      }
      if (best >= 0) {
        const head = words.slice(0, best + 1), rest = words.slice(best + 1); this.out('final', head, head.length, true); this.id++;
        this.segStart = Math.round((words[best].t1 + words[best + 1].t0) / 2); this.floor = this.segStart; this.prev = rest; this.agreed -= best + 1; this.last = { words: rest, to: now };
        this.out('partial', rest, this.agreed); return true;
      }
    }
    this.out('partial', words, this.agreed); return true;
  }
  async flush() { await this.listen(); if (this.segStart >= 0) { this.speech = false; await this.step(); } }
}
module.exports = { Captioner, SR };
