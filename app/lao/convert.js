'use strict';
// 라오어 듣기 원본(1.26GB)을 읽어 앱이 쓰는 작은 파일(0.36GB)로 줄인다. 순서와 자리는 plan.json에 적혀 있다.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const even = x => { const r = Math.round(x); return r - x === .5 && r % 2 ? r - 1 : r; };
function convert(src, dst, tell = () => { }) {
  const plan = JSON.parse(fs.readFileSync(path.join(__dirname, 'plan.json'), 'utf8')), f = fs.openSync(src, 'r'), o = fs.openSync(dst, 'w'), H = crypto.createHash('sha256'); let at = 0;
  try {
    const b8 = Buffer.alloc(8); fs.readSync(f, b8, 0, 8, 0); const n = Number(b8.readBigUInt64LE()), hb = Buffer.alloc(n); fs.readSync(f, hb, 0, n, 8); const head = JSON.parse(hb.toString('utf8'));
    const raw = k => { const [a, z] = head[k].data_offsets, b = Buffer.alloc(z - a); let p = 0; while (p < b.length) { const r = fs.readSync(f, b, p, b.length - p, 8 + n + a + p); if (!r) throw new Error('short ' + k); p += r; } return b; }, f32 = k => { const b = raw(k); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
    const scale = (w, R, C) => { const s = new Float32Array(R); for (let r = 0; r < R; r++) { let m = 0; for (let c = r * C, e = c + C; c < e; c++) { const a = Math.abs(w[c]); if (a > m) m = a; } s[r] = m * 2 / 128; } return s; }, put = b => { for (let p = 0; p < b.length;) p += fs.writeSync(o, b, p); H.update(b); at += b.length; };
    plan.forEach((e, i) => { if (e.at > at) put(Buffer.alloc(e.at - at)); let b;
      if (e.op === 'c') b = raw(e.k);
      else if (e.op === 'wn') { const v = f32('wav2vec2.encoder.pos_conv_embed.conv.parametrizations.weight.original1'), g = f32('wav2vec2.encoder.pos_conv_embed.conv.parametrizations.weight.original0'), q = new Float64Array(128); for (let j = 0; j < v.length; j++) q[j & 127] += v[j] * v[j]; const w = new Float32Array(v.length); for (let j = 0; j < v.length; j++) w[j] = v[j] * g[j & 127] / Math.sqrt(q[j & 127]); b = Buffer.from(w.buffer); }
      else { const [R, C] = head[e.k].shape, w = f32(e.k), s = scale(w, R, C); if (e.op === 's') b = Buffer.from(s.buffer); else { b = Buffer.alloc(R * C); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) b.writeInt8(Math.max(-64, Math.min(64, even(Math.fround(w[r * C + c] / s[r])))), c * R + r); } }
      if (b.length !== e.n) throw new Error('size ' + e.k); put(b); if (i % 20 === 0) tell(i / plan.length); });
    fs.fsyncSync(o); return { size: at, sha: H.digest('hex') };
  } finally { fs.closeSync(f); fs.closeSync(o); }
}
module.exports = { convert };
if (process.parentPort) process.parentPort.on('message', ({ data: { src, dst } }) => { try { process.parentPort.postMessage({ done: convert(src, dst, p => process.parentPort.postMessage({ p })) }); } catch (e) { process.parentPort.postMessage({ err: e.code || String(e.message) }); } });
