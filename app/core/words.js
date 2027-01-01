'use strict';
// 미리 적어 둔 이름과 낱말을, 비슷하게 들린 받아쓰기 자리에 넣는다. 한글은 자모로 나누어 견준다.
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅐ', 'ㅓ', 'ㅐ', 'ㅕ', 'ㅐ', 'ㅗ', 'ㅗㅏ', 'ㅗㅐ', 'ㅗㅐ', 'ㅛ', 'ㅜ', 'ㅜㅓ', 'ㅗㅐ', 'ㅜㅣ', 'ㅠ', 'ㅡ', 'ㅡㅣ', 'ㅣ'], JONG = ['', 'ㄱ', 'ㄱ', 'ㄱ', 'ㄴ', 'ㄴ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㄱ', 'ㅁ', 'ㄹ', 'ㄹ', 'ㄹ', 'ㅂ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅂ', 'ㄷ', 'ㄷ', 'ㅇ', 'ㄷ', 'ㄷ', 'ㄱ', 'ㄷ', 'ㅂ', 'ㄷ'];
const NEAR = {}; for (const g of ['ㄱㄲㅋ', 'ㄷㄸㅌ', 'ㅂㅃㅍ', 'ㅅㅆ', 'ㅈㅉㅊ', 'ㅓㅗ', 'ㅡㅜ', 'ㅏㅑ', 'ㅓㅕ', 'ㅗㅛ', 'ㅜㅠ', 'ㄴㅁ', 'ㄴㄹ']) for (const a of g) for (const b of g) if (a !== b) NEAR[a + b] = .45;
const ph = s => { const o = []; for (const ch of s.toLowerCase()) { const c = ch.charCodeAt(0) - 0xac00; if (c >= 0 && c < 11172) { const a = CHO[c / 588 | 0], z = JONG[c % 28]; o.push('^' + (a === 'ㅇ' ? '' : a)); if (a === 'ㅇ') o.pop(); for (const v of JUNG[(c % 588) / 28 | 0]) o.push(v); if (z) o.push('_' + z); } else if (/[a-z0-9]/.test(ch)) o.push(ch); } return o; };
const cost = (a, b) => { if (a === b) return 0; const x = a.at(-1), y = b.at(-1); if (x === y) return .35; const n = NEAR[x + y]; return n && a.length === b.length ? n : 1; };
function dist(a, b, lim) { let p = b.map((_, i) => i + 1); p.unshift(0); for (let i = 1; i <= a.length; i++) { const q = [i]; let lo = i; for (let j = 1; j <= b.length; j++) { q[j] = Math.min(p[j] + .8, q[j - 1] + .8, p[j - 1] + cost(a[i - 1], b[j - 1])); if (q[j] < lo) lo = q[j]; } if (lo > lim) return 99; p = q; } return p[b.length]; }
const JOSA = new Set('은 는 이 가 을 를 의 에 에서 에게 에게서 께 께서 께서는 께서도 와 과 랑 이랑 로 으로 로서 으로서 로는 으로는 로부터 으로부터 도 만 만의 만이 부터 까지 까지는 처럼 보다 마저 조차 밖에 나 이나 라고 이라고 라는 이라는 란 이란 라며 이라며 야 아 여 이여 에는 에도 에만 에서는 에서도 에서의 에게는 에게도 하고 하고는 님 님은 님이 님을 님의 님께 님께서 님께서는 님도 님과 님입니다 님의 씨 씨는 씨가 씨를 씨의 씨도 씨와 입니다 이었습니다 였습니다 이며 며 이고 고 이다 다 인 이신 이십니다 이지만 지만 들 들은 들이 들을 들의 들과 들도 들에게 때 때는 때도 때부터 때까지'.split(' '));
const bat = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : /[lmnr136780]$/i.test(s) ? 1 : 0; }, PAIR = [['은', '는'], ['이', '가'], ['을', '를'], ['과', '와'], ['이랑', '랑'], ['으로', '로'], ['으로서', '로서'], ['으로는', '로는'], ['으로부터', '로부터'], ['이나', '나'], ['이라고', '라고'], ['이라는', '라는'], ['이란', '란'], ['이라며', '라며'], ['이며', '며'], ['이여', '여'], ['이었습니다', '였습니다']];
const josa = (w, j) => { if (!j) return ''; const b = bat(w), ro = b === 8; for (const [x, y] of PAIR) if (j === x || j === y) return b && !(ro && x.startsWith('으로')) ? x : y; return j; };
class Words {
  constructor(text) { this.list = []; for (const l of (text || '').split('\n')) { const [w, snd] = l.split('=').map(s => s.trim()); if (!w || w.length < 2 && !snd) continue; for (const s of (snd || w).split(',')) { const k = s.replace(/[^0-9a-z가-힣]/gi, ''), p = ph(k); if (p.length < 3) continue; this.list.push({ w, k, p, n: k.length, lim: p.length * (k.length <= 2 ? .1 : k.length === 3 ? .2 : .25), parts: w.split(' ').length }); } } }
  // 낱말 배열을 받아 바꾼 낱말 배열을 돌려준다. 여러 낱말이 한 이름이 되면 첫 낱말 자리에 합친다.
  fix(ws) {
    if (!this.list.length) return ws; const out = [];
    for (let i = 0; i < ws.length;) { let best = null;
      for (let n = 1; n <= 4 && i + n <= ws.length; n++) { if (n > 1 && /[.?!,]$/.test(ws[i + n - 2].text)) break; const raw = ws.slice(i, i + n).map(w => w.text).join(''), tail = (raw.match(/[.?!,]+$/) || [''])[0], s = raw.replace(/[^0-9a-z가-힣]/gi, ''); if (s.length > 24) break;
        for (const e of this.list) for (let c = Math.max(1, e.n - 1); c <= Math.min(s.length, e.n + 1); c++) { const j = s.slice(c); if (j && !JOSA.has(j)) continue; if (n > 1 && c <= s.length - ws[i + n - 1].text.replace(/[^0-9a-z가-힣]/gi, '').length) continue; const h = s.slice(0, c); if (h !== e.k && c >= 2 && /[은는이가을를의에]$/.test(h) && h.at(-1) !== e.k.at(-1)) continue; // 조사까지 이름으로 삼키지 않는다
          const lim = n > 1 && e.n <= 3 ? e.lim * .5 : e.lim, d = dist(ph(h), e.p, lim); if (d > lim) continue; const sc = d / e.p.length + (n - 1) * .01 + (j ? .005 : 0); if (!best || sc < best.sc) best = { sc, n, e, j, tail }; } }
      if (best) { const a = ws[i], b = ws[i + best.n - 1], t = best.e.w + josa(best.e.w, best.j) + best.tail, sp = t.split(' '); sp.forEach((x, q) => out.push({ ...a, text: x, t1: b.t1, src: best.n, first: q === 0 })); i += best.n; } else out.push(ws[i++]); }
    return out; }
}
module.exports = { Words };
if (require.main === module) { const w = new Words('김하늘\n별빛합창단\nSHU=에스에이치유\n고퍼즈\n삼육보건대학교\n라데츠키 행진곡'); for (const s of ['다음은 김하눌 님을 모시겠습니다.', '별비 탑창단이 나오겠습니다.', '에스에이치유 여러분', '고포즈는 앱입니다', '김 하늘은 맑고', '삼육 보건 대학교에서 라데치키 행진곡을', '하늘이 맑고 별빛이 고운 밤']) console.log(s, '→', w.fix(s.split(' ').map(text => ({ text }))).map(x => x.text).join(' ')); }
