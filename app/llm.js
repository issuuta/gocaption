'use strict';
// 번역과 요약. 듣기와 다른 프로세스에서 돌고, 컴퓨터가 바쁘면 듣기에 자리를 내준다.
const os = require('os'); const port = process.parentPort, say = (k, v) => port.postMessage({ k, v }); let lib, llama, model, kind, tctx, tseq, stopNow = false, paused = false; const n = os.availableParallelism(), TH = n < 4 ? 1 : n < 8 ? 3 : Math.min(6, Math.floor(n / 2)); const WAIT = +process.env.GC_Y || (n < 4 ? 600 : 400); let busy = false, busyAt = 0; const yield_ = async max => { const t = Date.now(); while (busy && Date.now() - busyAt < 3000 && Date.now() - t < max && !stopNow) await new Promise(y => setTimeout(y, 8)); }; // 듣기가 계산 중이면 잠깐 비켜 준다
const pri = p => { try { os.setPriority(0, p); } catch { } };
// 번역 글자가 다른 말의 글자로 새지 않게, 그 말이 쓰는 글자만 남긴다
const SC = { ko: 'Hangul', ja: 'Hiragana|Katakana|Han', zh: 'Han', 'zh-Hant': 'Han', yue: 'Han', th: 'Thai', lo: 'Lao', km: 'Khmer', my: 'Myanmar', bo: 'Tibetan', 'mn-Mong': 'Mongolian', el: 'Greek', hy: 'Armenian', ka: 'Georgian', am: 'Ethiopic', he: 'Hebrew', yi: 'Hebrew', ta: 'Tamil', te: 'Telugu', kn: 'Kannada', ml: 'Malayalam', gu: 'Gujarati', pa: 'Gurmukhi', or: 'Oriya', bn: 'Bengali', as: 'Bengali', si: 'Sinhala' };
for (const c of ['ru', 'uk', 'be', 'bg', 'mk', 'sr', 'kk', 'ky', 'tg', 'tt', 'ba', 'mn']) SC[c] = 'Cyrillic'; for (const c of ['ar', 'fa', 'ur', 'ps', 'ug', 'sd', 'ckb', 'kk-Arab']) SC[c] = 'Arabic'; for (const c of ['hi', 'mr', 'ne', 'sa']) SC[c] = 'Devanagari';
const biasOf = new Map(); let toks;
function bias(t) { if (biasOf.has(t)) return biasOf.get(t); const T = model.fileInfo.metadata.tokenizer.ggml.tokens, ok = new RegExp('[' + ('Latin|Common|Inherited' + (SC[t] ? '|' + SC[t] : '')).split('|').map(s => `\\p{Script=${s}}`).join('') + ']', 'gu'), b = new lib.TokenBias(model.tokenizer); toks ||= T.map((_, i) => model.detokenize([i])); let c = 0;
  toks.forEach((s, i) => { const raw = String(T[i]); if (/^<.+>$/.test(raw) && !model.isEogToken(i) && !/^<0x/.test(raw) || /\p{L}/u.test(s.replace(ok, ''))) { b.set(i, 'never'); c++; } }); biasOf.set(t, b); return b; }
const wrap = (x, pre) => { const [a, z] = kind === 'hy' ? ['<｜hy_begin▁of▁sentence｜><｜hy_User｜>', '<｜hy_Assistant｜>'] : ['<bos><|turn>user\n', '<turn|>\n<|turn>model\n']; return [...model.tokenize(a, true), ...model.tokenize(x), ...model.tokenize(z, true)]; };
async function load({ path, kind: k }) {
  lib ||= await import('node-llama-cpp'); llama ||= await lib.getLlama({ gpu: false, build: 'never', logLevel: 'error', maxThreads: TH, progressLogs: false });
  model = await llama.loadModel({ modelPath: path, gpuLayers: 0 }); kind = k;
}
async function translate({ id, text, to, en }) {
  pri(os.constants.priority.PRIORITY_BELOW_NORMAL); if (!tseq) { tctx = await model.createContext({ contextSize: 1024, threads: TH, sequences: 1 }); tseq = tctx.getSequence(); }
  const t0 = Date.now(), q = wrap(`Translate the following text into ${en}. Note that you should only output the translated result without any additional explanation:\n\n${text}`), max = Math.min(400, 1000 - q.length); if (max < 40) throw new Error('long'); await tseq.clearHistory(); const r = []; await yield_(WAIT);
  for await (const t of tseq.evaluate(q, { temperature: 0, tokenBias: bias(to) })) { if (model.isEogToken(t) || r.length >= max || stopNow) break; r.push(t); if (r.length % 24 === 0 && loops(r)) break; await yield_(WAIT); }
  let out = model.detokenize(r).replace(/\s+/g, ' ').trim(); const all = out.match(/\p{L}/gu)?.length || 0, own = SC[to] && out.match(new RegExp('[' + SC[to].split('|').map(x => `\\p{Script=${x}}`).join('') + ']', 'gu'))?.length || 0; if (SC[to] && all > 5 && own < all * .3) out = ''; // 딴 말로 나온 번역은 띄우지 않는다
  say('tr', { id, to, text: out, ms: Date.now() - t0 });
}
const loops = r => { const s = r.slice(-24).join(); return r.length >= 72 && r.slice(-48, -24).join() === s && r.slice(-72, -48).join() === s; };
const ASK = {
  ko: { one: '다음은 행사에서 한 말을 받아 적은 자막입니다. 자막에 있는 내용만 써서 한국어로 요약하십시오. 자막에 없는 사실, 이름, 숫자, 날짜를 더하지 마십시오. 모든 문장은 "입니다"체로 씁니다. 꾸미는 기호 없이 아래 꼴로만 씁니다.\n\n한 줄 요약\n(한 문장)\n\n주요 내용\n- (다섯 줄에서 여덟 줄)\n\n날짜와 할 일\n- (자막에 나온 날짜, 장소, 부탁한 일. 없으면 "없음")\n\n[자막]\n', part: '다음은 긴 행사의 자막 가운데 한 부분입니다. 이 부분에 있는 내용만 써서 한국어 "입니다"체로 여섯 줄 안에 요약하십시오. 날짜, 장소, 이름, 숫자, 부탁한 일은 빠뜨리지 마십시오. 줄마다 "- "로 시작합니다.\n\n[자막]\n' },
  en: { one: 'Below are captions of what was said at an event. Summarize them in English using only what the captions say. Do not add facts, names, numbers or dates that are not there. Use exactly this layout, with no other symbols.\n\nIn one line\n(one sentence)\n\nMain points\n- (five to eight lines)\n\nDates and to-dos\n- (dates, places and requests in the captions, or "None")\n\n[Captions]\n', part: 'Below is one part of the captions of a long event. Summarize this part in English in at most six lines, using only what it says. Keep dates, places, names, numbers and requests. Start each line with "- ".\n\n[Captions]\n' } };
async function summary({ text, ui }) { // 길면 나누어 줄인 뒤 다시 한 번 줄인다
  pri(os.constants.priority.PRIORITY_LOW); stopNow = false; const A = ASK[ui], MAX = 7000, ctx = await model.createContext({ contextSize: Math.min(9216, 9216), threads: TH, sequences: 1 }), seq = ctx.getSequence();
  const ask = async (p, x, lim, show) => { await seq.clearHistory(); const r = []; let s = ''; for await (const t of seq.evaluate(wrap(p + x), { temperature: 0, tokenBias: bias(ui) })) { await yield_(3000); while (paused && !stopNow) await new Promise(y => setTimeout(y, 200)); if (stopNow || model.isEogToken(t) || r.length >= lim) break; r.push(t); s = model.detokenize(r); const k = s.search(/\n\s*\[(자막|Captions)/); if (k >= 0) { s = s.slice(0, k); break; } if (r.length % 24 === 0 && loops(r)) break; if (show) say('sum', { text: tidy(s) }); } return s.trim(); };
  try {
    let parts = []; { let cur = [], n = 0; for (const l of text.split('\n')) { const c = model.tokenize(l + '\n').length; if (n + c > MAX && cur.length) { parts.push(cur.join('\n')); cur = []; n = 0; } cur.push(l); n += c; } if (cur.length) parts.push(cur.join('\n')); }
    if (parts.length > 1) { const S = []; for (let i = 0; i < parts.length && !stopNow; i++) { say('sum', { part: i + 1, of: parts.length }); S.push(await ask(A.part, parts[i], 420)); } text = S.join('\n'); }
    const out = stopNow ? '' : await ask(A.one, text, 900, true); say('sum', stopNow ? { stopped: true } : { text: tidy(out), done: true });
  } finally { await ctx.dispose(); pri(os.constants.priority.PRIORITY_BELOW_NORMAL); }
}
// 모델이 줄표를 빼먹어도 목록 모양을 맞춘다
const tidy = s => { let k = 0; return s.split('\n').map(l => l.trim().replace(/^\*+|\*+$/g, '')).map(l => /^(한 줄 요약|주요 내용|날짜와 할 일|In one line|Main points|Dates and to-dos):?$/.test(l) ? (k++, l.replace(/:$/, '')) : l && k > 1 ? '- ' + l.replace(/^[-•]\s*/, '') : l).join('\n'); };

// 판서: 새로 들은 말을 읽고 칠판에 더 적을 줄만 만든다. 이미 적은 줄은 건드리지 않는다
const CHALK = { ko: `당신은 강연을 들으며 칠판에 적는 사람입니다. [새로 들은 말]에서 듣는 사람이 기억할 것만 골라 칠판에 덧붙입니다.
규칙
- [새로 들은 말]에 나온 낱말과 숫자만 씁니다. 없는 내용은 쓰지 않습니다.
- 한 줄은 여섯 글자에서 스무 글자의 토막말입니다. 줄 하나만 읽어도 무슨 뜻인지 알 수 있어야 합니다.
- 많아야 세 줄입니다. 날짜, 시각, 장소, 숫자, 부탁한 일이 있으면 먼저 적습니다.
- 인사말, 농담, 이미 적은 내용은 적지 않습니다.
- 제목은 "# "로 시작하는 한 줄이고, 새로 들은 말이 무엇에 관한 이야기인지 세 글자에서 열두 글자로 씁니다.
- 적을 것이 없으면 "없음"만 씁니다.
답하는 꼴
# (제목)
• (적을 말)
• (적을 말)
`, en: `You listen to a talk and write on a blackboard. From [New speech], add only what listeners should remember.
Rules
- Use only words and numbers found in the new speech. Add nothing else.
- Each line is a short phrase of three to eight words that makes sense on its own.
- At most three lines. Write dates, times, places, numbers and requests first.
- Skip greetings, jokes and anything already on the board.
- A title is one line that starts with "# " and names what the new speech is about in two to five words.
- If nothing is worth writing, write only "None".
Answer like this
# (title)
• (words to write)
• (words to write)
` };
let bctx, bseq, bhead = 0;
async function board({ id, title, lines, text, ui, head: want }) { // want: 제목부터 쓰게 한다
  pri(os.constants.priority.PRIORITY_LOW); const [a, z] = ['<bos><|turn>user\n', '<turn|>\n<|turn>model\n'], L = ui === 'ko' ? ['지금 제목', '이미 적은 줄', '새로 들은 말', '없음'] : ['Current title', 'Already on the board', 'New speech', 'None'];
  const head = [...model.tokenize(a, true), ...model.tokenize(CHALK[ui])], body = [...model.tokenize(`\n[${L[0]}] ${title || L[3]}\n[${L[1]}]\n${lines.length ? lines.map(l => '• ' + l).join('\n') : L[3]}\n[${L[2]}] ${text}\n`), ...model.tokenize(z, true), ...(want ? model.tokenize('# ') : [])];
  if (!bctx) { bctx = await model.createContext({ contextSize: 2048, threads: TH, sequences: 1, batchSize: 128 }); bseq = bctx.getSequence(); }
  const t0 = Date.now(); let kept = false; if (bhead === head.length && bseq.nextTokenIndex >= bhead) try { await bseq.eraseContextTokenRanges([{ start: bhead, end: bseq.nextTokenIndex }]); kept = bseq.nextTokenIndex === bhead; } catch { }
  if (!kept) { await bseq.clearHistory(); await feed(head); bhead = head.length; } for (let i = 0; i < body.length - 1; i += 32) await feed(body.slice(i, Math.min(i + 32, body.length - 1)));
  const t1 = Date.now(), r = []; for await (const t of bseq.evaluate(body.slice(-1), { temperature: 0, tokenBias: bias(ui) })) { if (model.isEogToken(t) || r.length >= 90 || stopNow) break; r.push(t); await gap(); }
  say('board', { id, raw: (want ? '# ' : '') + model.detokenize(r), read: t1 - t0, ms: Date.now() - t0, kept, n: body.length });
}
const gap = async () => { await yield_(3000); while (paused && !stopNow) await new Promise(y => setTimeout(y, 60)); };
async function feed(t) { for (let i = 0; i < t.length; i += 32) { await gap(); await bseq.evaluateWithoutGeneratingNewTokens(t.slice(i, i + 32)); } }
let chain = Promise.resolve(); const run = (k, f, v) => { chain = chain.then(() => f(v)).catch(e => say('err', { k, id: v?.id, m: String(e?.message || e) })); };
port.on('message', ({ data: { k, v } }) => { if (k === 'load') run(k, async () => { await load(v); say('ready', { kind }); }, v); else if (k === 'tr') { run(k, translate, v); } else if (k === 'sum') run(k, summary, v); else if (k === 'board') run(k, board, v); else if (k === 'stop') stopNow = true; else if (k === 'pause') paused = v; else if (k === 'busy') { busy = v; busyAt = Date.now(); } else if (k === 'pri') pri(v); });
