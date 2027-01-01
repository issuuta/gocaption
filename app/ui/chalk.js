'use strict';
// 판서 화면. 1920×1080 검은 칠판에 흰 분필 글씨로 한 줄씩 적는다. 미리보기, 둘째 화면, OBS가 모두 이 파일을 쓴다.
(() => {
const W = 1920, H = 1080, FONT = "'Gamja Flower',Pretendard,'Malgun Gothic','Segoe UI','Microsoft YaHei','Yu Gothic',sans-serif";
const CSS = `.ck{position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;overflow:hidden;background:#000;color:#fff;font-family:${FONT};transition:opacity .35s}
.ck.off{opacity:0}.ck>div{position:absolute;white-space:pre}.ck span{display:block;width:max-content}.ck svg{position:absolute;overflow:visible}.ck path{fill:none;stroke:#fff;stroke-width:4;stroke-linecap:round}`;
const NS = 'http://www.w3.org/2000/svg', path = (d, l, t) => { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('width', 1); s.setAttribute('height', 1); p.setAttribute('d', d); p.setAttribute('pathLength', 100); p.style.strokeDasharray = 100; s.style.left = l + 'px'; s.style.top = t + 'px'; s.append(p); return s; };
let cssIn = false;
class Chalk {
  constructor(host, still) { if (!cssIn) { cssIn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); } this.host = host; this.still = still; this.el = document.createElement('div'); this.el.className = 'ck'; host.append(this.el); this.known = new Set(); this.nodes = new Map(); this.q = Promise.resolve(); this.first = true; if (!still) { new ResizeObserver(() => this.fit()).observe(host); this.fit(); } }
  fit() { const r = this.host.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H) || 1; this.el.style.transform = `translate(${(r.width - W * k) / 2}px,${(r.height - H * k) / 2}px) scale(${k})`; }
  node(i) { const d = document.createElement('div'), t = i.k === 't'; d.style.cssText = `left:${i.x + (t ? 0 : 52)}px;top:${i.y}px;font-size:${i.s}px;line-height:${i.h}px`; for (const r of i.r) { const s = document.createElement('span'); s.textContent = r; d.append(s); }
    if (t) d.under = true; else d.append(path('M2 6C12 3 24 8 34 4', -52, i.h * .48)); return d; }
  under(d, i) { const w = Math.max(...[...d.querySelectorAll('span')].map(s => s.offsetWidth)), p = path(`M0 5C${w * .2} 0 ${w * .36} 8 ${w * .56} 3S${w * .87} 6 ${w} 1`, 0, i.r.length * i.h + 4); d.append(p); return p; }
  show(v) { const sig = i => JSON.stringify([i.x, i.y, i.s, i.r]), turn = this.at !== undefined && (v.at !== this.at), keep = new Set(v.items.map(i => i.id)); this.at = v.at;
    const fresh = v.items.filter(i => !this.known.has(i.id)), write = !this.first && !this.still && fresh.length > 0; if (turn) { this.run = (this.run || 0) + 1; this.q = Promise.resolve(); this.nodes.clear(); const o = this.el; if (write) { o.classList.add('off'); setTimeout(() => o.remove(), 400); } else o.remove(); this.el = document.createElement('div'); this.el.className = 'ck'; this.host.append(this.el); if (!this.still) this.fit(); }
    for (const [id, n] of this.nodes) if (!keep.has(id)) { n.d.remove(); this.nodes.delete(id); }
    for (const i of v.items) { const n = this.nodes.get(i.id), g = sig(i); if (n && n.g === g) continue; const d = this.node(i); if (n) n.d.replaceWith(d); else this.el.append(d); this.nodes.set(i.id, { d, g }); const u = d.under ? this.under(d, i) : null; if (!this.known.has(i.id) && write) this.pen(d, u); this.known.add(i.id); } this.first = false; }
  pen(d, u) { const run = this.run, S = [...d.querySelectorAll('span')], p = [...d.querySelectorAll('path')], hide = [...S, ...p]; hide.forEach(x => x.style.visibility = 'hidden'); this.wait = (this.wait || 0) + 1;
    const go = async (x, f, ms) => { x.style.visibility = ''; await x.animate(f, { duration: ms, easing: 'linear' }).finished.catch(() => { }); }, dash = x => go(x, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], 160);
    this.q = this.q.then(async () => { const fast = this.wait > 4 ? .45 : 1; if (run === this.run && d.isConnected) { if (!u) for (const x of p) await dash(x); for (const s of S) await go(s, [{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -2% -20% 0)' }], Math.max(280, s.textContent.length * 75) * fast); if (u) await go(u.firstChild, [{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], 320 * fast); await new Promise(y => setTimeout(y, 120 * fast)); } hide.forEach(x => x.style.visibility = ''); this.wait--; }); }
}
window.GCChalk = Chalk;
})();
