/* Daily price check for the slab page.

   Reads data/slabs.json, asks PokemonPriceTracker what each card sells for in
   its own grade (recent eBay sales), and writes data/prices.json with a dated
   point added to the history whenever the price moves.

   Needs PRICE_API_KEY (free key from pokemonpricetracker.com), kept as a GitHub
   Actions secret and never written to a file.

   The free plan gives 100 credits a day and a graded lookup costs 2, so each run
   takes the slabs that have waited longest and the whole set comes round every
   two or three days. Chinese, Korean, Topps, Carddass and sticker slabs are not
   in that catalogue. They keep their last checked price and its date.

   node scripts/update-prices.mjs            normal run
   node scripts/update-prices.mjs --dry      look things up, write nothing */
import { readFile, writeFile } from 'node:fs/promises';

const KEY = process.env.PRICE_API_KEY, DRY = process.argv.includes('--dry');
const API = process.env.PRICE_API_URL || 'https://www.pokemonpricetracker.com/api/v2/cards';
const BUDGET = Number(process.env.PRICE_CREDITS || 96), GAP = Number(process.env.PRICE_GAP_MS || 1300);
if (!KEY) { console.log('PRICE_API_KEY is not set, so there is nothing to do yet.'); process.exit(0); }

const today = new Date().toISOString().slice(0, 10);
const wait = ms => new Promise(r => setTimeout(r, ms));
const key = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');
const num = s => String(s ?? '').split('/')[0].replace(/^([a-z]*)0+(?=\d)/i, '$1').toLowerCase();

const slabs = JSON.parse(await readFile('data/slabs.json', 'utf8'));
const book = JSON.parse(await readFile('data/prices.json', 'utf8'));
const seen = book.checked ||= {}, ids = book.ids ||= {};

const OFF = /topps|carddass|zukan|merlin|e-battle|bandai|topsun|old maid|amiibo|pokken/i;
const eligible = s => ['PSA', 'CGC', 'BGS', 'SGC', 'TAG', 'AGS'].includes(s.grader) && ['EN', 'JP'].includes(s.lang) && s.number && !OFF.test(s.set);
const queue = slabs.filter(eligible).sort((a, b) => (seen[a.id] || '').localeCompare(seen[b.id] || ''));

/* Same card, same grade, one request: duplicates share the answer. */
const same = s => [s.lang, s.set, s.number, s.variety || ''].join('|');
const answers = new Map();
let left = BUDGET, changed = 0, checked = 0;

async function ask(params) {
  const u = new URL(API); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(25000) });
  left -= Number(r.headers.get('x-api-calls-consumed') || 2);
  const day = r.headers.get('x-ratelimit-daily-remaining'); if (day !== null) left = Math.min(left, Number(day));
  await wait(GAP);
  if (r.status === 429) { left = 0; return null; }
  if (r.status === 401 || r.status === 403) throw new Error(`The price service refused the key (${r.status}). Check the PRICE_API_KEY secret.`);
  if (!r.ok) return null;
  const j = await r.json(), d = j.data ?? j; return Array.isArray(d) ? d : [d];
}

/* The card number has to agree and the first word of the name has to appear.
   Anything less certain is left alone rather than priced as the wrong card. */
function match(cards, s) {
  const n = num(s.number), first = key(s.name.split(/[ (]/)[0].replace(/'s$/, ''));
  const ok = (cards || []).filter(c => c && num(c.cardNumber ?? c.number) === n && key(c.name).includes(first));
  const words = s.set.split(/\s+/).map(key).filter(w => w.length > 3);
  return ok.sort((a, b) => words.filter(w => key(b.setName).includes(w)).length - words.filter(w => key(a.setName).includes(w)).length)[0];
}

async function lookup(s) {
  const id = same(s); if (answers.has(id)) return answers.get(id);
  const base = { includeEbay: 'true', limit: '1', language: s.lang === 'JP' ? 'japanese' : 'english' };
  let card = null;
  if (ids[id]) card = (await ask({ ...base, tcgPlayerId: ids[id] }))?.[0] || null;
  else {
    const got = match(await ask({ ...base, search: `${s.name.replace(/\(.*?\)/g, '').trim()} ${s.number.split('/')[0]} ${s.set}` }), s);
    if (got) { card = got; if (got.tcgPlayerId) ids[id] = String(got.tcgPlayerId); }
  }
  answers.set(id, card); return card;
}

function graded(card, s) {
  const by = card?.ebay?.salesByGrade; if (!by) return null;
  const g = s.grade.replace('.', '_'), co = s.grader.toLowerCase();
  const read = k => { const x = by[k]; if (!x) return null; const usd = x.smartMarketPrice?.price ?? x.marketPrice7Day ?? x.medianPrice ?? x.averagePrice; return usd > 0 ? { usd, count: x.count || 0 } : null; };
  const own = read(co + g); if (own) return { ...own, kind: 'sold', basis: `Recent ${s.grader} ${s.grade} sales on eBay` };
  if (s.grade !== '10') { const p = read('psa' + g); if (p) return { ...p, kind: 'near', basis: `Recent PSA ${s.grade} sales on eBay` }; }
  return null;
}

for (const s of queue) {
  if (left < 2) break;
  let card; try { card = await lookup(s); } catch (e) { if (/refused the key/.test(e.message)) { console.error(e.message); process.exit(1); } console.log('skip', s.id, e.message); continue; }
  seen[s.id] = today; checked++;
  const now = graded(card, s); if (!now) continue;
  const usd = Math.round(now.usd * 100) / 100, was = book.slabs[s.id];
  /* One odd sale should not swing the total: a big jump needs three sales behind it. */
  if (was && (usd > was.usd * 2.5 || usd < was.usd / 2.5) && now.count < 3) { console.log('held', s.id, s.name, was.usd, '->', usd, `(${now.count} sales)`); continue; }
  const h = (was?.h || []).filter(x => x[0] !== today);
  if (!h.length || Math.abs(h[h.length - 1][1] - usd) >= 0.01) h.push([today, usd]);
  if (was?.usd !== usd) changed++;
  book.slabs[s.id] = { ...was, usd, kind: now.kind, basis: now.basis, at: today, url: was?.url || `https://www.pricecharting.com/search-products?q=${encodeURIComponent(`${s.name} ${s.number}`)}&type=prices`, h: h.slice(-400) };
}

if (checked) { book.updated = today; book.source = 'PokemonPriceTracker and PriceCharting'; }
const rows = Object.entries(book.slabs).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n');
const out = `{"updated":${JSON.stringify(book.updated)},"source":${JSON.stringify(book.source)},"slabs":{\n${rows}\n},\n"ids":${JSON.stringify(ids)},\n"checked":${JSON.stringify(seen)}}\n`;
const ascii = out.replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
JSON.parse(ascii);
if (!DRY && checked) await writeFile('data/prices.json', ascii);
console.log(`${checked} checked, ${changed} moved, ${left} credits left${DRY ? ' (dry run, nothing written)' : ''}`);
