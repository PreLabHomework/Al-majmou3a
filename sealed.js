/* Sealed boxes and loose cards. Data: data/sealed.json and data/singles.json. */
import { draw } from './boxes.js';
const RATE = 3.64, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const TYPES = { etb: 'ETBs', box: 'Booster boxes', set: 'Collections', blister: 'Blisters and packs' };
const groupOf = p => ({ pc: 'etb', chest: 'set', tin: 'set', deck: 'set', pack: 'blister' }[p.kind] || p.kind);
let cur = store.get('slabcur') === 'USD' ? 'USD' : 'QAR', view = '', group = 'all', data = { sealed: [], singles: [] }, info = {};

const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function money(usd) {
  const v = cur === 'QAR' ? usd * RATE : usd;
  return `${cur === 'QAR' ? 'QAR ' : '$'}${v.toLocaleString('en-US', v < 100 && cur === 'USD' ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 })}`;
}
const total = a => a.reduce((t, p) => t + (p.usd || 0) * p.qty, 0), count = a => a.reduce((t, p) => t + p.qty, 0);

function paidLine(p) {
  if (!p.paid) return '';
  const n = p.paid.length, sum = p.paid.reduce((a, b) => a + b, 0);
  return `<span class="gv">Paid ${money(sum / n)}${p.qty > 1 ? n < p.qty ? ` for ${n} of ${p.qty}` : ' each' : ''}</span>`;
}
function change(p) {
  if (!p.was || !p.usd) return ''; const pct = Math.round((p.now - p.was) / p.was * 100);
  return Math.abs(pct) < 3 ? '' : `<span class="mv ${pct > 0 ? 'up' : 'down'}">${pct > 0 ? 'Up' : 'Down'} ${Math.abs(pct)}% since August</span>`;
}
const card = p => p.img ? `<img src="${esc(p.img)}" alt="" width="245" height="342" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<span class="noimg">${esc(p.name)}</span>`;
function item(p) {
  const sealed = view === 'sealed', sub = sealed ? p.type + (p.note ? `, ${p.note}` : '') : [p.set, p.number && `#${p.number.split('/')[0]}`].filter(Boolean).join(' ');
  return `<li><a class="item" href="${esc(p.url)}" target="_blank" rel="noopener"><span class="stand">${p.qty > 1 ? `<span class="many">${p.qty}</span>` : ''}${sealed ? draw(p) : card(p)}</span><span class="ledge"></span>
<span class="tag"><span class="no">${esc(p.name)}</span><span class="nm">${esc(sub)}</span>${!sealed && p.finish ? `<span class="gv">${esc(p.finish)}</span>` : ''}${p.status ? `<em>${esc(p.status)}</em>` : ''}
${p.usd ? `<span class="pv">${money(p.usd)}${p.qty > 1 ? ' each' : ''}</span>` : '<span class="gv">No price yet</span>'}${p.usd && p.qty > 1 ? `<span class="gv">${money(p.usd * p.qty)} for ${p.qty}</span>` : ''}${change(p)}${paidLine(p)}</span></a></li>`;
}
function shelf() {
  const words = $('q').value.toLowerCase().split(/\s+/).map(plain).filter(Boolean), all = data[view], by = $('sort').value;
  const val = p => (p.usd || 0) * p.qty;
  const cmp = { value: (a, b) => val(b) - val(a), name: (a, b) => a.name.localeCompare(b.name) || val(b) - val(a), new: (a, b) => b.year - a.year || val(b) - val(a), old: (a, b) => a.year - b.year || val(b) - val(a) }[by];
  const on = all.filter(p => (view !== 'sealed' || group === 'all' || groupOf(p) === group) && words.every(w => p.hay.includes(w))).sort(cmp);
  $('grid').className = `row ${view}`; $('grid').innerHTML = on.map(item).join('');
  $('none').hidden = on.length > 0; $('none').textContent = `Nothing matches "${$('q').value.trim()}".`;
}
function head() {
  const all = data[view], sealed = view === 'sealed', un = all.filter(p => !p.usd);
  document.title = `${sealed ? 'Sealed' : 'Singles'}, Al Majmoua`; $('title').textContent = sealed ? 'Sealed' : 'Singles';
  document.querySelectorAll('.pages [data-v]').forEach(a => a.dataset.v === view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('worthSum').textContent = money(total(all));
  const etb = count(all.filter(p => groupOf(p) === 'etb'));
  $('tally').textContent = sealed ? `${count(all)} sealed items from ${new Set(all.map(p => p.name)).size} sets and collections, ${etb} of them Elite Trainer Boxes.`
    : `${count(all)} loose cards worth over $10. ${info.under} cheaper ones are left out, worth ${money(info.underUsd)} together.${un.length ? ` ${count(un)} have no price yet.` : ''}`;
  $('chips').hidden = !sealed;
  $('chips').innerHTML = [['all', 'All'], ...Object.entries(TYPES)].map(([k, n]) => `<button type="button" data-g="${k}" aria-pressed="${k === group}">${n}<i>${count(all.filter(p => k === 'all' || groupOf(p) === k))}</i></button>`).join('');
  $('priced').textContent = `Prices checked ${day(info.updated)}. ${sealed ? 'Averaged between Collectr and PriceCharting where both have it' : 'From Collectr, for near mint cards'}, before shipping, at 3.64 riyals to the dollar.`;
}
function show() { const v = location.hash === '#singles' ? 'singles' : 'sealed'; if (v !== view) { view = v; group = 'all'; $('q').value = ''; } head(); shelf(); }

const press = () => document.querySelectorAll('#cur button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === cur));
$('cur').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.c === cur) return; cur = b.dataset.c; store.set('slabcur', cur); press(); head(); shelf(); };
$('chips').onclick = e => { const b = e.target.closest('button'); if (b) { group = b.dataset.g; head(); shelf(); } };
$('sort').onchange = shelf; let typing; $('q').oninput = () => { clearTimeout(typing); typing = setTimeout(shelf, 110); };
/* A picture that will not load leaves a plain card with the name on it. */
$('grid').addEventListener('error', e => { if (e.target.tagName === 'IMG') { const s = document.createElement('span'); s.className = 'noimg'; s.textContent = e.target.closest('.item').querySelector('.no').textContent; e.target.replaceWith(s); } }, true);
document.querySelector('.pages').onclick = e => { const a = e.target.closest('[data-v]'); if (!a) return; e.preventDefault(); history.pushState(null, '', a.dataset.v === 'singles' ? '#singles' : location.pathname); show(); scrollTo(0, 0); };
addEventListener('hashchange', show); addEventListener('popstate', show);
press();
Promise.all(['sealed', 'singles'].map(f => fetch(`data/${f}.json`, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }))).then(([a, b]) => {
  data = { sealed: a.items, singles: b.items }; info = { updated: a.updated, under: b.under, underUsd: b.underUsd };
  data.sealed.forEach((p, i) => { p.id = i; p.hay = plain([p.name, p.type, p.note, p.year, p.kind === 'pc' || p.kind === 'etb' ? 'etb' : ''].join(' ')); });
  data.singles.forEach(p => { p.hay = plain([p.name, p.set, p.number, p.finish, p.year].join(' ')); });
  show();
}).catch(() => { $('tally').textContent = 'The list did not load. Check the connection and refresh.'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
