'use strict';
// 듣기 엔진. 화면과 다른 프로세스에서 돈다.
const os = require('os'), path = require('path'), { Captioner } = require('./core/captioner'), { Words } = require('./core/words'); const port = process.parentPort, say = (k, v) => port.postMessage({ k, v });
let floor = 0, cap = null, words = new Words(''), run = false, slow = 0, told = 0, opts = {}; const n = os.availableParallelism(), threads = n <= 4 ? n : Math.min(8, Math.ceil(n / 2));
const SPEED = { 1: { minStep: .3 }, 2: { minStep: .7 }, 3: { minStep: 1.2 } };
// 모델마다 낱말 시각을 주는지, 말투를 고를 수 있는지가 다르다
const KIND = { ko: { ts: 'word', style: 'verbatim' }, west: { ts: 'word', style: 'verbatim' }, ru: {}, asia: { o: { maxSeg: 6, minStep: 1.4 } } }, LONG = { maxSeg: 8, minHead: 2.5 };
async function lao(file) { // 라오어: 글자마다 확률을 내는 모델을 바로 돌린다
  const fs = require('fs'), ort = require('onnxruntime-node'), V = Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, 'lao', 'vocab.json'), 'utf8'))).reduce((a, [k, i]) => (a[i] = /^<|^\[/.test(k) ? (k === '<unk>' ? ' ' : '') : k, a), []);
  const s = await ort.InferenceSession.create(path.join(__dirname, 'lao', 'lao.onnx'), { intraOpNumThreads: threads, executionProviders: ['cpu'], externalData: [{ path: 'lao.bin', data: fs.readFileSync(file) }] });
  return async p => { if (p.length < 800) return { text: '', words: [] }; let m = 0, v = 0; for (const x of p) m += x; m /= p.length; for (const x of p) v += (x - m) ** 2; const q = Math.sqrt(v / p.length + 1e-7), a = new Float32Array(p.length); for (let i = 0; i < a.length; i++) a[i] = (p[i] - m) / q;
    const { y } = await s.run({ x: new ort.Tensor('float32', a, [1, a.length]) }), [, T, C] = y.dims, d = y.data; let text = '', prev = -1; const w = []; for (let t = 0; t < T; t++) { let b = 0; for (let c = 1; c < C; c++) if (d[t * C + c] > d[t * C + b]) b = c; if (b !== prev && V[b]) { if (V[b].trim() && !/\p{M}/u.test(V[b])) w.push({ text: V[b], t0Ms: t * 20, t1Ms: t * 20 + 20 }); text += V[b]; } prev = b; } return { text: text.replace(/\s+/g, ' ').trim(), words: w }; };
}
async function init(c) {
  const { TranscribeModel, setLogHandler } = await import('transcribe-cpp'); setLogHandler(() => { }); const K = KIND[c.pack] || {}; let go, back = 'cpu';
  const v = await TranscribeModel.load(c.vad, { backend: 'cpu' }), vs = v.createVadSession({ nThreads: 1 });
  if (c.pack === 'lo') go = await lao(c.model); else { const m = await TranscribeModel.load(c.model, { backend: c.gpu ? 'auto' : 'cpu' }), s = m.createSession({ nThreads: threads }), o = { language: c.lang, ...(K.style && { transcriptStyle: K.style }), ...(K.ts && { timestamps: K.ts }) }; go = p => s.run(p, o); back = m.backend; }
  await go(new Float32Array(16000).map(() => (Math.random() - .5) * 1e-3)); // 첫 자막이 늦지 않게 한 번 돌려 둔다
  cap = new Captioner({ run: async a => { say('busy', true); try { return await go(a); } finally { say('busy', false); } }, vad: async p => (await vs.streamFeed(p)).probs, opts: { ...opts, ...(c.pack !== 'ko' && LONG), ...K.o, minStep: Math.max(opts.minStep || .7, K.o?.minStep || 0), timed: !!K.ts || c.pack === 'lo', lang: c.lang }, emit: e => say('cap', { ...e, words: undefined, stable: undefined, ms: slow }), fix: c.lang === 'ko' ? w => words.fix(w) : null }); floor = K.o?.minStep || 0; cap.vadReset = () => vs.streamReset(); say('ready', { backend: back, threads }); loop();
}
async function loop() { for (;;) { if (!cap || !run) { await new Promise(r => setTimeout(r, 40)); continue; } const q = performance.now(); let did = false; try { did = await cap.step(); } catch (e) { say('err', String(e?.message || e)); await new Promise(r => setTimeout(r, 200)); }
  if (did) { slow = slow * .7 + (performance.now() - q) * .3; say('ms', slow); if (slow > 2200 && Date.now() - told > 15000) { told = Date.now(); say('lag', (slow / 1000 + .3).toFixed(1)); } } else await new Promise(r => setTimeout(r, 25)); } }
port.on('message', async ({ data: { k, v } }) => { try {
  if (k === 'init') await init(v); else if (k === 'audio') { if (cap && run) cap.feed(new Float32Array(v)); } else if (k === 'words') words = new Words(v); else if (k === 'speed') { opts = SPEED[v] || {}; if (cap) cap.o.minStep = Math.max(opts.minStep || .7, floor); }
  else if (k === 'on') { if (v) { if (cap) { cap.reset(); await cap.vadReset(); } run = true; } else if (run) { run = false; await new Promise(r => setTimeout(r, 10)); if (cap) { while (cap.busy) await new Promise(r => setTimeout(r, 20)); await cap.flush(); } say('stopped'); } }
} catch (e) { say(k === 'init' ? 'fatal' : 'err', String(e?.message || e)); } });
