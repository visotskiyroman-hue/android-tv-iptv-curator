// Builds ready playlists from locally cached sources + liveness CSVs.
// Use when network checks were already done; keeps artifacts reproducible.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CACHE = process.env.CACHE || 'C:/Users/Raiden/AppData/Local/Temp/opencode/tv-playlists';
const REPO = process.cwd();
const OUT = path.join(REPO, 'playlists');
const BY = path.join(OUT, 'by-category');
mkdirSync(OUT, { recursive: true });
mkdirSync(BY, { recursive: true });

const sets = [
  ['verona', 'fresh-verona.csv', 'VeronaTV'],
  ['iptv-org-ru', 'fresh-iptvorg.csv', 'IPTV-Org RU'],
  ['delta', 'fresh-delta.csv', 'Дельта'],
  ['alfa', 'fresh-alfa.csv', 'Альфа'],
  ['eta', 'fresh-eta.csv', 'Эта']
];

const junk = /поддерж|подарок|премиальный|внимание|techn?ical|инфо|реклам|donate|подпис|telegram|https?:\/\/(t\.me|vk\.com)/iu;

function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift().map(h => h.replace(/^\uFEFF/, '').trim());
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

function clean(s) {
  return s.replace(/[\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
}

const all = [];
const perSource = {};
for (const [id, file, label] of sets) {
  const p = path.join(CACHE, file);
  let rows;
  try { rows = parseCsv(readFileSync(p, 'utf8')); } catch { console.error('missing', p); continue; }
  const entries = rows.filter(r => r.Ok === 'True' && /^https?:\/\//i.test(r.Url))
    .map(r => ({ title: clean(r.Title) || id, group: clean(r.Group) || 'Разное', url: r.Url.trim(), source: label }))
    .filter(e => !junk.test(e.title) && !junk.test(e.group));
  perSource[id] = entries;
  console.log(`${id}: ${entries.length} alive`);
  all.push(...entries);
}

function write(name, entries, subdir = '') {
  const dir = subdir ? path.join(OUT, subdir) : OUT;
  mkdirSync(dir, { recursive: true });
  const text = ['#EXTM3U', ...entries.flatMap(e => [`#EXTINF:-1 group-title="${e.group}",${e.title}`, e.url])].join('\n') + '\n';
  const file = path.join(dir, name.endsWith('.m3u') ? name : name + '.m3u');
  writeFileSync(file, text, 'utf8');
  console.log(`${path.relative(REPO, file)}: ${entries.length} channels (sha ${createHash('sha256').update(text).digest('hex').slice(0, 10)})`);
  return file;
}

const seen = new Set();
const unique = all.filter(e => { if (seen.has(e.url)) return false; seen.add(e.url); return true; });
write('verona-master', unique);
for (const [id] of sets) if (perSource[id]) write(`source-${id}`, perSource[id]);

const cats = {
  federal: /первый|россия|нтв|стс|тнт|рен|мил|матч|нация|пятница|звезда|мир| Арена|эфир|федераль|новост|информ|регион/i,
  movies: /кино|сериал|фильм|кинозал| hd |cine|movie/i,
  kids: /дет|мульт|kids|cartoon|disney|nick|карусель|тимур|смешарики/i,
  sport: /спорт|футбол|хоккей|баскетбол|теннис|eurosport|khл|khl|match/i,
  music: /музык|music|mtv|stingray|radio|радио/i,
  international: /сша|италия|германия|турция|араб|испания|франц|азия|англ|великобритания|болгар|бразил|голланд|нидерланд|польш|румын|венгр|армян|грузин|казахстан|украин|латинск/i
};
for (const [name, re] of Object.entries(cats)) {
  const list = unique.filter(e => re.test(`${e.group} ${e.title}`));
  if (list.length) write(name, list, 'by-category');
}

const fixedKids = path.join(CACHE, 'fixed', 'Kids_working.m3u');
try {
  const text = readFileSync(fixedKids, 'utf8');
  writeFileSync(path.join(OUT, 'kids.m3u'), text.endsWith('\n') ? text : text + '\n', 'utf8');
  const n = text.split(/\r?\n/).filter(l => /^https?:\/\//i.test(l.trim())).length;
  console.log(`kids.m3u: ${n} channels (fixed)`);
} catch { console.error('fixed kids playlist not found'); }

const files = [];
for (const f of readdirSync(OUT)) if (f.endsWith('.m3u')) files.push(`<li><a href="${f}">${f}</a></li>`);
for (const f of readdirSync(BY)) if (f.endsWith('.m3u')) files.push(`<li><a href="by-category/${f}">by-category/${f}</a></li>`);
writeFileSync(path.join(OUT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>IPTV playlists</title><h1>IPTV playlists</h1><ul>${files.join('')}</ul>\n`, 'utf8');
