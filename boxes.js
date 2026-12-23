/* Sealed boxes drawn from scratch: a plain box in the set's colours with the
   set name on it. No product art, so nothing to download and nothing to expire. */
const X = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* main colour, accent colour, pattern */
const LOOK = {
  'Burning Shadows': ['#7a1f3d', '#f08a3c', 'rays'], 'Celestial Storm': ['#1f5f7a', '#8fd6d2', 'waves'], 'Detective Pikachu': ['#f0c02f', '#5a3a1c', 'dots'],
  'Hidden Fates': ['#3b2a63', '#e3b94f', 'stars'], 'Vivid Voltage': ['#f2b632', '#c4332b', 'bolts'], 'Shining Fates': ['#e9e2d2', '#c04a7a', 'stars'],
  'Battle Styles': ['#a3231f', '#2b1f1a', 'rays'], 'Chilling Reign': ['#cfe3ee', '#4a3f8c', 'shards'], 'Evolving Skies': ['#3f8fc4', '#f3e6b0', 'waves'],
  'Celebrations': ['#1f1f24', '#d9b45a', 'dots'], 'Fusion Strike': ['#8c1f4f', '#3ab5b0', 'shards'], 'Brilliant Stars': ['#f1ead9', '#c79a2e', 'stars'],
  'Astral Radiance': ['#2f7f78', '#f0d79a', 'rays'], 'Pokemon Go': ['#2d6fb8', '#f4f0e6', 'dots'], 'Silver Tempest': ['#aab4c2', '#2e3f66', 'waves'],
  'Crown Zenith': ['#a62b3c', '#ecc766', 'stars'], 'Scarlet & Violet': ['#b3282d', '#6b3fa0', 'shards'], 'Paldea Evolved': ['#e8893a', '#5b2f7c', 'bolts'],
  'Obsidian Flames': ['#2a2126', '#e8622c', 'shards'], '151': ['#f4efe4', '#b8292f', 'dots'], 'Paradox Rift': ['#6a4fb0', '#ee9b3d', 'bolts'],
  'Paldean Fates': ['#1f7a5c', '#f2dc8a', 'stars'], 'Temporal Forces': ['#2c8a96', '#e6d7f5', 'rays'], 'Twilight Masquerade': ['#4d7a3a', '#f0c25a', 'waves'],
  'Stellar Crown': ['#4d6fd0', '#f7d7e4', 'shards'], 'Surging Sparks': ['#f4cf3a', '#355fb5', 'bolts'], 'Prismatic Evolutions': ['#6f7fd6', '#fbd3e2', 'shards'],
  'Journey Together': ['#ead9b4', '#2f6b57', 'rays'], 'Destined Rivals': ['#23232b', '#d23b3b', 'rays'], 'Black Bolt': ['#1d2230', '#5cc3e6', 'bolts'],
  'White Flare': ['#f3eee6', '#e2572f', 'waves'], 'Mega Evolution': ['#d9772f', '#24333f', 'rays'], 'Phantasmal Flames': ['#22304f', '#5fb0f0', 'waves'],
  'Ascended Heroes': ['#c9a13f', '#54202a', 'stars'], 'Perfect Order': ['#4f8f4a', '#efe8c8', 'shards'], 'Chaos Rising': ['#285a8c', '#ef7a8a', 'waves'],
  'Pitch Black': ['#18161f', '#8f5bd0', 'dots'], 'Delta Reign': ['#1f7f55', '#e2b33c', 'shards'], '30th Celebration': ['#f2c531', '#b3222e', 'dots'],
  'Evolutions': ['#cf4a2a', '#f3d271', 'rays'], 'Reshiram & Charizard GX': ['#e07a2c', '#fbf3e2', 'waves'], 'Mega Charizard X ex': ['#20222e', '#3f8fe0', 'shards'],
  'First Partner': ['#7fb77a', '#f3ead2', 'dots'], 'World Championships 2025': ['#1e3f7d', '#e6c15a', 'rays'], "Team Rocket's Moltres ex": ['#1c1a20', '#e25a2b', 'waves'], 'Paldea Partners': ['#c2402c', '#f3d9a8', 'waves']
};
const mix = (hex, k) => { /* k below 1 darkens, above 1 lightens */
  const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k <= 1 ? v * k : v + (255 - v) * (k - 1))));
  return `rgb(${f(n >> 16)} ${f(n >> 8 & 255)} ${f(n & 255)})`;
};
const light = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * 0.3 + (n >> 8 & 255) * 0.59 + (n & 255) * 0.11 > 150; };

function pattern(kind, w, h, seed) {
  const cx = w * (0.3 + (seed % 5) * 0.1), cy = h * 0.92; let d = '';
  if (kind === 'rays') for (let i = 0; i < 9; i++) { const a = Math.PI * (1.02 + i * 0.12), b = a + 0.17; d += `M${cx} ${cy}L${cx + Math.cos(a) * 260} ${cy + Math.sin(a) * 260}L${cx + Math.cos(b) * 260} ${cy + Math.sin(b) * 260}Z`; }
  if (kind === 'waves') for (let i = 0; i < 4; i++) { const y = h * (0.62 + i * 0.13), t = h * 0.055; d += `M0 ${y}q${w / 4} ${-h * 0.16} ${w / 2} 0t${w / 2} 0v${t}q${-w / 4} ${h * 0.16} ${-w / 2} 0t${-w / 2} 0Z`; }
  if (kind === 'shards') for (let i = 0; i < 7; i++) { const x = w * ((i * 0.37 + seed * 0.13) % 1), s = 14 + (i * 7 + seed) % 22, y = h * (0.55 + ((i * 0.29) % 0.42)); d += `M${x} ${y - s}L${x + s * 0.5} ${y}L${x} ${y + s}L${x - s * 0.5} ${y}Z`; }
  if (kind === 'bolts') for (let i = 0; i < 4; i++) { const x = w * (0.08 + i * 0.27), y = h * (0.52 + (i % 2) * 0.1); d += `M${x + 14} ${y}L${x} ${y + 26}h10L${x + 2} ${y + 50}L${x + 24} ${y + 18}h-10L${x + 26} ${y}Z`; }
  if (kind === 'dots') for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const r = 1.6 + j * 1.5, x = w * (i + (j % 2) / 2) / 8, y = h * (0.6 + j * 0.12); d += `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`; }
  if (kind === 'stars') for (let i = 0; i < 8; i++) { const x = w * ((i * 0.31 + seed * 0.17) % 1), y = h * (0.54 + ((i * 0.23) % 0.44)), r = 5 + (i * 5 + seed) % 11, k = r * 0.24; d += `M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z`; }
  return d.replace(/\d+\.\d{2,}/g, n => (+n).toFixed(1));
}

/* Break the name into lines and pick the biggest type that fits. */
function title(name, w, max, room) {
  const words = name.split(' '); let best = null;
  for (let n = 1; n <= Math.min(4, words.length); n++) {
    const lines = []; let left = words.slice(), goal = name.length / n;
    for (let i = 0; i < n; i++) { let l = left.shift() || ''; while (left.length > n - i - 1 && (i === n - 1 || (l + ' ' + left[0]).length <= goal + 2)) l += ' ' + left.shift(); lines.push(l); }
    const size = Math.min(max, w / (Math.max(...lines.map(l => l.length)) * 0.64), room / (n * 1.08));
    if (!best || size > best.size) best = { lines, size };
  }
  return best;
}
const SIZE = { box: [132, 80, 34], etb: [122, 104, 34], pc: [122, 104, 34], set: [148, 98, 20], chest: [128, 86, 30], tin: [92, 112, 24], deck: [118, 72, 40], blister: [104, 146, 5], pack: [80, 136, 4] };

export function draw(p) {
  const [main, second, kind] = LOOK[p.look || p.name] || ['#cdbb9b', '#8a1538', 'dots'], [w, h, d] = SIZE[p.kind], seed = p.name.length + (p.note || '').length;
  const up = d * 0.5, x0 = (200 - w - d) / 2, y0 = 196 - h, id = `b${p.id}`, soft = p.kind === 'blister' || p.kind === 'pack', r = p.kind === 'chest' || p.kind === 'tin' ? 11 : 1.5;
  const ink = light(main) ? '#2b1f1a' : '#fffaf0', many = Math.min(p.qty - 1, 2);
  const body = (o, front) => {
    const x = x0 + o * 7, y = y0 - o * 9, c = o ? mix(main, 0.86 - o * 0.08) : main;
    if (r > 5) return `<rect x="${x + d * 0.35}" y="${y - up * 0.55}" width="${w}" height="${h}" rx="${r}" fill="${mix(main, 0.62)}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
    return `<path d="M${x} ${y}l${d} ${-up}h${w}l${-d} ${up}Z" fill="${mix(main, o ? 1.02 : 1.22)}"/><path d="M${x + w} ${y}l${d} ${-up}v${h}l${-d} ${up}Z" fill="${mix(main, 0.62)}"/>${front || o ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>` : ''}`;
  };
  const strip = p.kind === 'pc' ? 19 : 0;
  const top = p.kind === 'blister' ? 24 : p.kind === 'pack' ? 16 : 9, room = p.kind === 'chest' ? h * 0.34 : p.kind === 'blister' ? 46 : p.kind === 'pack' ? 60 : (h - strip) * 0.5;
  const t = title(p.box || p.name, w - 14, p.kind === 'pack' ? 17 : 25, room);
  const words = t.lines.map((l, i) => `<text x="${w / 2}" y="${(top + t.size * (0.84 + i * 1.06)).toFixed(1)}" text-anchor="middle" font-size="${t.size.toFixed(1)}" font-weight="700" letter-spacing="-.02em" fill="${ink}">${X(l)}</text>`).join('');
  const low = (top + t.size * (0.84 + (t.lines.length - 1) * 1.06) + 6).toFixed(1);
  let face = '', back = ''; for (let o = many; o > 0; o--) back += body(o, true);
  if (p.kind === 'blister') {
    /* a hanging card with booster packs behind plastic */
    const n = p.packs || 3, pw = Math.min(30, (w - 14) / n - 3), sx = (w - n * (pw + 3) + 3) / 2;
    face += `<path d="M${w / 2 - 11} 8h22a4 4 0 0 1 0 8h-22a4 4 0 0 1 0-8Z" fill="#fff"/>`;
    for (let i = 0; i < n; i++) face += `<g transform="translate(${sx + i * (pw + 3)} ${h - 68})"><rect width="${pw}" height="58" rx="1.500" fill="${mix(main, 0.72)}"/><path d="M0 5h${pw}M0 53h${pw}" stroke="${ink}" stroke-opacity=".35"/><path d="M${pw / 2} 17l${pw * 0.28} 12l${-pw * 0.28} 12l${-pw * 0.28} -12Z" fill="${second}"/></g>`;
    face += `<rect x="4" y="${h - 73}" width="${w - 8}" height="68" rx="3" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-opacity=".55"/>`;
  } else face += `<path d="${pattern(kind, w, h - strip, seed)}" fill="${second}" clip-path="url(#${id}p)"/>`;
  if (p.kind === 'pack') face += `<path d="M0 9h${w}M0 ${h - 9}h${w}" stroke="${ink}" stroke-opacity=".5"/><path d="M0 0l4 4l4 -4${'l4 4l4 -4'.repeat(9)}V0Z" fill="${mix(main, 0.8)}"/>`;
  if (p.kind === 'chest') face += `<path d="M${w / 2 - 22} 1c0-20 44-20 44 0" fill="none" stroke="${mix(main, 0.55)}" stroke-width="5"/><rect x="${w / 2 - 8}" y="${h * 0.44}" width="16" height="15" rx="3" fill="${mix(second, 1.2)}"/><path d="M0 ${h * 0.46}h${w}" stroke="${mix(main, 0.6)}" stroke-width="1.500"/>`;
  if (strip) face += `<rect y="${h - strip}" width="${w}" height="${strip}" fill="#8a1538"/><text x="${w / 2}" y="${h - 6}" text-anchor="middle" font-size="10" font-weight="500" fill="#fff">Pokemon Center</text>`;
  return `<svg viewBox="0 24 200 176" aria-hidden="true"><defs><clipPath id="${id}"><rect width="${w}" height="${h - strip}" rx="${r}"/></clipPath><clipPath id="${id}p"><path d="M0 ${low}h${w}V${h - strip - (r > 5 ? 11 : 0)}H0Z"/></clipPath></defs>${back}${soft ? '' : body(0, false)}<g transform="translate(${x0} ${y0})"><rect width="${w}" height="${h}" rx="${r}" fill="${main}"/>${face}${words}<path d="M0 0h${w * 0.42}L${w * 0.2} ${h}H0Z" fill="#fff" fill-opacity=".07" clip-path="url(#${id})"/></g></svg>`;
}
