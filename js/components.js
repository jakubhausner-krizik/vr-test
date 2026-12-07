/*
 * Vlastní A-Frame komponenty.
 * ------------------------------------------------------------
 * Komponenta = znovupoužitelné chování, které připojíme k entitě
 * jako HTML atribut, např. <a-plane canvas-label="text: Ahoj">.
 *
 * Proč canvas? Výchozí font A-Frame (a-text) neumí českou
 * diakritiku. Text proto kreslíme do obyčejného 2D <canvas>
 * a ten použijeme jako texturu na 3D plochu.
 */

/* ========== Pomocné funkce pro kreslení do canvasu ========== */

const UI_FONT = '"Segoe UI", Roboto, "Noto Sans", "DejaVu Sans", Arial, sans-serif';
const CODE_FONT = 'Consolas, "DejaVu Sans Mono", "Roboto Mono", "Courier New", monospace';

/** Nakreslí obdélník se zaoblenými rohy (jen cestu – fill/stroke volá volající). */
function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Rozdělí text na řádky tak, aby se vešly do maxWidth (pixely). */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Základ pro všechny canvas komponenty: vytvoří canvas + THREE texturu
 * a postará se, aby textura zůstala nasazená na materiálu entity.
 */
function setupCanvas(component, width, height) {
  component.canvas = document.createElement('canvas');
  component.canvas.width = width;
  component.canvas.height = height;
  component.ctx = component.canvas.getContext('2d');

  component.texture = new THREE.CanvasTexture(component.canvas);
  component.texture.colorSpace = THREE.SRGBColorSpace;
  component.texture.anisotropy = 8;
}

/** Nasadí texturu na mesh (materiál může vzniknout až po init komponenty). */
function applyCanvasTexture(component) {
  const mesh = component.el.getObject3D('mesh');
  if (!mesh || mesh.material.map === component.texture) return;
  mesh.material.map = component.texture;
  mesh.material.color.set('#ffffff');
  mesh.material.transparent = true;
  mesh.material.alphaTest = 0.02;
  mesh.material.needsUpdate = true;
}

/* ========== Komponenta: textový štítek ========== */
/*
 * Použití:
 *   <a-plane width="0.4" height="0.1"
 *            canvas-label="text: Ahoj světe; bg: #1e293b; color: #fff">
 */
AFRAME.registerComponent('canvas-label', {
  schema: {
    text: { type: 'string', default: '' },
    width: { type: 'int', default: 512 },     // rozlišení canvasu
    height: { type: 'int', default: 128 },
    fontSize: { type: 'number', default: 64 },
    color: { type: 'color', default: '#ffffff' },
    bg: { type: 'string', default: '#1e293b' }, // 'none' = průhledné pozadí
    radius: { type: 'number', default: 28 },
    weight: { type: 'string', default: '700' }
  },

  init() {
    setupCanvas(this, this.data.width, this.data.height);
  },

  update() {
    const d = this.data;
    const ctx = this.ctx;
    const { width: w, height: h } = this.canvas;

    ctx.clearRect(0, 0, w, h);
    if (d.bg && d.bg !== 'none') {
      ctx.fillStyle = d.bg;
      roundRectPath(ctx, 2, 2, w - 4, h - 4, d.radius);
      ctx.fill();
    }

    // Text automaticky zmenšíme, pokud by se nevešel.
    let size = d.fontSize;
    ctx.font = `${d.weight} ${size}px ${UI_FONT}`;
    while (ctx.measureText(d.text).width > w * 0.9 && size > 12) {
      size -= 2;
      ctx.font = `${d.weight} ${size}px ${UI_FONT}`;
    }
    ctx.fillStyle = d.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.text, w / 2, h / 2 + size * 0.04);

    this.texture.needsUpdate = true;
    applyCanvasTexture(this);
  },

  // Pojistka: kdyby A-Frame materiál přegeneroval, texturu vrátíme zpět.
  tick() {
    applyCanvasTexture(this);
  }
});

/* ========== Komponenta: plocha s vlastním kreslením ========== */
/*
 * Obecná canvas textura – co se nakreslí, určuje JavaScript zvenku:
 *   el.components['canvas-surface'].draw((ctx, w, h) => { ... });
 */
AFRAME.registerComponent('canvas-surface', {
  schema: {
    width: { type: 'int', default: 1024 },
    height: { type: 'int', default: 512 }
  },

  init() {
    setupCanvas(this, this.data.width, this.data.height);
  },

  draw(painter) {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    painter(this.ctx, this.canvas.width, this.canvas.height);
    this.texture.needsUpdate = true;
    applyCanvasTexture(this);
  },

  tick() {
    applyCanvasTexture(this);
  }
});

/* ========== Komponenta: procedurální dlažba podlahy ========== */
AFRAME.registerComponent('tile-floor', {
  schema: {
    repeat: { type: 'number', default: 10 },
    colorA: { type: 'color', default: '#cbd5e1' },
    colorB: { type: 'color', default: '#94a3b8' }
  },

  init() {
    setupCanvas(this, 256, 256);
    const ctx = this.ctx;
    const s = 128;
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        ctx.fillStyle = (x + y) % 2 ? this.data.colorB : this.data.colorA;
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
    // jemné spáry mezi dlaždicemi
    ctx.strokeStyle = 'rgba(0,0,0,0.15)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 256, 256);
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(128, 256);
    ctx.moveTo(0, 128); ctx.lineTo(256, 128);
    ctx.stroke();

    this.texture.wrapS = this.texture.wrapT = THREE.RepeatWrapping;
    this.texture.repeat.set(this.data.repeat, this.data.repeat);
  },

  tick() {
    const mesh = this.el.getObject3D('mesh');
    if (mesh && mesh.material.map !== this.texture) {
      mesh.material.map = this.texture;
      mesh.material.needsUpdate = true;
    }
  }
});

/* ========== Komponenta: falešné okno s výhledem ========== */
AFRAME.registerComponent('sky-window', {
  init() {
    setupCanvas(this, 512, 384);
    const ctx = this.ctx;
    const w = 512, h = 384;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#38bdf8');
    sky.addColorStop(0.7, '#bae6fd');
    sky.addColorStop(1, '#fef3c7');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // slunce
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(390, 90, 40, 0, Math.PI * 2); ctx.fill();

    // kopce
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.ellipse(120, h + 40, 260, 140, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.ellipse(420, h + 60, 240, 150, 0, 0, Math.PI * 2); ctx.fill();

    // rám a příčky okna
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, w - 18, h - 18);
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
    ctx.stroke();
  },

  tick() {
    applyCanvasTexture(this);
  }
});

/* ========== Komponenta: náhodně generovaná knihovna ========== */
AFRAME.registerComponent('bookshelf', {
  schema: {
    width: { type: 'number', default: 1.6 },
    shelves: { type: 'int', default: 4 }
  },

  init() {
    const { width, shelves } = this.data;
    const shelfH = 0.42;
    const depth = 0.32;
    const wood = '#7c4a2d';
    const colors = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#0ea5e9', '#e11d48'];

    const add = (attrs) => {
      const e = document.createElement('a-entity');
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      this.el.appendChild(e);
    };

    const totalH = shelves * shelfH + 0.04;
    // boční stěny a záda
    add({ geometry: `primitive: box; width: 0.04; height: ${totalH}; depth: ${depth}`, material: `color: ${wood}`, position: `${-width / 2} ${totalH / 2} 0` });
    add({ geometry: `primitive: box; width: 0.04; height: ${totalH}; depth: ${depth}`, material: `color: ${wood}`, position: `${width / 2} ${totalH / 2} 0` });
    add({ geometry: `primitive: box; width: ${width}; height: ${totalH}; depth: 0.02`, material: `color: #5b3520`, position: `0 ${totalH / 2} ${-depth / 2}` });

    for (let s = 0; s <= shelves; s++) {
      const y = s * shelfH + 0.02;
      add({ geometry: `primitive: box; width: ${width}; height: 0.04; depth: ${depth}`, material: `color: ${wood}`, position: `0 ${y} 0` });
      if (s === shelves) break;

      // knihy s náhodnou šířkou, výškou a barvou
      let x = -width / 2 + 0.05;
      while (x < width / 2 - 0.1) {
        const bw = 0.03 + Math.random() * 0.04;
        const bh = 0.22 + Math.random() * 0.14;
        const color = colors[Math.floor(Math.random() * colors.length)];
        add({
          geometry: `primitive: box; width: ${bw}; height: ${bh}; depth: ${depth * 0.8}`,
          material: `color: ${color}; roughness: 0.8`,
          position: `${x + bw / 2} ${y + 0.02 + bh / 2} 0.01`
        });
        x += bw + 0.004;
        if (Math.random() < 0.08) x += 0.08; // občas mezera
      }
    }
  }
});

/* ============================================================
 * hand-pointer – ovládání holýma rukama (Meta Quest bez ovladačů)
 * ------------------------------------------------------------
 * Výchozí laser-controls v A-Frame umí jen ovladače a
 * hand-tracking-controls jen vykreslí model ruky. Tahle komponenta
 * doplní dvě věci:
 *   1) PAPRSEK z ruky (systémový „targetRaySpace“, stejný jako
 *      v menu Questu) + štípnutí palce a ukazováčku = kliknutí,
 *   2) PŘÍMÝ DOTEK – stačí tlačítko „zmáčknout“ špičkou ukazováčku.
 * Entita musí být uvnitř #rig (souřadnice póz jsou vůči němu).
 * ============================================================ */
AFRAME.registerComponent('hand-pointer', {
  schema: {
    hand: { default: 'right', oneOf: ['left', 'right'] },
    objects: { default: '.clickable' },
    far: { default: 8 },
    color: { type: 'color', default: '#fcd34d' },
    pokeRadius: { default: 0.012 },   // tolerance kolem tlačítka (m)
    pokeCooldown: { default: 500 }    // ms mezi dvěma doteky
  },

  init() {
    const el = this.el;
    this.active = false;
    this.pokeEl = null;
    this.lastPoke = 0;
    this.tip = new THREE.Vector3();
    this.box = new THREE.Box3();

    el.setAttribute('raycaster', {
      objects: this.data.objects, far: this.data.far, enabled: false,
      showLine: false, lineColor: this.data.color, lineOpacity: 0.9
    });
    el.setAttribute('cursor', { downEvents: ['handpinchdown'], upEvents: ['handpinchup'], fuse: false });

    this.onSelectStart = (e) => this.onSelect(e, 'handpinchdown');
    this.onSelectEnd = (e) => this.onSelect(e, 'handpinchup');
    this.onEnterVR = () => {
      const session = el.sceneEl.xrSession;
      if (!session) return;
      session.addEventListener('selectstart', this.onSelectStart);
      session.addEventListener('selectend', this.onSelectEnd);
    };
    this.onExitVR = () => this.setActive(false);
    el.sceneEl.addEventListener('enter-vr', this.onEnterVR);
    el.sceneEl.addEventListener('exit-vr', this.onExitVR);
  },

  remove() {
    this.el.sceneEl.removeEventListener('enter-vr', this.onEnterVR);
    this.el.sceneEl.removeEventListener('exit-vr', this.onExitVR);
  },

  /** Štípnutí = WebXR událost select (Quest ji u rukou posílá sám). */
  onSelect(e, eventName) {
    const src = e.inputSource;
    if (!src || !src.hand || src.handedness !== this.data.hand) return;
    this.el.emit(eventName);
  },

  setActive(active) {
    if (active === this.active) return;
    this.active = active;
    this.el.setAttribute('raycaster', { enabled: active, showLine: active });
    if (!active) this.setPokeEl(null);
  },

  findHandSource(session) {
    for (const src of session.inputSources) {
      if (src.hand && src.handedness === this.data.hand) return src;
    }
    return null;
  },

  tick(time) {
    const scene = this.el.sceneEl;
    const session = scene.xrSession;
    const frame = scene.frame;
    const refSpace = scene.renderer.xr.getReferenceSpace();
    const src = session && frame && refSpace ? this.findHandSource(session) : null;
    const rayPose = src && frame.getPose(src.targetRaySpace, refSpace);
    if (!rayPose) { this.setActive(false); return; }
    this.setActive(true);

    // 1) paprsek – pozice a natočení entity podle systémového paprsku ruky
    const { position: p, orientation: q } = rayPose.transform;
    this.el.object3D.position.set(p.x, p.y, p.z);
    this.el.object3D.quaternion.set(q.x, q.y, q.z, q.w);

    // 2) dotek prstem
    const tipPose = frame.getJointPose(src.hand.get('index-finger-tip'), refSpace);
    if (!tipPose) { this.setPokeEl(null); return; }
    const t = tipPose.transform.position;
    this.tip.set(t.x, t.y, t.z);
    this.el.object3D.parent.localToWorld(this.tip);   // z prostoru #rig do světa

    let hit = null;
    for (const target of scene.querySelectorAll(this.data.objects)) {
      if (!target.object3D.visible) continue;
      this.box.setFromObject(target.object3D).expandByScalar(this.data.pokeRadius);
      if (this.box.containsPoint(this.tip)) { hit = target; break; }
    }

    // Klik jen při vstupu „z volného prostoru“ – když se pod prstem objeví
    // nové tlačítko (např. po odkrytí odpovědi), nespustí se samo.
    if (hit && !this.pokeEl && time - this.lastPoke > this.data.pokeCooldown) {
      this.lastPoke = time;
      this.setPokeEl(hit);
      hit.emit('click', { cursorEl: this.el, poke: true });
      return;
    }
    this.setPokeEl(hit);
  },

  setPokeEl(target) {
    if (target === this.pokeEl) return;
    if (this.pokeEl) this.pokeEl.emit('mouseleave');
    this.pokeEl = target;
    if (target) target.emit('mouseenter');
  }
});
