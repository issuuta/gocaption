'use strict';
// 언어 파일 받기, 이어받기, 확인, 지우기. 한 번에 하나씩 받는다.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { PACKS } = require('./ui/langs.js');
const hash = f => new Promise((y, n) => { const h = crypto.createHash('sha256'); fs.createReadStream(f, { highWaterMark: 1 << 20 }).on('data', d => h.update(d)).on('close', () => y(h.digest('hex'))).on('error', n); }), sizeOf = f => { try { return fs.statSync(f).size; } catch { return -1; } }, wait = ms => new Promise(y => setTimeout(y, ms));
class Packs {
  constructor({ dir, extra, fetch, convert, tell, done, free }) { Object.assign(this, { dir, extra, fetch, convert, tell, done, free: free || (d => { const s = fs.statfsSync(d); return s.bavail * s.bsize; }) }); this.st = {}; this.q = []; this.now = null; }
  get(id) { return PACKS.find(p => p.id === id); }
  part(p) { return path.join(this.dir, p.id === 'ko' ? 'speech.part' : p.file + '.part'); } // 1.0.1이 받다 만 파일도 이어받는다
  path(id) { const p = this.get(id), n = (p.out || p).size; return [this.extra && path.join(this.extra, p.file), path.join(this.dir, p.file)].filter(Boolean).find(f => sizeOf(f) === n); }
  list() { return PACKS.map(p => { const s = this.st[p.id] || {}, have = !!this.path(p.id), part = Math.max(0, sizeOf(this.part(p))); return { id: p.id, have, part: part / p.size, state: s.state || (have ? 'have' : part ? 'part' : 'none'), p: s.p ?? part / p.size, need: s.need }; }); }
  set(id, s) { if (s) this.st[id] = s; else delete this.st[id]; this.tell(); }
  get busy() { return !!this.now; }
  ask(id) { const s = this.st[id]?.state; if (!this.get(id) || this.path(id) || this.now?.id === id || this.q.includes(id)) return; this.q.push(id); this.set(id, { state: 'wait' }); this.pump(); }
  cancel(id) { const k = this.q.indexOf(id); if (k >= 0) { this.q.splice(k, 1); this.set(id, null); } else if (this.now?.id === id && !this.now.fixed) { this.now.user = true; this.now.ac.abort(); } }
  drop(id) { const p = this.get(id); if (this.now?.id === id) return false; fs.rmSync(path.join(this.dir, p.file), { force: true, maxRetries: 8, retryDelay: 250 }); fs.rmSync(this.part(p), { force: true, maxRetries: 8, retryDelay: 250 }); this.set(id, null); return true; }
  async pump() { if (this.now || !this.q.length) return; const id = this.q.shift(), me = this.now = { id, ac: new AbortController() }; let ok = false; try { await this.take(this.get(id), me); ok = true; this.st[id] = undefined; } catch (e) { if (!me.user) console.error('pack', id, e?.message || e); this.st[id] = me.user ? undefined : { state: e.code === 'ENOSPC' ? 'space' : e.message === 'bad' ? 'bad' : 'net', need: e.need }; } this.now = null; this.tell(); if (ok) this.done(id); this.pump(); }
  room(p, at) { const need = p.size - at + (p.out ? p.out.size : 0) + 3e8; if (this.free(this.dir) < need) throw Object.assign(new Error('space'), { code: 'ENOSPC', need }); }
  async take(p, me) {
    fs.mkdirSync(this.dir, { recursive: true }); const f = this.part(p); let at = Math.max(0, sizeOf(f)), last = Date.now(); if (at > p.size) { fs.rmSync(f); at = 0; } this.room(p, at); const dog = setInterval(() => { if (Date.now() - last > 45000) me.ac.abort(); }, 5000);
    try { if (at < p.size) { this.set(p.id, { state: 'get', p: at / p.size }); const r = await this.fetch(p.url, { signal: me.ac.signal, headers: at ? { Range: `bytes=${at}-` } : {} }); if (!r.ok) throw new Error('HTTP ' + r.status); if (at && r.status !== 206) at = 0; const w = fs.createWriteStream(f, { flags: at ? 'a' : 'w' }); let err, wake = () => { }, told = 0; w.on('error', e => { err = e; me.ac.abort(); wake(); }); w.on('drain', () => wake());
        try { for await (const c of r.body) { if (err) throw err; last = Date.now(); at += c.length; if (!w.write(c) && !err) await new Promise(y => { wake = y; }); if (last - told > 200) { told = last; this.set(p.id, { state: 'get', p: at / p.size }); } } } catch (e) { throw err || e; } finally { await new Promise(y => { if (err || w.destroyed) y(); else w.end(y); }); } if (err) throw err; }
    } finally { clearInterval(dog); }
    await this.settle(p, f, true, me);
  }
  // 크기와 내용을 확인하고 제자리에 놓는다
  async settle(p, f, move, me) {
    if (me) me.fixed = true; this.set(p.id, { state: 'check', p: 1 }); if (sizeOf(f) !== p.size || await hash(f) !== p.sha) { if (move) fs.rmSync(f, { force: true }); throw new Error('bad'); }
    const to = path.join(this.dir, p.file); fs.mkdirSync(this.dir, { recursive: true });
    if (p.out) { this.set(p.id, { state: 'fit', p: 0 }); const t = to + '.new', r = await this.convert(f, t, v => this.set(p.id, { state: 'fit', p: v })); if (r.sha !== p.out.sha) { fs.rmSync(t, { force: true }); throw new Error('bad'); } await this.mv(t, to); if (move) fs.rmSync(f, { force: true, maxRetries: 8, retryDelay: 250 }); }
    else if (move) await this.mv(f, to); else { this.room(p, 0); await fs.promises.copyFile(f, to + '.new'); await this.mv(to + '.new', to); }
  }
  async mv(a, b) { for (let i = 0; ; i++) try { return fs.renameSync(a, b); } catch (e) { if (i > 9) throw e; await wait(1000); } }
  async pick(f) { const n = sizeOf(f), c = PACKS.filter(p => p.size === n); if (!c.length) return 'bad'; const h = await hash(f), p = c.find(x => x.sha === h); if (!p) return 'bad'; if (this.path(p.id)) return p.id; if (this.now) return 'busy'; const me = this.now = { id: p.id, fixed: true, ac: new AbortController() }; try { await this.settle(p, f, false); this.st[p.id] = undefined; } catch (e) { this.st[p.id] = { state: e.code === 'ENOSPC' ? 'space' : 'bad', need: e.need }; return 'fail'; } finally { this.now = null; this.tell(); this.pump(); } this.done(p.id); return p.id; }
}
module.exports = { Packs };
