'use strict';
// 번역하기 전에 말로 적힌 한국어 숫자를 아라비아 숫자로 바꾼다. 세는 말이 바로 뒤에 올 때만 바꾼다.
const D = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 }, U = { 십: 10, 백: 100, 천: 1000 };
const CNT = '명|개|편|년|월|일|원|시간|시|분|초|세|살|장|절|번째|번|층|호실|호|회|대|권|쪽|퍼센트|프로|미터|킬로|도|점|배|가지|주년|주|인|석|만원';
const TAIL = '(?=$|[\\s.,?!]|부터|까지|에|은|는|이|가|을|를|의|으로|로|도|만|과|와|입|간|짜리|정도|쯤|씩|째|동안|전|후|된|이상|이하)';
const RE = new RegExp(`(^|[\\s(제약총])([일이삼사오육칠팔구십백천만억]*[십백천만억][일이삼사오육칠팔구십백천만억\\s]*?)\\s?(${CNT})${TAIL}`, 'g');
function sino(s) { let tot = 0, sec = 0, d = 0; for (const c of s.replace(/\s/g, '')) { if (D[c]) { if (d) return null; d = D[c]; } else if (U[c]) { sec += (d || 1) * U[c]; d = 0; } else { const m = c === '만' ? 1e4 : 1e8; tot += (sec + d || 1) * m; sec = d = 0; } } return tot + sec + d; }
const digits = t => t.replace(RE, (all, a, n, c) => { if (n === '만' && c === '일') return all; const v = sino(n); return v ? a + (v >= 1e4 && c !== '년' ? v.toLocaleString('en-US') : v) + (c === '만원' ? '만 원' : c) : all; });
module.exports = { digits };
if (require.main === module) for (const s of ['이번 학기 신입생은 모두 삼백이십 명입니다.', '십오만 원이면 됩니다', '이만 시작하겠습니다', '천구백팔십구 년에', '오천 명이 왔습니다', '일 년 배터리 값이 삼십만 원 정도', '제 이십 회 음악회', '만일 비가 오면', '사십 분 정도', '이천이십육년 십이월 이십일일', '백 번 말해도', '구십 도로 인사', '시편 이십삼 편', '천 개의 바람']) console.log(s, '→', digits(s));
