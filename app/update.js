// 새 버전: 앱을 켤 때 한 번 깃허브의 공개 페이지를 살핀다. 보내는 것은 없고, 인터넷이 없거나 아직 공개 전이면 조용히 넘어간다.
// ZIP으로 쓰는 앱이라 스스로 바꾸지 않고, 누르면 받는 페이지를 연다.
const FEED = 'https://api.github.com/repos/issuuta/gocaption/releases/latest', PAGE = 'https://github.com/issuuta/gocaption/releases/latest';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
async function check(ver, feed = FEED) {
  try { const r = await fetch(feed, { signal: AbortSignal.timeout(6000), headers: { Accept: 'application/vnd.github+json' } }), j = r.ok ? await r.json() : null, v = /^v?(\d{1,4}\.\d{1,4}\.\d{1,4})$/.exec(j?.tag_name || '')?.[1]; return v && !j.draft && !j.prerelease && newer(v, ver) ? v : ''; } catch { return ''; }
}
module.exports = { check, newer, PAGE };
