import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const curl = process.env.CURL_BIN || 'curl';
const CONCURRENCY = Number(process.env.CONCURRENCY || 16);
const TIMEOUT = Number(process.env.TIMEOUT || 10);
const OUT = process.env.OUT || 'reports/check-results.csv';
const list = process.argv[2];
if (!list) { console.error('usage: node check-streams.mjs <file.m3u>'); process.exit(2); }
const { readFileSync } = await import('node:fs');
const text = readFileSync(list, 'utf8');
const lines = text.replace(/\r/g, '').split('\n');
const urls = [];
let meta = '';
for (const line of lines) {
  const t = line.trim();
  if (t.startsWith('#EXTINF')) { meta = t; continue; }
  if (!t || t.startsWith('#')) continue;
  if (!/^https?:\/\//i.test(t)) continue;
  urls.push({ url: t, name: (meta.split(',').pop() || '').trim() }); meta = '';
}
console.log(`checking ${urls.length} streams (concurrency ${CONCURRENCY}, timeout ${TIMEOUT}s)`);
const ua = 'Mozilla/5.0 (Linux; Android 11; AndroidTV) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
const results = [];
let idx = 0; let ok = 0;
const tmp = path.join(process.env.TEMP || '.', 'iptv-check-' + process.pid);
mkdirSync(path.dirname(OUT), { recursive: true });
async function worker() {
  while (idx < urls.length) {
    const item = urls[idx++];
    let status = 'FAIL', code = '', ctype = '';
    try {
      const out = execFileSync(curl, ['-sSL', '--compressed', '--max-time', String(TIMEOUT), '--connect-timeout', '5', '--max-filesize', '262144', '-A', ua, '-o', tmp, '-w', '%{http_code}|%{content_type}|%{url_effective}', item.url], { encoding: 'utf8', maxBuffer: 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
      [code, ctype] = out.trim().split('|');
      const n = Number(code);
      let good = n >= 200 && n < 400;
      if (good && /m3u8/i.test(ctype + item.url)) {
        const body = (await import('node:fs')).readFileSync(tmp, 'utf8');
        good = /#EXTM3U|#EXTINF/.test(body) && body.split(/\r?\n/).some(s => s.trim() && !s.startsWith('#'));
      }
      if (good) { status = 'OK'; ok++; }
    } catch {}
    results.push(`${status},${code},${item.name},${item.url}`);
    if (results.length % 200 === 0) console.log(`  ${results.length}/${urls.length} (ok ${ok})`);
  }
}
await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, () => worker()));
writeFileSync(OUT, ['status,code,name,url', ...results].join('\n') + '\n', 'utf8');
console.log(`done: ${ok}/${urls.length} OK -> ${OUT}`);
