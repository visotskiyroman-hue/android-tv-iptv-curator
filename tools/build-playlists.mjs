import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const curl = process.env.CURL_BIN || 'curl';
const OUT = 'playlists';
const BY = path.join(OUT, 'by-category');
mkdirSync(OUT, { recursive: true });
mkdirSync(BY, { recursive: true });

const sources = {
  'verona-tv': 'https://raw.githubusercontent.com/IPTVSHARED/VeronaTV/main/VeronaTV.m3u',
  'iptv-org-ru': 'https://iptv-org.github.io/iptv/countries/ru.m3u',
  'delta-tv': 'https://raw.githubusercontent.com/Dimonovich/TV/Dimonovich/FREE/TV',
  'alfa-zabava': 'https://raw.githubusercontent.com/Karnei4/Karnei4.github.io/master/s/Mediacentr/Zabava-FREE-Karnei4.m3u',
  'loganetx': 'https://raw.githubusercontent.com/blackbirdstudiorus/LoganetXIPTV/main/LoganetXAll.m3u'
};

const junk = /\p{L}*Поддерж|Подде|ВНИМАНИЕ|ПОДАРОК|премиальный|^\s*$|teх\s*поддерж/u;
const ua = 'Mozilla/5.0 (Linux; Android 11; AndroidTV) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';

function shell(args) {
  try { return execFileSync(curl, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch (e) { return ''; }
}

function fetchUrl(url) {
  return shell(['-fsSL', '--compressed', '--max-time', '40', '-A', ua, url]);
}

function parse(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const out = [];
  let meta = null;
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('#EXTINF')) { meta = t; continue; }
    if (t.startsWith('#')) continue;
    if (!/^https?:\/\//i.test(t)) continue;
    out.push({ meta: meta || '', url: t });
    meta = null;
  }
  return out;
}

function title(meta) {
  const i = meta.lastIndexOf(',');
  return (i >= 0 ? meta.slice(i + 1) : meta).trim();
}

function group(meta) {
  const m = meta.match(/group-title="([^"]*)"/i);
  return m ? m[1].trim() : 'Разное';
}

function check(url, timeout = 8) {
  const stdout = shell(['-sSL', '--compressed', '--max-time', String(timeout), '--connect-timeout', '5', '--max-filesize', '262144', '-A', ua, '-o', path.join(process.env.TEMP || '/tmp', 'iptv-curator-probe'), '-w', '%{http_code}|%{content_type}|%{url_effective}', url]);
  const [codeRaw, ctype = '', eff = url] = stdout.trim().split('|');
  const code = Number(codeRaw);
  if (!code || code < 200 || code >= 400) return false;
  const isHls = /\.m3u8(\?|$)/i.test(url) || /\.m3u8(\?|$)/i.test(eff) || /mpegurl|m3u/i.test(ctype);
  if (!isHls) return true;
  const body = readFileSync(path.join(process.env.TEMP || '/tmp', 'iptv-curator-probe'), 'utf8');
  if (!/#EXTM3U|#EXTINF/.test(body)) return false;
  const segments = body.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
  if (!segments.length) return false;
  const first = new URL(segments[0], eff).toString();
  if (!/#EXT-X-STREAM-INF/.test(body)) return true;
  return check(first, timeout);
}

function writePlaylist(file, entries, header = '#EXTM3U') {
  const text = [header, ...entries.flatMap(e => [e.meta || `#EXTINF:-1,${title(e)}`, e.url])].join('\n') + '\n';
  writeFileSync(file, text, 'utf8');
  const hash = createHash('sha256').update(text).digest('hex').slice(0, 12);
  console.log(`${file}: ${entries.length} channels, sha256:${hash}`);
}

const sourceName = process.argv.find(a => a.startsWith('--source='))?.slice(9);
const entries = [];
for (const [name, url] of Object.entries(sources)) {
  if (sourceName && name !== sourceName) continue;
  const text = fetchUrl(url);
  if (!text) { console.error(`FAILED source ${name}`); continue; }
  const parsed = parse(text);
  for (const e of parsed) {
    if (junk.test(title(e)) || junk.test(e.meta)) continue;
    entries.push({ ...e, source: name });
  }
  console.log(`${name}: parsed ${parsed.length}`);
}

const seen = new Set();
const unique = entries.filter(e => { if (seen.has(e.url)) return false; seen.add(e.url); return true; });
const alive = [];
let i = 0;
for (const e of unique) {
  i++;
  if (i % 250 === 0) console.log(`checked ${i}/${unique.length}`);
  if (check(e.url)) alive.push(e);
}
console.log(`live: ${alive.length}/${unique.length}`);

writePlaylist(path.join(OUT, 'verona-master.m3u'), alive);
const buckets = {
  'federal': /Федеральные|Эфирные|Региональные|Новости|Общественный|Россия|Матч|Первый|НТВ|СТС|ТНТ|РЕН|МИР/i,
  'movies': /Кино|Сериалы|Кинозалы|Фильм/i,
  'kids': /Детск|Kids|Мульт|Cartoon|Disney|Nick/i,
  'sport': /Спорт|Футбол|Хоккей|Матч|Eurosport|KHL/i,
  'music': /Музык|Music|МТВ|MTV|Stingray/i,
  'international': /США|Италия|Германия|Турция|Арабск|Испания|Франция|Азия|Англ|Великобритания|Болгария|Бразилия|Голландия|Нидерланды|Польша|Румыния|Венгрия|Армения|Грузия|Казахстан|Украина|Латинская Америка/i
};
for (const [name, re] of Object.entries(buckets)) {
  const list = alive.filter(e => re.test(group(e.meta)) || re.test(title(e)));
  if (list.length) writePlaylist(path.join(BY, `${name}.m3u`), list, '#EXTM3U');
}
writeFileSync(path.join('reports', 'last-run.json'), JSON.stringify({ at: new Date().toISOString(), total: alive.length }, null, 2));
