/* The display case: one slab on a stone plinth inside a plaster niche, with
   sunlight coming through a carved screen. Units are card widths. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Shape, Path, ExtrudeGeometry, ShapeGeometry,
  PlaneGeometry, BoxGeometry, MeshBasicMaterial, MeshStandardMaterial, MeshPhysicalMaterial, SpotLight,
  HemisphereLight, CanvasTexture, TextureLoader, PMREMGenerator, Color, SRGBColorSpace, RepeatWrapping,
  AdditiveBlending, PCFShadowMap, NeutralToneMapping, BackSide, DoubleSide
} from './vendor/three.min.js';

const CASE_W = 1.36, CASE_H = 2.23, CASE_D = 0.15, TOP = 0.62, WELL = 1.46;
const LABEL_W = { PSA: 1.17, CGC: 1.07, CN: 1.10, BGS: 1.0, SGC: 1.12, TAG: 1.12, AGS: 1.1 };

function rounded(w, h, r, Kind = Shape) {
  const s = new Kind(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

/* A flat rounded picture whose texture coordinates run 0..1 across it. */
function plate(w, h, r) {
  const g = new ShapeGeometry(rounded(w, h, r), 6), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

/* Eight-point star and cross lattice, the pattern cut into Gulf plaster screens. */
function star(c, x, y, r, inner) {
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = Math.PI / 8 * i - Math.PI / 2, q = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
}
function lattice(size, cells, draw) {
  const el = document.createElement('canvas'); el.width = el.height = size;
  const c = el.getContext('2d'), s = size / cells;
  draw(c, s, size, cells); return el;
}

/* Blur a finished layer once. Blurring shape by shape froze the page for seconds. */
function soften(c, size, blur, draw) {
  const el = document.createElement('canvas'); el.width = el.height = size;
  draw(el.getContext('2d')); c.filter = `blur(${blur}px)`; c.drawImage(el, 0, 0); c.filter = 'none';
}

function screenMask() {
  /* Light passes where the canvas is bright. The floor value is the sky light
     that would fill the room anyway, so nothing ever falls to black. */
  return lattice(2048, 15, (c, s, size, n) => {
    c.fillStyle = '#8f887d'; c.fillRect(0, 0, size, size);
    soften(c, size, 3, c => {
      c.fillStyle = '#fff';
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        star(c, i * s, j * s, s * 0.45, 0.74); c.fill();
        const x = (i + 0.5) * s, y = (j + 0.5) * s, k = s * 0.2;
        c.beginPath(); c.moveTo(x, y - k); c.lineTo(x + k, y); c.lineTo(x, y + k); c.lineTo(x - k, y); c.closePath(); c.fill();
      }
    });
  });
}
function carving() {
  return lattice(1024, 6, (c, s, size, n) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, size, size);
    for (const [w, a, b] of [[s * 0.09, 0.5, 5], [s * 0.045, 0.9, 2]]) soften(c, size, b, c => {
      c.lineJoin = 'round'; c.strokeStyle = '#000'; c.lineWidth = w; c.globalAlpha = a;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        star(c, i * s, j * s, s * 0.5, 0.7654); c.stroke();
        star(c, i * s, j * s, s * 0.24, 0.7654); c.stroke();
      }
    });
  });
}

function streaks() {
  const el = document.createElement('canvas'); el.width = 1024; el.height = 512;
  const c = el.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512);
  for (const [x, w, v] of [[700, 62, 0.26], [790, 14, 0.2], [880, 34, 0.12]]) {
    c.save(); c.transform(1, 0, -0.2, 1, x + 51, 0);
    const g = c.createLinearGradient(-w, 0, w, 0), k = a => `rgba(255,252,244,${a})`;
    g.addColorStop(0, k(0)); g.addColorStop(0.25, k(v)); g.addColorStop(0.8, k(v * 0.75)); g.addColorStop(1, k(0));
    c.fillStyle = g; c.fillRect(-w, 0, w * 2, 512); c.restore();
  }
  return el;
}

function backPlate(slab, renderer) {
  const el = document.createElement('canvas'); el.width = 768; el.height = Math.round(768 * CASE_H / CASE_W);
  const c = el.getContext('2d'), W = el.width, H = el.height;
  c.fillStyle = '#f3eadb'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#d9c7a6'; c.lineWidth = 2.5; c.lineJoin = 'round';
  const s = W / 6;
  c.save(); c.beginPath(); c.rect(0, H * 0.5, W, H * 0.5); c.clip();
  for (let j = 0; j < 14; j++) for (let i = 0; i <= 6; i++) { star(c, i * s, j * s, s * 0.5, 0.7654); c.stroke(); }
  c.restore();
  c.textAlign = 'center'; c.fillStyle = '#8a1538'; c.font = '118px Rakkas';
  c.fillText('\u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629', W / 2, H * 0.17);
  const fit = (t, y, size, weight, color) => {
    c.fillStyle = color; let z = size;
    do { c.font = `${weight} ${z}px Alexandria`; z -= 2; } while (c.measureText(t).width > W * 0.82 && z > 18);
    c.fillText(t, W / 2, y);
  };
  fit(slab.cert || 'Number not read yet', H * 0.29, 92, 600, '#2b1f1a');
  fit(`${slab.graderName} ${slab.grade}`, H * 0.35, 44, 500, '#2b1f1a');
  fit(slab.name, H * 0.4, 38, 400, '#6d5736');
  const t = new CanvasTexture(el); t.colorSpace = SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

export function createStage(canvas, { reduced = false } = {}) {
  /* Never ask for the fast graphics chip: on laptops with two, switching to it
     blanks the whole screen for a second or two. The canvas is see-through, so
     if a frame is ever missing the plaster colour behind it shows, not black. */
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(); scene.background = new Color('#f1ece3');
  const camera = new PerspectiveCamera(24, 1, 0.1, 60);

  /* Reflections for the plastic: a pale room with three bright openings. */
  {
    const room = new Scene(), pm = new PMREMGenerator(renderer);
    room.add(new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: '#57504a', side: BackSide })));
    for (const [x, y, z, w, h, v] of [[-6, 3, 8, 1.5, 9, 9], [-3.4, 3, 8.4, 0.7, 9, 6], [7, 5, 6, 2.2, 5, 4], [0, 9, 0, 8, 8, 2]]) {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(v, v, v * 0.95), side: DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    }
    scene.userData.env = pm.fromScene(room, 0.02).texture; pm.dispose();
  }

  /* Room */
  const plaster = new MeshStandardMaterial({ color: '#faf8f4', roughness: 0.95 });
  const carve = new CanvasTexture(carving()); carve.wrapS = carve.wrapT = RepeatWrapping; carve.repeat.set(0.33, 0.33);
  const carved = new MeshStandardMaterial({ color: '#fbf9f5', roughness: 0.92, bumpMap: carve, bumpScale: 9 });
  const niche = new Shape(); const nw = 1.72, spring = 1.35, apex = 2.62, floor = -1.75;
  const wall = new Shape(); wall.moveTo(-14, -8); wall.lineTo(14, -8); wall.lineTo(14, 9); wall.lineTo(-14, 9); wall.closePath();
  const hole = new Path(); hole.moveTo(-nw, floor); hole.lineTo(-nw, spring);
  hole.bezierCurveTo(-nw, spring + 0.75, -0.62, apex - 0.32, 0, apex);
  hole.bezierCurveTo(0.62, apex - 0.32, nw, spring + 0.75, nw, spring); hole.lineTo(nw, floor); hole.closePath();
  wall.holes.push(hole);
  const front = new Mesh(new ExtrudeGeometry(wall, { depth: 1.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 40 }), [carved, plaster]);
  front.position.z = -1.35; front.castShadow = front.receiveShadow = true; scene.add(front);
  const back = new Mesh(new PlaneGeometry(6, 8), plaster); back.position.z = -1.3; back.receiveShadow = true; scene.add(back);
  const stone = new MeshStandardMaterial({ color: '#efe7d9', roughness: 0.75 });
  const slabTop = -CASE_H / 2 - 0.012;
  const plinth = new Mesh(new ExtrudeGeometry(rounded(3.0, 1.5, 0.04), { depth: 0.2, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 3 }), stone);
  plinth.rotation.x = Math.PI / 2; plinth.position.set(0, slabTop - 0.018, -0.42); plinth.castShadow = plinth.receiveShadow = true; scene.add(plinth);
  const base = new Mesh(new BoxGeometry(2.7, 2, 1.3), stone); base.position.set(0, slabTop - 1.23, -0.45); base.receiveShadow = true; scene.add(base);

  scene.add(new HemisphereLight('#ffffff', '#f3ebdd', 2.2));
  const sun = new SpotLight('#fffcf5', 3.2, 0, 0.42, 0.3, 0);
  const mask = new CanvasTexture(screenMask()); mask.colorSpace = SRGBColorSpace; sun.map = mask;
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 16;
  sun.target.position.set(0, 0.15, -1); sun.position.set(-2.5, 3.4, 6.6); scene.add(sun, sun.target);

  /* Slab */
  const rig = new Group(), body = new Group(); rig.add(body); scene.add(rig);
  const env = scene.userData.env;
  const ring = rounded(CASE_W, CASE_H, 0.055); ring.holes.push(rounded(CASE_W - 0.085, CASE_H - 0.085, 0.04, Path));
  const rimMat = new MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.62, roughness: 0.1, envMap: env, envMapIntensity: 0.8 });
  const rim = new Mesh(new ExtrudeGeometry(ring, { depth: CASE_D - 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 3 }), rimMat);
  rim.position.z = -CASE_D / 2 + 0.015; body.add(rim);
  const lineMat = new MeshBasicMaterial({ color: '#9c8c74', transparent: true, opacity: 0.55, toneMapped: false });
  for (const [a, b, c, d, z] of [[CASE_W, CASE_H, 0.055, 0.012, CASE_D / 2 + 0.001], [CASE_W - 0.1, CASE_H - 0.1, 0.04, 0.007, CASE_D / 2 - 0.02]]) {
    const e = rounded(a, b, c); e.holes.push(rounded(a - d, b - d, c, Path));
    const l = new Mesh(new ShapeGeometry(e, 6), lineMat); l.position.z = z; body.add(l);
    const k = l.clone(); k.position.z = -z; k.rotation.y = Math.PI; body.add(k);
  }
  const sheet = new Mesh(plate(CASE_W - 0.08, CASE_H - 0.08, 0.04), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.62, toneMapped: false }));
  sheet.position.z = -0.03; body.add(sheet);
  const caster = new Mesh(new BoxGeometry(CASE_W, CASE_H, CASE_D), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  caster.castShadow = true; body.add(caster);
  const cardMat = new MeshBasicMaterial({ toneMapped: false, transparent: true });
  const labelMat = new MeshBasicMaterial({ toneMapped: false, transparent: true });
  const card = new Mesh(new PlaneGeometry(1, 1), cardMat), label = new Mesh(new PlaneGeometry(1, 1), labelMat);
  card.position.z = 0.012; label.position.z = 0.012; body.add(card, label);
  const shadeMat = new MeshBasicMaterial({ color: '#5b4a38', transparent: true, opacity: 0.28, toneMapped: false });
  const shade = new Mesh(new PlaneGeometry(1, 1), shadeMat); shade.position.z = 0.002; body.add(shade);
  const backMat = new MeshBasicMaterial({ toneMapped: false });
  const rear = new Mesh(plate(CASE_W - 0.09, CASE_H - 0.09, 0.04), backMat); rear.rotation.y = Math.PI; rear.position.z = -0.045; body.add(rear);
  /* Glass is only its reflections: streaks of window light, added on top of the
     picture, that slide across as the slab turns. */
  const glare = new CanvasTexture(streaks()); glare.wrapS = RepeatWrapping; glare.repeat.x = 0.5; glare.colorSpace = SRGBColorSpace;
  const glassMat = new MeshBasicMaterial({ map: glare, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  for (const side of [0, Math.PI]) {
    const g = new Mesh(plate(CASE_W - 0.02, CASE_H - 0.02, 0.05), glassMat);
    g.rotation.y = side; g.position.z = side ? -CASE_D / 2 : CASE_D / 2; g.renderOrder = 5; body.add(g);
  }

  const loader = new TextureLoader(), cache = new Map();
  function tex(url) {
    if (!cache.has(url)) {
      const p = loader.loadAsync(url).then(t => { t.colorSpace = SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; });
      cache.set(url, p); p.catch(() => cache.delete(url));
      if (cache.size > 14) { const [k, old] = cache.entries().next().value; cache.delete(k); old.then(t => { if (t !== cardMat.map && t !== labelMat.map) t.dispose(); }).catch(() => {}); }
    }
    return cache.get(url);
  }
  const load = s => Promise.all([tex(`slabs/${s.id}-c.webp`), tex(`slabs/${s.id}-l.webp`)]);

  function dress(s, [c, l]) {
    cardMat.map = c; labelMat.map = l; cardMat.needsUpdate = labelMat.needsUpdate = true;
    const lw = LABEL_W[s.grader] || 1.1, lh = lw * s.lh, top = CASE_H / 2;
    for (const [m, g] of [[card, plate(1, s.h, 0.045)], [label, plate(lw, lh, 0.012)], [shade, plate(1.02, s.h + 0.02, 0.05)]]) { m.geometry.dispose(); m.geometry = g; }
    card.position.y = top - TOP - WELL / 2;
    shade.position.y = card.position.y - 0.012;
    label.position.y = top - ((TOP - 0.03 - lh) / 2 + 0.035) - lh / 2;
    if (backMat.map) backMat.map.dispose();
    backMat.map = backPlate(s, renderer); backMat.needsUpdate = true;
  }

  /* Motion */
  const m = { yaw: -0.35, pitch: 0, roll: 0, vy: 0, lift: 0, home: 0, rollTo: 0, drag: false, spin: null, dist: 9, distTo: 9 };
  let current = null, ticket = 0, w = 1, h = 1, visible = true, raf = 0, last = 0, clock = 0, idle = 0, dead = false, pose = '';

  function frameFor(roll) {
    const need = roll ? CASE_H : CASE_W, a = w / h, t = Math.tan(camera.fov * Math.PI / 360);
    return Math.max((a > 1 ? 3.7 : 3.02) / 2 / t, (need + (a < 0.8 ? 0.34 : 0.9)) / 2 / t / a) + 0.1;
  }
  function resize() {
    const r = canvas.getBoundingClientRect(); if (!r.width || dead || (Math.abs(r.width - w) < 1 && Math.abs(r.height - h) < 1)) return;
    w = r.width; h = r.height; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    m.distTo = frameFor(m.rollTo); if (!current) m.dist = m.distTo;
    renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); /* resizing wipes the canvas, so refill it at once */
    wake();
  }
  new ResizeObserver(resize).observe(canvas);

  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function step(now) {
    raf = 0; if (dead) return;
    const busy = m.drag || m.spin || Math.abs(m.vy) > 0.05 || Math.abs(m.roll - m.rollTo) > 0.003 || Math.abs(m.dist - m.distTo) > 0.003;
    if (!busy && now - last < 30) { raf = requestAnimationFrame(step); return; } /* the gentle sway needs only 30 frames a second */
    const gap = (now - last) / 1000 || 0.016, dt = Math.min(0.05, gap); last = now; idle = busy ? 0 : idle + Math.min(1, gap);
    const calm = Math.max(0, Math.min(1, (14 - idle) / 4)); /* the sway settles after a while, then drawing stops */
    clock += dt;
    if (m.spin) {
      const k = m.spin; k.t = Math.min(1, k.t + dt / 0.62);
      const e = ease(k.t); m.yaw = k.from + (k.off + k.home - k.from) * e - (e >= 0.5 ? k.off : 0);
      if (!k.done && e >= 0.5) { k.done = true; k.swap(); }
      m.lift = Math.sin(k.t * Math.PI) * 0.1;
      if (k.t >= 1) { m.yaw = k.home; m.home = k.home; m.spin = null; m.vy = 0; }
    } else if (!m.drag) {
      m.yaw += m.vy * dt; m.vy *= Math.exp(-3.2 * dt);
      if (Math.abs(m.vy) < 2.2) m.home = Math.round((m.yaw + m.vy * 0.2) / Math.PI) * Math.PI;
      const sway = reduced ? 0 : Math.sin(clock * 0.55) * 0.13 * calm;
      m.yaw += (m.home + sway - m.yaw) * (1 - Math.exp(-(Math.abs(m.vy) < 2.2 ? 3.4 : 0) * dt));
      m.pitch += (0 - m.pitch) * (1 - Math.exp(-4 * dt)); m.lift += (0 - m.lift) * (1 - Math.exp(-6 * dt));
    }
    m.roll += (m.rollTo - m.roll) * (1 - Math.exp(-7 * dt)); m.dist += (m.distTo - m.dist) * (1 - Math.exp(-6 * dt));
    const lie = Math.abs(Math.sin(m.roll)); /* resting height when lying on its side */
    rig.position.y = m.lift + lie * (CASE_W - CASE_H) / 2; rig.rotation.set(m.pitch, m.yaw, 0); body.rotation.z = m.roll;
    glare.offset.x = -Math.sin(m.yaw) * 0.55 + m.pitch * 0.15;
    const p = `${m.yaw.toFixed(3)} ${m.pitch.toFixed(3)} ${m.roll.toFixed(3)} ${m.lift.toFixed(3)}`;
    if (p !== pose) { pose = p; renderer.shadowMap.needsUpdate = true; }
    camera.position.set(0, 0.16, m.dist); camera.lookAt(0, -0.04 - lie * 0.2, 0);
    renderer.render(scene, camera);
    if (visible && !((reduced || calm === 0) && !m.drag && !m.spin && Math.abs(m.vy) < 0.01 && Math.abs(m.yaw - m.home) < 0.002 && Math.abs(m.roll - m.rollTo) < 0.002 && Math.abs(m.dist - m.distTo) < 0.002)) raf = requestAnimationFrame(step);
  }
  function wake() { idle = 0; if (!raf && visible && !dead) { last = performance.now(); raf = requestAnimationFrame(step); } }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; if (visible) wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) wake(); });

  let px = 0, py = 0, pt = 0;
  canvas.addEventListener('pointerdown', e => { if (m.spin) return; m.drag = true; m.vy = 0; px = e.clientX; py = e.clientY; pt = e.timeStamp; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', e => {
    if (!m.drag) return; const k = 4.6 / Math.min(w, 620), dx = (e.clientX - px) * k, dy = (e.clientY - py) * k, d = Math.max(8, e.timeStamp - pt) / 1000;
    m.yaw += dx; m.vy = m.vy * 0.6 + dx / d * 0.4; m.pitch = Math.max(-0.45, Math.min(0.45, m.pitch + dy * 0.6)); m.lift += (0.05 - m.lift) * 0.2;
    px = e.clientX; py = e.clientY; pt = e.timeStamp;
  });
  const drop = () => { m.drag = false; if (reduced) m.vy = 0; m.vy = Math.max(-14, Math.min(14, m.vy)); wake(); };
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('webglcontextlost', () => { if (dead) return; dead = true; cancelAnimationFrame(raf); canvas.dispatchEvent(new CustomEvent('stagelost', { bubbles: true })); });

  return {
    async show(s, dir = 1) {
      const mine = ++ticket, maps = await load(s); if (mine !== ticket) return false;
      m.rollTo = 0; m.distTo = frameFor(0);
      if (!current || reduced) { dress(s, maps); if (!current) { m.yaw = reduced ? 0 : -0.7; m.dist = m.distTo; } m.home = 0; if (reduced) m.yaw = 0; }
      else {
        const from = m.yaw - Math.round(m.yaw / (2 * Math.PI)) * 2 * Math.PI;
        m.spin = { t: 0, from, home: 0, off: Math.abs(from) > Math.PI / 2 ? 0 : dir * Math.PI, swap: () => dress(s, maps) };
      }
      current = s; wake(); return true;
    },
    preload(list) { list.forEach(s => s && load(s).catch(() => {})); },
    flip() { if (m.spin) return; m.home += Math.PI; m.vy = 0; if (reduced) m.yaw = m.home; wake(); },
    turn(on) { m.rollTo = on ? Math.PI / 2 : 0; m.distTo = frameFor(on); if (reduced) { m.roll = m.rollTo; m.dist = m.distTo; } wake(); },
    get back() { return Math.abs(Math.round(m.home / Math.PI)) % 2 === 1; }
  };
}
