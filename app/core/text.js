'use strict';
// 받아쓴 글을 낱말로 나눈다. 띄어 쓰지 않는 말(중국어, 일본어, 태국어, 라오어)은 낱말 사전으로 끊는다.
const NS = /[\u0E00-\u0EFF\u0F00-\u109F\u1780-\u17FF\u3040-\u30FF\u3400-\u9FFF\uF900-\uFAFF]/, segm = new Intl.Segmenter(undefined, { granularity: 'word' });
const plain = w => w.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, '');
function split(text) { // [{text, sp: 앞을 띄우는가, at: 글자 자리}]
  const out = []; for (const m of text.matchAll(/\S+/g)) {
    if (!NS.test(m[0])) { out.push({ text: m[0], sp: true, at: m.index }); continue; }
    let sp = true; for (const s of segm.segment(m[0])) { if (!sp && !plain(s.segment)) out.at(-1).text += s.segment; else { out.push({ text: s.segment, sp, at: m.index + s.index }); sp = false; } } }
  return out;
}
const join = ws => { let s = ''; ws.forEach((w, i) => { if (i && w.sp !== false) s += ' '; s += w.text; }); return s; };
// 받아쓰기가 준 낱말 시각을 글자 자리에 맞춰 붙인다. 시각이 없으면 고르게 나눈다.
function timed(text, words, from, to) {
  const ws = split(text), n = text.length || 1, T = []; let p = 0; for (const w of words || []) { const t = w.text.trim(); if (!t) continue; const k = text.indexOf(t, p); if (k < 0 || k > p + 40) continue; T.push([k, k + t.length, from + w.t0Ms * 16, from + w.t1Ms * 16]); p = k + t.length; }
  let last = from; for (const w of ws) { const a = w.at, b = a + w.text.length, hit = T.filter(x => x[1] > a && x[0] < b); if (hit.length) { w.t0 = hit[0][2]; w.t1 = hit.at(-1)[3]; } else if (T.length) { w.t0 = w.t1 = last; } else { w.t0 = from + (to - from) * a / n; w.t1 = from + (to - from) * b / n; } last = w.t1; }
  return ws;
}
module.exports = { split, join, plain, timed };
