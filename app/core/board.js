'use strict';
// 판서에 적을 줄을 고르고 거른다. 말에 없는 낱말과 숫자는 칠판에 오르지 못하게 한다.
const { digits } = require('./num'); const norm = s => digits(String(s)).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), nums = s => (digits(s).match(/\d+/g) || []);
const stem = w => /^\d/.test(w) ? w.match(/^\d+/)[0] : /[가-힣]/.test(w) ? w.slice(0, w.length > 2 ? Math.ceil(w.length * .6) : w.length === 2 ? 2 : 1) : w.slice(0, Math.max(3, Math.ceil(w.length * .7)));
const known = (w, src) => { if (/^\d+$/.test(w) && src.nums.has(w)) return true; const a = src.join, s = stem(w); return a.includes(s) || w.length === 2 && src.words.some(x => x.startsWith(w[0]) && /[가-힣]/.test(w) && x.length > 1 && x.includes(w[1])); };
// 영어로 말한 수(twelve, thirty five, two hundred)를 숫자로 적어도 알아본다
const ONE = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TEN = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function spoken(ws) { const out = new Set(); let sum = 0, cur = 0, live = false; const end = () => { if (live) out.add(String(sum + cur)); sum = cur = 0; live = false; }; for (const w of ws) { const a = ONE.indexOf(w), b = TEN.indexOf(w); if (a >= 0 || b > 1) { const v = a >= 0 ? a : b * 10; out.add(String(v)); if (live && cur % 100 && !(cur % 10 === 0 && cur % 100 >= 20 && v < 10)) end(); cur += v; live = true; } else if (w === 'hundred' && live) cur = (cur || 1) * 100; else if ((w === 'thousand' || w === 'million') && live) { sum += (cur || 1) * (w === 'million' ? 1e6 : 1e3); cur = 0; } else if (w !== 'and' || !live) end(); } end(); return out; }
const PLAIN = new Set('방법 준비 안내 정리 예방 관리 방식 내용 계획 일정 순서 이유 원인 결과 문제 해결 소개 요청 질문 답변 강화 구축 다짐 논의 과정 원칙 tips rules plan guide checklist preparation management schedule overview check setup safety steps advice of for the a an and in on to with'.split(' '));
const read = t => { const n = norm(t); return { join: n.replace(/ /g, ''), words: n.split(' '), nums: new Set([...nums(t), ...spoken(n.split(' '))]) }; };
function ground(raw, text, before = '') { // → { title, lines, cut }
  const src = read(before + ' ' + text), out = { title: '', lines: [], cut: [] };
  for (let l of String(raw).split('\n')) { l = l.trim(); if (!l || /^(없음|none)\.?$/i.test(l)) continue; const head = l.startsWith('#'); l = l.replace(/^[#•\-*\s]+/, '').replace(/[.。]$/, ''); const ws = norm(l).split(' ').filter(Boolean); if (!ws.length) continue;
    if (nums(l).some(x => !src.nums.has(x))) { out.cut.push(l); continue; } if (!head && ws.every(w => /^\d+\p{L}{0,2}$/u.test(w))) { out.cut.push(l); continue; } // 날짜나 숫자만 있는 줄은 뜻이 없다
    if (head) { const keep = l.split(/\s+/).filter(w => known(norm(w), src) || PLAIN.has(w.toLowerCase())); if (keep.length !== l.split(/\s+/).length) { out.cut.push('# ' + l); if (!/[가-힣]/.test(l)) continue; } /* 영어 제목은 낱말을 빼면 말이 안 된다 */ if (keep.some(w => !PLAIN.has(w.toLowerCase()))) out.title = keep.join(' ').replace(/(의|과|와|및| (of|for|the|a|an|and|in|on|to|with))$/i, '').trim(); continue; }
    if (ws.filter(w => known(w, src)).length / ws.length < .6 || out.lines.length >= 4 || ws.length < 2 && l.length < 6) { out.cut.push(l); continue; } out.lines.push(l); }
  return out; }
module.exports = { ground, norm, spoken };
