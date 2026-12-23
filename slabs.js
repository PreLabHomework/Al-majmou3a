/* Slab page. Data comes from data/slabs.json (what he owns and paid),
   data/prices.json (what it is going for, refreshed by the daily job) and
   data/coming.json (bought, but not photographed yet). */
const RATE = 3.64;
const RAW = 'https://raw.githubusercontent.com/PreLabHomework/Al-majmou3a/main/data/prices.json';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const enc = encodeURIComponent;

const GRADER = {
  PSA: { name: 'PSA', url: n => `https://www.psacard.com/cert/${n}` },
  CGC: { name: 'CGC', url: n => `https://www.cgccards.com/certlookup/${n}/` },
  BGS: { name: 'Beckett', url: () => 'https://www.beckett.com/grading/card-lookup', paste: 1 },
  SGC: { name: 'SGC', url: () => 'https://gosgc.com/cert-code-lookup', paste: 1 },
  TAG: { name: 'TAG', url: n => `https://my.taggrading.com/card/${n}` },
  AGS: { name: 'AGS', url: n => `https://www.google.com/search?q=${enc('AGS graded card ' + n)}` },
  CN: { name: 'Z Rating', url: () => 'https://www.zz-card.com/query.html', paste: 1 }
};
const LANG = { EN: 'English', JP: 'Japanese', CN: 'Chinese', KR: 'Korean' };
const NEED = {
  blur: 'The photo came out blurry, so the number cannot be read. A sharper close-up will fix it.',
  back: 'On this older CGC label the number is printed on the back. A photo of the back will fix it.',
  vertical: 'The number is printed sideways in very small type. A close-up photo will fix it.'
};
const GROUPS = [['all', 'All'], ['PSA', 'PSA'], ['CGC', 'CGC'], ['CN', 'Z Rating'], ['BGS', 'Beckett'], ['other', 'Others']];

const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
let cur = store.get('slabcur') === 'USD' ? 'USD' : 'QAR';
let slabs = [], coming = [], prices = {}, list = [], now = null, stage = null, group = 'all', tab = 'here', cameFrom = null;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const price = s => prices[s.id] || (s.usd ? s : undefined);
const own = () => tab === 'here' ? slabs : coming;
function money(usd) {
  const v = cur === 'QAR' ? usd * RATE : usd;
  return `${cur === 'QAR' ? 'QAR ' : '$'}${v.toLocaleString('en-US', v < 100 && cur === 'USD' ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 })}`;
}
const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const gradeNum = s => parseFloat(s.grade) + (s.grade.includes('\u2605') ? 0.2 : 0) + (s.word === 'Pristine' ? 0.1 : 0);
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');

/* Change against the newest price that is at least a week old, or the first one. */
function change(p) {
  if (!p || !p.h || p.h.length < 2) return null;
  const end = p.h[p.h.length - 1], cut = new Date(new Date(end[0]) - 7 * 864e5).toISOString().slice(0, 10);
  const from = [...p.h].reverse().find(x => x[0] <= cut) || p.h[0];
  const pct = (end[1] - from[1]) / from[1] * 100;
  return Math.abs(pct) < 0.5 ? null : { pct, since: from[0] };
}

function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); }
async function copy(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { /* older webviews */ }
  const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove(); return ok;
}

/* ---------- shelf ---------- */
function matching(all) {
  const q = plain($('q').value), words = $('q').value.toLowerCase().split(/\s+/).map(plain).filter(Boolean);
  return all.filter(s => (group === 'all' || (group === 'other' ? !['PSA', 'CGC', 'CN', 'BGS'].includes(s.grader) : s.grader === group))
    && (!q || (s.cert && plain(s.cert).includes(q)) || words.every(w => s.hay.includes(w))));
}
function filtered(all = slabs) {
  const out = matching(all);
  const val = s => price(s)?.usd ?? -1, by = $('sort').value;
  const cmp = { value: (a, b) => val(b) - val(a), grade: (a, b) => gradeNum(b) - gradeNum(a) || val(b) - val(a), name: (a, b) => a.name.localeCompare(b.name) || val(b) - val(a), new: (a, b) => b.year - a.year || val(b) - val(a), old: (a, b) => a.year - b.year || val(b) - val(a) }[by];
  return out.sort(cmp);
}
function hit(cert) {
  const q = plain($('q').value), i = q.length > 2 ? cert.toLowerCase().indexOf(q) : -1;
  return i < 0 ? esc(cert) : `${esc(cert.slice(0, i))}<mark>${esc(cert.slice(i, i + q.length))}</mark>${esc(cert.slice(i + q.length))}`;
}
function drawShelf() {
  list = filtered();
  $('grid').innerHTML = list.map((s, i) => {
    const p = price(s);
    return `<li><button class="item" type="button" data-id="${s.id}"${now === s ? ' aria-current="true"' : ''}>
<span class="stand"><img src="slabs/${s.id}-t.webp" alt="" width="340" height="557" ${i < 9 ? '' : 'loading="lazy" '}decoding="async"></span><span class="ledge"></span>
<span class="tag"><span class="no${s.cert ? '' : ' miss'}">${s.cert ? hit(s.cert) : 'Number needed'}</span><span class="nm">${esc(s.name)}</span><span class="gv">${GRADER[s.grader].name} ${s.grade}</span>${p ? `<span class="pv">${money(p.usd)}</span>` : ''}${s.paid ? `<span class="gv">Paid ${money(s.paid)}</span>` : ''}</span></button></li>`;
  }).join('');
  const q = $('q').value.trim(), soon = filtered(coming), here = tab === 'here', shown = here ? list : soon, other = here ? soon : list;
  drawComing(soon);
  $('grid').hidden = !here; $('coming').hidden = here || !soon.length;
  $('tabs').innerHTML = [['here', 'Photographed', list], ['ebay', 'No photo yet', soon]].map(([k, n, a]) => `<button type="button" data-t="${k}" aria-pressed="${k === tab}">${n}<i>${a.length}</i></button>`).join('');
  $('none').hidden = shown.length > 0;
  $('none').innerHTML = other.length ? `Nothing here, but <button type="button" data-t="${here ? 'ebay' : 'here'}">${other.length} under ${here ? 'No photo yet' : 'Photographed'}</button>.`
    : q ? `Nothing matches "${esc(q)}". Try the cert number, or a name like Charizard or Old Maid.` : 'None from this grader.';
  $('tally').hidden = !!q; $('shelfTitle').textContent = q ? `${list.length + soon.length} ${list.length + soon.length === 1 ? 'slab' : 'slabs'} found` : 'All slabs';
  where();
}
function drawTotals() {
  const every = [...slabs, ...coming], priced = every.filter(price), add = (a, f) => money(a.reduce((t, s) => t + f(s), 0));
  const paid = every.filter(s => s.paid), same = paid.filter(s => price(s)?.kind === 'sold');
  $('worthSum').textContent = add(priced, s => price(s).usd);
  $('tally').textContent = `${every.length} slabs, ${coming.length} of them not photographed yet. ${every.length - priced.length} have no price, so they are not in the estimated value.`
    + (paid.length ? ` The ${paid.length} with a known price paid cost ${add(paid, s => s.paid)}, with shipping where the order shows it. Of those, ${same.length} have sales in the same grade: they cost ${add(same, s => s.paid)} and now go for ${add(same, s => price(s).usd)}.` : '');
}
/* Paid for, but still on the way or not photographed. */
function drawComing(on) {
  const priced = on.filter(s => s.usd).length;
  const miss = on.filter(s => s.status === 'aramex').length, shot = on.filter(s => s.status === 'photo').length;
  $('comingNote').textContent = `${on.length - miss - shot} pending, still on the way. ${miss} at Aramex, waiting to be forwarded. ${shot ? `${shot} bought from a shop, needs a photo. ` : ''}${money(on.reduce((t, s) => t + s.paid, 0))} paid with shipping. ${priced ? `${priced} of them can be priced so far.` : 'No tracked sales for these yet.'}`;
  $('comingRows').innerHTML = on.map(s => `<tr><th scope="row"><b>${esc(s.name)}</b><em class="${s.status}">${{ aramex: 'At Aramex', photo: 'Needs a photo' }[s.status] || 'Pending'}</em><span>${esc([s.set + (s.number ? ` #${s.number.split('/')[0]}` : ''), s.year].filter(Boolean).join(', '))}</span><span>${GRADER[s.grader].name} ${s.grade}${s.cert ? `, ${hit(s.cert)}` : ''}</span></th><td>${money(s.paid)}<span>${s.shop ? 'From a shop' : day(s.paidOn)}</span></td><td>${s.usd ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${money(s.usd)}</a>${s.kind === 'sold' ? '' : `<span>${s.kind === 'raw' ? 'Ungraded card' : esc(s.basis)}</span>`}` : '<span>No price yet</span>'}</td></tr>`).join('');
}
function drawChips() {
  $('chips').innerHTML = GROUPS.map(([k, n]) => {
    const c = own().filter(s => k === 'all' || (k === 'other' ? !['PSA', 'CGC', 'CN', 'BGS'].includes(s.grader) : s.grader === k)).length;
    return `<button type="button" data-g="${k}" aria-pressed="${k === group}">${n}<i>${c}</i></button>`;
  }).join('');
}

/* ---------- placard ---------- */
function line(h) {
  if (h.length < 2) return '';
  const W = 600, H = 84, t0 = +new Date(h[0][0]), t1 = +new Date(h[h.length - 1][0]) || t0 + 1, v = h.map(x => x[1]);
  let lo = Math.min(...v), hi = Math.max(...v); if (hi - lo < hi * 0.04) { lo -= hi * 0.02; hi += hi * 0.02; }
  const pt = h.map(([d, y]) => [((+new Date(d) - t0) / (t1 - t0 || 1)) * W, H - 6 - (y - lo) / (hi - lo) * (H - 12)]);
  const end = pt[pt.length - 1];
  return `<svg class="line" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Price from ${day(h[0][0])} to ${day(h[h.length - 1][0])}, ${money(v[0])} to ${money(v[v.length - 1])}"><path vector-effect="non-scaling-stroke" d="M${pt.map(a => a.map(n => n.toFixed(1)).join(' ')).join('L')}"/><path vector-effect="non-scaling-stroke" stroke-width="8" d="M${end[0].toFixed(1)} ${end[1].toFixed(1)}h.01"/></svg>`;
}
/* The full title, written the way a buyer would type it into a search. */
function fullTitle(s) {
  const skip = s.variety && !/^label says/i.test(s.variety) ? s.variety : '';
  const lang = s.lang === 'EN' ? '' : LANG[s.lang];
  return [s.year, 'Pokemon', lang, s.set.replace(/^Japanese /, ''), s.name, s.number && `#${s.number}`, skip, `${s.grader === 'CN' ? 'Z Rating' : s.grader} ${s.grade}`].filter(Boolean).join(' ');
}
const market = s => price(s)?.url || `https://www.pricecharting.com/search-products?type=prices&q=${enc(`pokemon ${s.name.replace(/\(.*?\)/g, '').trim()} ${s.number ? s.number.split('/')[0] : s.set}`)}`;
/* Paid beside the current price. The gap is only worked out when the price
   comes from sales in the same grade, otherwise it compares unlike things. */
function sums(s, p, c) {
  const gap = s.paid && p?.kind === 'sold' ? p.usd - s.paid : 0;
  const drift = c ? `<small class="${c.pct > 0 ? 'up' : 'down'}">${c.pct > 0 ? 'Up' : 'Down'} ${Math.abs(c.pct).toFixed(c.pct > -10 && c.pct < 10 ? 1 : 0)}% since ${day(c.since)}</small>` : '';
  return `<div class="sums">${s.paid ? `<p><span>Paid</span><b>${money(s.paid)}</b></p>` : ''}<p><span>${{ raw: 'Ungraded card goes for', near: 'Closest price' }[p?.kind] || 'Going for'}</span><b>${p ? money(p.usd) : 'No price yet'}</b>${drift}</p></div>
${Math.abs(gap) >= 1 ? `<p class="${gap > 0 ? 'up' : 'down'}">${money(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than he paid.</p>` : ''}
<p>${p ? `${esc(p.basis)}. Checked ${day(p.at)}.` : 'No sales are tracked for this one.'}</p>
${p?.kind === 'raw' && p.psa10 ? `<p>The same card in a PSA 10 sells for about ${money(p.psa10)}.</p>` : ''}
${s.paid ? `<p>${s.shop ? `Bought from a shop${s.got ? `, arrived ${day(s.got)}` : ''}. ${s.shop === 'all' ? 'Shipping included' : 'Shop price, without shipping'}.` : `Bought on eBay, ${day(s.paidOn)}, shipping included.`}${s.paidNote ? ` ${esc(s.paidNote)}.` : ''}</p>` : ''}${p ? line(p.h || []) : ''}`;
}
function drawPlacard() {
  const s = now, p = price(s), g = GRADER[s.grader], c = change(p);
  const from = [s.set + (s.number ? ` #${s.number}` : ''), s.year].join(', ');
  const rows = [['Set', s.set], ['Card number', s.number], ['Year', s.year], ['Language', LANG[s.lang]], ['Version', s.variety],
    ['Subgrades', s.sub && `Centering ${s.sub[0]}, corners ${s.sub[1]}, edges ${s.sub[2]}, surface ${s.sub[3]}`]].filter(r => r[1]);
  $('placard').innerHTML = `
<h1>${esc(s.name)}</h1><p class="from">${esc(from)}</p>
${s.cert ? `<div class="certline"><button class="cert" type="button" data-do="copy" style="--n:${s.cert.length}" aria-label="Copy cert number ${s.cert}">${s.cert}<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.500" y="8.500" width="11" height="11" rx="1.500"/><path d="M15.500 5.500v-1h-11v11h1"/></svg></button><p class="certhint">Cert number. Tap to copy.</p></div>`
    : `<div class="need"><strong>Cert number needed</strong>${NEED[s.need] || ''}</div>`}
<p class="graded"><b>${g.name} ${s.grade}</b><span>${esc(s.word)}</span></p>
<div class="acts">${s.cert && g.url ? `<a class="btn main" data-do="look" href="${g.url(s.cert)}" target="_blank" rel="noopener">${g.paste ? `Copy and open ${g.name}` : `Look it up at ${g.name}`}</a>` : ''}
<button class="btn" type="button" data-do="share">Share</button></div>
<div class="price"><p class="title">${esc(fullTitle(s))}</p>
${sums(s, p, c)}
<div class="acts"><a class="btn" href="${esc(market(s))}" target="_blank" rel="noopener">See prices</a><button class="btn" type="button" data-do="title">Copy title</button></div></div>
<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${cameFrom ? '<button class="back" type="button" data-do="back">Back to the shelf</button>' : ''}`;
}
function where() {
  if (!now) return; const i = list.indexOf(now);
  $('where').textContent = i < 0 ? `${list.length} slabs` : `${i + 1} of ${list.length}`;
}

/* ---------- choosing a slab ---------- */
async function pick(s, { dir = 1, push = true } = {}) {
  if (!s || s === now) return;
  document.querySelectorAll('.item[aria-current]').forEach(e => e.removeAttribute('aria-current'));
  document.querySelector(`.item[data-id="${s.id}"]`)?.setAttribute('aria-current', 'true');
  now = s; drawPlacard(); where();
  $('turn').hidden = !s.land; $('turn').setAttribute('aria-pressed', 'false'); $('turn').lastChild.textContent = 'Turn';
  $('view').setAttribute('aria-label', `${s.name}, ${GRADER[s.grader].name} ${s.grade}, in 3D. Drag to turn it.`);
  document.title = `${s.name} ${GRADER[s.grader].name} ${s.grade}, Al Majmoua`;
  if (push) history.replaceState(null, '', `#${s.id}`);
  if (stage) {
    try { await stage.show(s, dir); $('stage').classList.add('live'); $('flat').hidden = true; } catch { showFlat(); }
    const i = list.indexOf(s); stage.preload([list[i + 1], list[i - 1]]);
  } else showFlat();
}
function showFlat() { const f = $('flat'); f.src = `slabs/${now.id}-t.webp`; f.alt = `${now.name}, ${GRADER[now.grader].name} ${now.grade}`; f.hidden = false; }
function step(d) { const i = list.indexOf(now); if (list.length) pick(list[(i + d + list.length) % list.length], { dir: d }); }

/* ---------- wiring ---------- */
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('flip').onclick = () => stage ? stage.flip() : toast('Flipping needs 3D, which this browser has turned off.');
$('turn').onclick = e => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.lastChild.textContent = on ? 'Stand' : 'Turn'; stage?.turn(on); if (!stage) $('flat').style.rotate = on ? '90deg' : ''; };
$('stage').addEventListener('keydown', e => { if (e.target.id !== 'view') return; if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stage?.flip(); } });
const drawMoney = () => document.querySelectorAll('#cur button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === cur));
$('cur').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.c === cur) return; cur = b.dataset.c; store.set('slabcur', cur); drawMoney(); drawTotals(); drawPlacard(); drawShelf(); };
drawMoney();
$('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; group = b.dataset.g; drawChips(); drawShelf(); };
const swap = e => { const b = e.target.closest('[data-t]'); if (!b) return; tab = b.dataset.t; if (!matching(own()).length) group = 'all'; drawChips(); drawShelf(); };
$('tabs').onclick = swap; $('none').onclick = swap;
$('sort').onchange = drawShelf;
let typing; $('q').oninput = () => { clearTimeout(typing); typing = setTimeout(() => { drawShelf(); $('shelf').scrollIntoView({ block: 'start' }); }, 110); };
$('q').onkeydown = e => { if (e.key === 'Enter') { clearTimeout(typing); drawShelf(); e.target.blur(); if (list.length === 1) openFrom(list[0]); } };
function openFrom(s) { cameFrom = window.scrollY; now = now === s ? null : now; pick(s); window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); $('placard').focus({ preventScroll: true }); }
$('grid').onclick = e => { const b = e.target.closest('.item'); if (b) openFrom(slabs.find(s => s.id === b.dataset.id)); };
$('placard').onclick = async e => {
  const b = e.target.closest('[data-do]'); if (!b) return; const s = now;
  if (b.dataset.do === 'copy') toast(await copy(s.cert) ? `Copied ${s.cert}` : 'Copy is blocked here. Press and hold the number instead.');
  if (b.dataset.do === 'title') toast(await copy(fullTitle(s)) ? 'Title copied' : 'Copy is blocked here. Press and hold the title instead.');
  if (b.dataset.do === 'look') copy(s.cert).then(ok => ok && toast(GRADER[s.grader].paste ? 'Number copied. Paste it in the box.' : 'Number copied too, just in case.'));
  if (b.dataset.do === 'back') { window.scrollTo({ top: cameFrom, behavior: reduced ? 'auto' : 'smooth' }); }
  if (b.dataset.do === 'share') {
    const url = `${location.origin}${location.pathname}#${s.id}`, text = `${s.name}, ${GRADER[s.grader].name} ${s.grade}${s.cert ? `, cert ${s.cert}` : ''}`;
    if (navigator.share) navigator.share({ title: s.name, text, url }).catch(() => {}); else toast(await copy(`${text}\n${url}`) ? 'Link copied' : url);
  }
};
addEventListener('hashchange', () => { const s = slabs.find(x => x.id === location.hash.slice(1)); if (s) pick(s, { push: false }); });
/* The browser can take the graphics chip away at any time. Show the still picture
   at once, then quietly build the 3D view again on a fresh canvas. */
let losses = 0;
addEventListener('stagelost', () => {
  stage = null; $('stage').classList.remove('live'); const old = $('view'), c = old.cloneNode(); old.replaceWith(c); showFlat();
  if (++losses < 4) setTimeout(async () => { await build(); const s = now; now = null; pick(s, { push: false }); }, 1500);
});
async function build() {
  try {
    const [{ createStage }] = await Promise.all([import('./stage.js'), document.fonts.load('600 40px Alexandria'), document.fonts.load('40px Rakkas', '\u0627')]);
    stage = createStage($('view'), { reduced }); $('flip').hidden = false;
  } catch { stage = null; $('flip').hidden = true; }
}

async function json(u) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); return r.json(); }
async function start() {
  try { [slabs, prices] = await Promise.all([json('data/slabs.json'), json('data/prices.json')]); }
  catch { $('tally').textContent = 'The slab list did not load. Check the connection and pull down to refresh.'; return; }
  coming = await json('data/coming.json').catch(() => []);
  let stamp = prices.updated; prices = prices.slabs;
  for (const s of [...slabs, ...coming]) { s.graderName = GRADER[s.grader].name; s.hay = plain([s.name, s.set, s.number, s.variety, s.year, s.graderName, LANG[s.lang], s.word].filter(Boolean).join(' ')); }
  const paint = () => { drawTotals(); $('priced').textContent = `Prices last updated ${day(stamp)}. They are estimates from past sales, averaged where more than one source has the card, before shipping, at 3.64 riyals to the dollar.`; };
  paint(); drawChips(); drawShelf();
  const linked = slabs.find(s => s.id === location.hash.slice(1));
  const best = list.filter(s => s.need !== 'blur').slice(0, 14), first = linked || best[Math.floor(Date.now() / 864e5) % best.length];
  now = first; showFlat(); now = null;
  await build();
  pick(first, { push: false });
  /* The daily job commits prices without rebuilding the site, so ask the repo too. */
  json(RAW).then(d => { if (d.updated > stamp) { stamp = d.updated; prices = d.slabs; paint(); drawShelf(); drawPlacard(); } }).catch(() => {});
}
start();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
