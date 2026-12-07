/*
 * Hlavní logika aplikace.
 * ------------------------------------------------------------
 * Všimněte si: s 3D entitami pracujeme úplně stejně jako s běžným
 * HTML – document.querySelector, createElement, addEventListener...
 */

const scene = document.querySelector('a-scene');

/* ========== Stav aplikace ========== */
const state = {
  current: null,       // { topic, q } – právě zobrazená otázka
  revealed: false,     // je odpověď odkrytá?
  assessed: false,     // ohodnotil se už uživatel?
  panelOpen: false,
  known: 0,            // počet "Věděl/a jsem"
  unknown: 0,          // počet "Nevěděl/a jsem"
  lastIndex: {}        // poslední otázka v každém okruhu (ať se neopakuje)
};

/* ========== Zvuky (Web Audio API, žádné soubory) ========== */
let audioCtx = null;

function playTone(freq, duration = 0.12, type = 'sine', volume = 0.15) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + duration);
  } catch (e) {
    /* zvuk není podstatný – když nefunguje, nevadí */
  }
}

const sounds = {
  click: () => playTone(660, 0.08, 'triangle'),
  open: () => { playTone(520, 0.1); setTimeout(() => playTone(780, 0.12), 80); },
  close: () => playTone(330, 0.12, 'triangle'),
  reveal: () => playTone(880, 0.15),
  good: () => { playTone(660, 0.1); setTimeout(() => playTone(990, 0.18), 90); },
  bad: () => playTone(220, 0.25, 'sawtooth', 0.08)
};

/* ========== Pomocné funkce ========== */

/** Zesvětlí barvu (pro zvýraznění při najetí paprskem / myší). */
function lighten(hex, amount = 0.35) {
  const c = new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), amount);
  return '#' + c.getHexString();
}

/** Přidá entitě efekt při najetí (hover) – zesvětlení a mírné zvětšení. */
function makeHoverable(el, baseColor) {
  el.dataset.baseColor = baseColor;
  el.addEventListener('mouseenter', () => {
    el.setAttribute('material', 'color', lighten(baseColor));
    el.object3D.scale.setScalar(1.08);
  });
  el.addEventListener('mouseleave', () => resetHover(el));
}

function resetHover(el) {
  el.setAttribute('material', 'color', el.dataset.baseColor);
  el.object3D.scale.setScalar(1);
}

/** Paprsky si pamatují seznam klikacích objektů – po změně je obnovíme. */
function refreshRaycasters() {
  [scene, ...scene.querySelectorAll('*')].forEach((el) => {
    if (el.components && el.components.raycaster) el.components.raycaster.refreshObjects();
  });
}

/** Zobrazí/skryje tlačítko v okně a zapne/vypne možnost na něj kliknout. */
function setButtonActive(el, active) {
  el.setAttribute('visible', active);
  el.classList.toggle('clickable', active);
  if (!active) resetHover(el);
}

/* ========== Tlačítka na stole ========== */
function createDeskButtons() {
  const container = document.querySelector('#desk-buttons');

  QUIZ_TOPICS.forEach((topic, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);

    // skupina = jedno tlačítko (podstavec + čepička + štítek)
    const group = document.createElement('a-entity');
    group.setAttribute('position', { x: (col - 1) * 0.48, y: 0, z: row === 0 ? -0.18 : 0.14 });

    const base = document.createElement('a-cylinder');
    base.setAttribute('radius', 0.085);
    base.setAttribute('height', 0.02);
    base.setAttribute('position', '0 0.01 0');
    base.setAttribute('color', '#1e293b');

    const cap = document.createElement('a-cylinder');
    cap.classList.add('clickable');
    cap.setAttribute('radius', 0.065);
    cap.setAttribute('height', 0.035);
    cap.setAttribute('position', '0 0.035 0');
    cap.setAttribute('material', { color: topic.color, roughness: 0.35, emissive: topic.color, emissiveIntensity: 0.25 });
    cap.setAttribute('animation__press', {
      property: 'position', from: '0 0.035 0', to: '0 0.02 0',
      dur: 90, dir: 'alternate', loop: 2, easing: 'easeOutQuad', startEvents: 'press'
    });

    const label = document.createElement('a-plane');
    label.setAttribute('width', 0.3);
    label.setAttribute('height', 0.075);
    label.setAttribute('position', '0 0.03 0.13');
    label.setAttribute('rotation', '-60 0 0');
    label.setAttribute('material', 'shader: flat');
    label.setAttribute('canvas-label', { text: topic.name, color: topic.color, bg: '#0f172a', fontSize: 66 });

    makeHoverable(cap, topic.color);
    cap.addEventListener('click', () => {
      cap.emit('press');
      sounds.click();
      openQuestion(topic);
    });

    group.append(base, cap, label);
    container.appendChild(group);
  });
}

/* ========== Okno s otázkou ========== */
const panel = document.querySelector('#quiz-panel');
const panelBg = document.querySelector('#panel-bg');
const btnClose = document.querySelector('#btn-close');
const btnReveal = document.querySelector('#btn-reveal');
const btnKnown = document.querySelector('#btn-known');
const btnUnknown = document.querySelector('#btn-unknown');
const panelButtons = [btnClose, btnReveal, btnKnown, btnUnknown];

/** Vybere náhodnou otázku z okruhu (jinou než minule). */
function pickQuestion(topic) {
  const list = topic.questions;
  let index = Math.floor(Math.random() * list.length);
  if (list.length > 1 && index === state.lastIndex[topic.id]) {
    index = (index + 1) % list.length;
  }
  state.lastIndex[topic.id] = index;
  return list[index];
}

function openQuestion(topic) {
  state.current = { topic, q: pickQuestion(topic) };
  state.revealed = false;
  state.assessed = false;
  state.panelOpen = true;

  drawPanel();
  setButtonActive(btnClose, true);
  setButtonActive(btnReveal, true);
  setButtonActive(btnKnown, false);
  setButtonActive(btnUnknown, false);
  refreshRaycasters();

  panel.setAttribute('visible', true);
  panel.emit('panel-open');
  sounds.open();
}

function closePanel() {
  state.panelOpen = false;
  panelButtons.forEach((b) => setButtonActive(b, false));
  refreshRaycasters();
  panel.emit('panel-close');
  sounds.close();
}

// Po dokončení zavírací animace okno úplně skryjeme.
panel.addEventListener('animationcomplete__close', () => {
  if (!state.panelOpen) panel.setAttribute('visible', false);
});

function revealAnswer() {
  state.revealed = true;
  drawPanel();
  setButtonActive(btnReveal, false);
  setButtonActive(btnKnown, true);
  setButtonActive(btnUnknown, true);
  refreshRaycasters();
  sounds.reveal();
}

function assess(knewIt) {
  if (state.assessed) return;
  state.assessed = true;
  if (knewIt) { state.known++; sounds.good(); } else { state.unknown++; sounds.bad(); }

  setButtonActive(btnKnown, false);
  setButtonActive(btnUnknown, false);
  refreshRaycasters();
  drawPanel();
  drawScore();
}

btnClose.addEventListener('click', closePanel);
btnReveal.addEventListener('click', revealAnswer);
btnKnown.addEventListener('click', () => assess(true));
btnUnknown.addEventListener('click', () => assess(false));

makeHoverable(btnClose, '#dc2626');
makeHoverable(btnReveal, '#2563eb');
makeHoverable(btnKnown, '#059669');
makeHoverable(btnUnknown, '#b91c1c');

/* ---------- Kreslení obsahu okna do canvasu ---------- */

/**
 * Připraví bloky textu (otázka, kód, odpověď) pro dané měřítko písma.
 * Vrací celkovou výšku a funkci, která bloky vykreslí.
 */
function layoutBody(ctx, q, revealed, s, maxW) {
  const blocks = [];
  let fits = true;

  // 1) text otázky
  ctx.font = `600 ${46 * s}px ${UI_FONT}`;
  const qLines = wrapText(ctx, q.question, maxW);
  const qLineH = 58 * s;
  blocks.push({
    height: qLines.length * qLineH,
    draw(y) {
      ctx.font = `600 ${46 * s}px ${UI_FONT}`;
      ctx.fillStyle = '#f8fafc';
      qLines.forEach((line, i) => ctx.fillText(line, 0, y + i * qLineH));
    }
  });

  // 2) ukázka kódu
  if (q.code) {
    const codeLines = q.code.split('\n');
    const lineH = 46 * s;
    const pad = 22 * s;
    ctx.font = `${34 * s}px ${CODE_FONT}`;
    const widest = Math.max(...codeLines.map((l) => ctx.measureText(l).width));
    if (widest > maxW - 2 * pad) fits = false;

    blocks.push({
      gap: 26 * s,
      height: codeLines.length * lineH + 2 * pad,
      draw(y) {
        ctx.fillStyle = '#1e293b';
        roundRectPath(ctx, 0, y, maxW, this.height, 16);
        ctx.fill();
        ctx.font = `${34 * s}px ${CODE_FONT}`;
        ctx.fillStyle = '#fde68a';
        codeLines.forEach((line, i) => ctx.fillText(line, pad, y + pad + i * lineH + 4 * s));
      }
    });
  }

  // 3) odpověď (jen když je odkrytá)
  if (revealed) {
    const pad = 26 * s;
    const lineH = 50 * s;
    ctx.font = `500 ${38 * s}px ${UI_FONT}`;
    const aLines = wrapText(ctx, q.answer, maxW - 2 * pad);
    blocks.push({
      gap: 26 * s,
      height: pad + 42 * s + aLines.length * lineH + pad * 0.6,
      draw(y) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        roundRectPath(ctx, 0, y, maxW, this.height, 16);
        ctx.fill();
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.font = `700 ${30 * s}px ${UI_FONT}`;
        ctx.fillStyle = '#34d399';
        ctx.fillText('ODPOVĚĎ', pad, y + pad);
        ctx.font = `500 ${38 * s}px ${UI_FONT}`;
        ctx.fillStyle = '#ecfdf5';
        aLines.forEach((line, i) => ctx.fillText(line, pad, y + pad + 42 * s + i * lineH));
      }
    });
  }

  const height = blocks.reduce((sum, b) => sum + (b.gap || 0) + b.height, 0);
  return {
    height,
    fits,
    draw(y) {
      for (const b of blocks) {
        y += b.gap || 0;
        b.draw(y);
        y += b.height;
      }
    }
  };
}

function drawPanel() {
  const { topic, q } = state.current;

  panelBg.components['canvas-surface'].draw((ctx, w, h) => {
    const pad = 56;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    // pozadí okna s barevným rámečkem podle okruhu
    ctx.fillStyle = 'rgba(15, 23, 42, 0.97)';
    roundRectPath(ctx, 4, 4, w - 8, h - 8, 40);
    ctx.fill();
    ctx.strokeStyle = topic.color;
    ctx.lineWidth = 8;
    ctx.stroke();

    // štítek s názvem okruhu
    ctx.font = `700 34px ${UI_FONT}`;
    const chip = topic.name.toUpperCase();
    const chipW = ctx.measureText(chip).width + 48;
    ctx.fillStyle = topic.color;
    roundRectPath(ctx, pad, 44, chipW, 60, 30);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.textBaseline = 'middle';
    ctx.fillText(chip, pad + 24, 76);
    ctx.font = `500 30px ${UI_FONT}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('JavaScript kvíz', pad + chipW + 24, 76);
    ctx.textBaseline = 'top';

    // tělo – když se nevejde, postupně zmenšujeme písmo
    const top = 140;
    const available = h - 160 - top; // spodních 160 px patří tlačítkům
    const maxW = w - 2 * pad;
    let body;
    for (let s = 1; s >= 0.5; s -= 0.05) {
      body = layoutBody(ctx, q, state.revealed, s, maxW);
      if (body.fits && body.height <= available) break;
    }
    ctx.save();
    ctx.translate(pad, 0);
    body.draw(top);
    ctx.restore();

    // patička po ohodnocení
    if (state.assessed) {
      ctx.font = `500 34px ${UI_FONT}`;
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Započítáno do skóre. Zavři okno nebo vyber další téma.', w / 2, h - 80);
    }
  });
}

/* ========== Tabule se skóre ========== */
const scoreBoard = document.querySelector('#score-board');
const btnReset = document.querySelector('#btn-reset');

function drawScore() {
  scoreBoard.components['canvas-surface'].draw((ctx, w, h) => {
    const total = state.known + state.unknown;
    const pct = total ? Math.round((state.known / total) * 100) : 0;

    ctx.fillStyle = '#0f172a';
    roundRectPath(ctx, 0, 0, w, h, 32);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 64px ${UI_FONT}`;
    ctx.fillText('SKÓRE', w / 2, 70);

    // dva sloupce s čísly
    const col = (x, value, label, color) => {
      ctx.fillStyle = color;
      ctx.font = `800 130px ${UI_FONT}`;
      ctx.fillText(String(value), x, 220);
      ctx.font = `600 38px ${UI_FONT}`;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(label, x, 315);
    };
    col(w * 0.28, state.known, '✓ Věděl/a jsem', '#34d399');
    col(w * 0.72, state.unknown, '✗ Nevěděl/a jsem', '#f87171');

    // úspěšnost + progress bar
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 40px ${UI_FONT}`;
    ctx.fillText(total ? `Úspěšnost: ${pct} %  (otázek: ${total})` : 'Zatím žádná otázka', w / 2, 410);

    const barX = 80, barY = 460, barW = w - 160, barH = 36;
    ctx.fillStyle = '#334155';
    roundRectPath(ctx, barX, barY, barW, barH, 18);
    ctx.fill();
    if (pct > 0) {
      ctx.fillStyle = '#10b981';
      roundRectPath(ctx, barX, barY, Math.max(barH, (barW * pct) / 100), barH, 18);
      ctx.fill();
    }
  });
}

makeHoverable(btnReset, '#475569');
btnReset.addEventListener('click', () => {
  state.known = 0;
  state.unknown = 0;
  sounds.close();
  drawScore();
});

/* ========== Výška pohledu ve VR ==========
 * Ve VR určuje výšku očí skutečná poloha brýlí. Když je scéna „moc
 * nízko“ (pohled moc vysoko), posuneme celý #rig dolů. Výchozí posun
 * jde přepsat v URL (?vyska=-0.5) a tlačítky u tabule; pamatuje se.
 */
const rig = document.querySelector('#rig');
const VIEW_KEY = 'vrViewOffset';
const VIEW_DEFAULT = -0.4;   // m – o kolik níž oproti skutečné výšce brýlí
const VIEW_STEP = 0.1;

const urlOffset = parseFloat(new URLSearchParams(location.search).get('vyska'));
const storedOffset = parseFloat(localStorage.getItem(VIEW_KEY));
let viewOffset = !isNaN(urlOffset) ? urlOffset : !isNaN(storedOffset) ? storedOffset : VIEW_DEFAULT;

function applyViewOffset(inVR = scene.is('vr-mode')) {
  rig.object3D.position.y = inVR ? viewOffset : 0;
}

function changeViewOffset(delta) {
  viewOffset = Math.round(Math.min(0.5, Math.max(-1.2, viewOffset + delta)) * 100) / 100;
  localStorage.setItem(VIEW_KEY, viewOffset);
  applyViewOffset();
  sounds.click();
}

const btnViewDown = document.querySelector('#btn-view-down');
const btnViewUp = document.querySelector('#btn-view-up');
makeHoverable(btnViewDown, '#475569');
makeHoverable(btnViewUp, '#475569');
btnViewDown.addEventListener('click', () => changeViewOffset(-VIEW_STEP));
btnViewUp.addEventListener('click', () => changeViewOffset(VIEW_STEP));

/* ========== 2D nápověda – ve VR ji schováme ========== */
const help = document.querySelector('#help-overlay');
scene.addEventListener('enter-vr', () => { help.classList.add('hidden'); applyViewOffset(true); });
scene.addEventListener('exit-vr', () => { help.classList.remove('hidden'); applyViewOffset(false); });

/* ========== Start ========== */
function start() {
  createDeskButtons();
  panelButtons.forEach((b) => setButtonActive(b, false));
  drawScore();
  refreshRaycasters();
}

if (scene.hasLoaded) start();
else scene.addEventListener('loaded', start);
