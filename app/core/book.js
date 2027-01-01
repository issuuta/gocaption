'use strict';
// 칠판 책. 내보낸 줄을 판마다 쌓고, 어디에 놓을지 정한다. 적힌 줄은 고치거나 지울 때 말고는 움직이지 않는다.
const COL = [76, 1002], CW = 842, TOP = 60, BOT = 996, TS = 76, TH = 82, TGAP = 34, LS = 60, LH = 70, LGAP = 11, SGAP = 44, IND = 52;
const ADV = { ' ': .25, '1': .23, i: .23, l: .24, M: .62, W: .7, m: .56, w: .51, '.': .23, ',': .22, ':': .25, '(': .27, ')': .25 }, adv = c => /[가-힣ㄱ-ㆎ\u3000-\u9fff]/.test(c) ? .81 : ADV[c] ?? (/[\x20-\x7e]/.test(c) ? .48 : 1), width = (t, s) => { let w = 0; for (const c of t) w += adv(c); return w * s; };
function wrap(t, s, max) { const out = []; let cur = ''; for (let w of t.split(/\s+/).filter(Boolean)) { while (width(w, s) > max) { let k = 1; while (width(w.slice(0, k + 1), s) <= max) k++; if (cur) { out.push(cur); cur = ''; } out.push(w.slice(0, k)); w = w.slice(k); } const n = cur ? cur + ' ' + w : w; if (cur && width(n, s) > max) { out.push(cur); cur = w; } else cur = n; } if (cur) out.push(cur); return out.length ? out : ['']; }
class Book {
  constructor() { this.clear(); }
  clear() { this.id = 0; this.secs = []; this.boards = [[]]; this.see = -1; this.force = false; }
  sec(id) { return this.secs.find(s => s.id === id); }
  line(id) { for (const s of this.secs) { const l = s.lines.find(l => l.id === id); if (l) return [s, l]; } return []; }
  // 새로 뽑은 줄을 받는다. auto면 바로 칠판에 쓴다
  add({ title, lines }, auto) { let s = this.secs.at(-1); if (!s || title && title !== s.title) { s = { id: ++this.id, title: title || '', lines: [] }; this.secs.push(s); } const ids = lines.map(t => { const l = { id: ++this.id, text: t, out: false }; s.lines.push(l); return l.id; }); if (auto) ids.forEach(i => this.put(i)); return ids; }
  // 한 줄을 지금 판에 쓴다
  put(id) { const [s, l] = this.line(id); if (!l || l.out) return; let b = this.boards.at(-1); if (this.force && b.length) { b = []; this.boards.push(b); } this.force = false; const head = !b.length || b.at(-1).sec !== s.id, add = [...(head && s.title ? [{ k: 't', id: 't' + id, sec: s.id }] : []), { k: 'l', id, sec: s.id }];
    if (b.length && this.place([...b, ...add]).over) { b = []; this.boards.push(b); if (s.title && !head) add.unshift({ k: 't', id: 't' + id, sec: s.id }); } b.push(...add); l.out = true; }
  putAll() { for (const s of this.secs) for (const l of s.lines) this.put(l.id); }
  edit(id, text) { text = String(text).replace(/\s+/g, ' ').trim().slice(0, 80); if (!text) return this.del(id); const [, l] = this.line(id); if (l) l.text = text; }
  title(id, text) { const s = this.sec(id); if (s) s.title = String(text).replace(/\s+/g, ' ').trim().slice(0, 40); }
  del(id) { const [s, l] = this.line(id); if (!l) return; s.lines = s.lines.filter(x => x !== l); if (!s.lines.length) this.secs = this.secs.filter(x => x !== s); this.boards = this.boards.map(b => { b = b.filter(e => e.id !== id); return b.filter((e, i) => e.k !== 't' || b[i + 1]?.k === 'l' && b[i + 1].sec === e.sec); }); this.boards = this.boards.filter((b, i) => b.length || i === this.boards.length - 1); if (this.see >= this.boards.length) this.see = -1; }
  next() { if (this.boards.at(-1).length) { this.boards.push([]); this.force = false; } this.see = -1; }
  // 줄마다 자리를 잡는다. 넘치면 over
  place(b, k = 1) { const out = []; let c = 0, y = TOP, over = false; const ts = TS * k, ls = LS * k;
    b.forEach((e, i) => { const s = this.sec(e.sec); if (!s) return; if (e.k === 't') { if (!s.title) return; const r = wrap(s.title, ts, CW), nx = b[i + 1] && this.line(b[i + 1].id)[1], h = r.length * TH * k + TGAP * k, need = h + (nx ? wrap(nx.text, ls, CW - IND).length * LH * k : LH * k); if (y > TOP) y += SGAP * k; if (y + need > BOT && y > TOP) { c++; y = TOP; } out.push({ id: e.id, k: 't', c, x: COL[c], y, s: ts, h: TH * k, r }); y += h; }
      else { const l = this.line(e.id)[1]; if (!l) return; const r = wrap(l.text, ls, CW - IND), h = r.length * LH * k; if (y + h > BOT && y > TOP) { c++; y = TOP; } out.push({ id: e.id, k: 'l', c, x: COL[c], y, s: ls, h: LH * k, r }); y += h + LGAP * k; } if (c > 1) over = true; });
    return { items: out, over }; }
  fit(b) { for (let k = 1; ; k -= .05) { const p = this.place(b, k); if (!p.over || k < .5) return p.items.filter(i => i.c < 2); } } // 고쳐서 넘치면 글자를 조금 줄인다
  view(i = this.see) { const n = this.boards.length, at = i < 0 || i >= n ? n - 1 : i; return { n, at, items: this.fit(this.boards[at]) }; }
  list() { return { secs: this.secs.map(s => ({ id: s.id, title: s.title, lines: s.lines.map(l => ({ ...l })) })), n: this.boards.length, at: this.view().at, live: this.see < 0, written: this.boards.some(b => b.length) }; }
  text() { return this.boards.filter(b => b.length).map((b, i, a) => (a.length > 1 ? `[${i + 1}]\r\n` : '') + b.map(e => { const s = this.sec(e.sec); return e.k === 't' ? '\r\n' + s.title : '- ' + this.line(e.id)[1].text; }).join('\r\n').trim()).join('\r\n\r\n') + '\r\n'; }
}
module.exports = { Book, wrap };
