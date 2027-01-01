'use strict';
// 자막 화면. 1920×1080 무대에 자막을 그린다. 미리보기, 둘째 화면, OBS가 모두 이 파일을 쓴다.
(() => {
const W = 1920, H = 1080, FONT = "Pretendard,'Leelawadee UI','Nirmala UI','Malgun Gothic','Microsoft YaHei','Yu Gothic','Segoe UI','Noto Sans Lao','Noto Sans Thai',sans-serif";
const CSS = `.gc-stage{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;overflow:hidden;font-family:${FONT};font-weight:700;letter-spacing:-.01em}
.gc-box{position:absolute;left:130px;right:130px;overflow:hidden;transition:opacity .25s}.gc-box.off{opacity:0}
.gc-in{position:absolute;left:0;right:0;top:0;transition:transform .16s cubic-bezier(.2,.7,.3,1)}.gc-in.now{transition:none}
.gc-ln{position:absolute;left:0;right:0;white-space:pre}.gc-ln.center{text-align:center}
.gc-ln>span{display:inline-block;height:100%}
.gc-band .gc-ln>span{background:rgba(0,0,0,.78);padding:0 .32em}
.gc-shadow .gc-ln{text-shadow:0 0 .1em rgba(0,0,0,.95),0 .04em .12em rgba(0,0,0,.95),0 0 .32em rgba(0,0,0,.6)}
.gc-bar{position:absolute;left:0;right:0;background:rgba(0,0,0,.78);transition:opacity .25s}.gc-bar.off{opacity:0}
.gc-ln i{font-style:normal;opacity:.62}`;
const NS = /[\u0E00-\u0EFF\u0F00-\u109F\u1780-\u17FF\u3040-\u30FF\u3400-\u9FFF\uF900-\uFAFF]/, segm = new Intl.Segmenter(undefined, { granularity: 'word' }), memo = new Map();
// 줄을 바꿀 수 있는 자리로 나눈다. 띄어 쓰지 않는 말은 낱말 사전으로 나눈다.
function units(text) { let o = memo.get(text); if (o) return o; o = []; for (const m of text.matchAll(/\S+/g)) { if (!NS.test(m[0])) { o.push([m[0], true, m.index]); continue; } let sp = true; for (const s of segm.segment(m[0])) { if (!sp && !/[\p{L}\p{N}\p{M}]/u.test(s.segment)) o.at(-1)[0] += s.segment; else { o.push([s.segment, sp, m.index + s.index]); sp = false; } } } if (memo.size > 400) memo.clear(); memo.set(text, o); return o; }
let cssIn = false; const cv = document.createElement('canvas').getContext('2d');
class Track { // 줄이 쌓이며 올라가는 자막 한 덩어리
  constructor(el, paced) { this.box = document.createElement('div'); this.box.className = 'gc-box off'; this.inn = document.createElement('div'); this.inn.className = 'gc-in'; this.box.append(this.inn); el.append(this.box); this.paced = paced; this.lines = new Map(); this.reset(); }
  reset() { this.inn.replaceChildren(); this.lines.clear(); this.anchor = null; this.base = this.top = 0; this.fresh = true; clearTimeout(this.t); this.t = 0; }
  wrap(items, st, max) { // 앞에서부터 채우므로 뒤 낱말이 바뀌어도 앞줄은 그대로다
    cv.font = `700 ${st.size}px ${FONT}`; cv.letterSpacing = (-.01 * st.size) + 'px'; const sw = cv.measureText(' ').width, out = []; let cur = null, w = 0, on = !this.anchor || !items.some(i => i.id === this.anchor.id);
    for (const it of items) { const ws = units(it.text), stable = it.final ? 1e9 : it.st ?? 1e9;
      for (let i = 0; i < ws.length; i++) { let [t, sp, at] = ws[i];
        if (!on) { if (it.id === this.anchor.id && at >= this.anchor.at) on = true; else continue; }
        const soft = at >= stable; if (soft && st.tent === 'stable') break; if (!it.final && i === ws.length - 1) t = t.replace(/[.?!,。、]+$/, '') || t;
        const m = cv.measureText(t).width, g = cur && cur.ws.length && sp ? sw : 0; if (!cur || w + g + m > max) { cur = { at: { id: it.id, at }, final: it.final, ws: [] }; out.push(cur); w = m; } else w += g + m;
        cur.ws.push([t, soft, sp]); }
      if (it.final && !it.cont) cur = null; }
    return out;
  }
  show(items, st, y, key, hidden) {
    this.args = [items, st, y, key, hidden]; this.box.lang = st.lang || ''; const lh = Math.round(st.size * 1.36), N = st.lines; if (key !== this.key) { this.key = key; this.reset(); }
    Object.assign(this.box.style, { top: y + 'px', height: lh * N + 'px', color: st.color, fontSize: st.size + 'px', lineHeight: lh + 'px' });
    const L = this.wrap(items, st, W - 260 - (st.look === 'band' ? st.size * .64 : 0)), seen = new Set(); this.box.classList.toggle('off', hidden || !L.length); if (!L.length) return 0;
    let top = Math.max(this.top, this.base + L.length - N, this.base); if (this.paced) { const left = top - this.top; if (left > 0) { if (!this.t) { this.t = setTimeout(() => { this.t = 0; this.top++; this.show(...this.args); }, Math.max(450, 1300 / left)); } top = this.top; } } // 번역은 한꺼번에 오므로 한 줄씩 올려 앞줄을 읽을 틈을 준다
    this.top = top;
    L.forEach((l, k) => { const n = this.base + k; if (n < top - 1 || n > top + N) return; seen.add(n); let d = this.lines.get(n); if (!d) { d = document.createElement('div'); d.append(document.createElement('span')); this.lines.set(n, d); this.inn.append(d); }
      d.className = 'gc-ln' + (st.align === 'center' ? ' center' : ''); d.dir = st.rtl ? 'rtl' : 'ltr'; d.style.top = n * lh + 'px'; d.style.height = lh + 'px'; let i = l.ws.findIndex(x => x[1]); if (i < 0) i = l.ws.length;
      const put = q => q.reduce((s, x, j) => s + (j && x[2] ? ' ' : '') + x[0], ''), a = put(l.ws.slice(0, i)), b = put(l.ws.slice(i)), gap = a && b && l.ws[i][2] ? ' ' : '', sig = a + '\u0001' + b; if (d.sig !== sig) { d.sig = sig; const s = d.firstChild; s.textContent = a + gap; if (b) { const q = document.createElement('i'); q.textContent = b; s.append(q); } } });
    for (const [n, d] of this.lines) if (!seen.has(n)) { d.remove(); this.lines.delete(n); }
    this.inn.classList.toggle('now', !!this.fresh); this.inn.style.transform = `translateY(${-top * lh}px)`; if (this.fresh) { void this.inn.offsetHeight; this.fresh = false; }
    if (L.length > N + 8) { const c = Math.min(L.length - N - 2, top - this.base - 1); if (c > 0 && L[c].final) { this.anchor = { ...L[c].at }; this.base += c; } }
    return L.length;
  }
}
class Stage {
  constructor(host) {
    if (!cssIn) { cssIn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
    this.host = host; this.el = document.createElement('div'); this.el.className = 'gc-stage'; this.plate = document.createElement('div'); this.plate.className = 'gc-bar off'; this.el.append(this.plate); this.a = new Track(this.el, false); this.b = new Track(this.el, true); host.append(this.el); this.last = null; this.v = 0;
    new ResizeObserver(() => this.fit()).observe(host); this.fit(); document.fonts.ready.then(() => { this.v++; this.last && this.show(this.last); });
  }
  fit() { const r = this.host.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H) || 1; this.el.style.transform = `translate(${(r.width - W * k) / 2}px,${(r.height - H * k) / 2}px) scale(${k})`; }
  show(m) {
    this.last = m; const st = m.style, both = st.show === 'both', RT = /^(ar|he|fa|ur|ps|ug|sd|yi|ckb)$/, A = { ...st, lang: st.src, rtl: RT.test(st.src || '') }, B = { ...st, lang: st.tgt, rtl: RT.test(st.tgt || ''), tent: 'fast' }; if (both) { A.size = Math.round(st.size * .66); A.lines = Math.max(1, st.lines - 1); }
    const la = Math.round(A.size * 1.36), lb = Math.round(B.size * 1.36), ha = st.show === 'tr' ? 0 : la * A.lines, hb = st.show === 'both' || st.show === 'tr' ? lb * B.lines : 0, gap = ha && hb ? 10 : 0, h = ha + gap + hb, y = st.pos === 'top' ? 64 : st.pos === 'mid' ? (H - h) / 2 : H - h - 64, key = JSON.stringify([m.seq, this.v, st.size, st.lines, st.align, st.look, st.pos, st.color, st.tent, st.show, st.src, st.tgt]);
    this.host.dataset.bg = st.bg; this.el.className = 'gc-stage gc-' + st.look;
    const n = (ha ? this.a.show(m.items, A, y, key, m.hidden) : (this.a.box.classList.add('off'), 0)) + (hb ? this.b.show(m.trs || [], B, y + ha + gap, key, m.hidden) : (this.b.box.classList.add('off'), 0));
    this.plate.classList.toggle('off', m.hidden || !n || st.look !== 'plate'); Object.assign(this.plate.style, { top: y - 26 + 'px', height: h + 52 + 'px' });
  }
}
window.GCStage = Stage;
})();
