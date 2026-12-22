// ISI RUN para la landing: el mismo juego que booking.html, con los colores de las
// ventanas rosas. Se carga solo al tocar al DJ. Si cambias la mecánica, hazlo en los dos.
const CFG = {
  GRAVITY: 2900,      // px/s²
  JUMP_V: 780,        // impulso de salto px/s (apex ~105px, cabe en la franja)
  BASE_SPEED: 340,    // velocidad inicial px/s
  SPEED_GROWTH: 9,    // aceleración px/s por segundo
  MAX_SPEED: 900
};

function tryJump(p) {
  if (!p.onGround) return p;
  return { y: p.y, vy: CFG.JUMP_V, onGround: false };
}

function stepPlayer(p, dt) {
  if (p.onGround) return p;
  const y = p.y + p.vy * dt;
  const vy = p.vy - CFG.GRAVITY * dt;
  if (y <= 0) return { y: 0, vy: 0, onGround: true };
  return { y, vy, onGround: false };
}

function speedAt(t) {
  return Math.min(CFG.BASE_SPEED + CFG.SPEED_GROWTH * t, CFG.MAX_SPEED);
}

function aabbHit(a, b, pad) {
  const ax = a.x + pad, ay = a.y + pad, aw = a.w - 2 * pad, ah = a.h - 2 * pad;
  return ax < b.x + b.w && ax + aw > b.x && ay < b.y + b.h && ay + ah > b.y;
}

function stepObstacles(list, dt, speed) {
  const out = [];
  for (const o of list) {
    const x = o.x - speed * dt;
    if (x + o.w > -60) out.push({ x, y: o.y, w: o.w, h: o.h, kind: o.kind });
  }
  return out;
}

function spawnGap(speed, rnd) {
  return speed * (0.72 + rnd * 0.85) + 160;
}

function scoreFrom(dist) {
  return Math.floor(dist / 10);
}

function squashScale(vy, onGround, sinceLand) {
  if (!onGround) {
    const s = Math.min(0.18, Math.abs(vy) / 4200);
    return { sx: 1 - s * 0.6, sy: 1 + s };
  }
  if (sinceLand < 0.14) {
    const k = 1 - sinceLand / 0.14;
    return { sx: 1 + 0.22 * k, sy: 1 - 0.24 * k };
  }
  return { sx: 1, sy: 1 };
}

// arranca el juego en el canvas y devuelve la función que lo para
export function montar(cv) {
  const cx = cv.getContext('2d');
  let W = 0, H = 0, GROUND = 0;

  const INK = '#4a0a2b';               // granate de las ventanas rosas (suelo, cactus, HUD)
  const DIM = 'rgba(74,10,43,.42)';
  const PXD = 58;                      // x fijo del personaje
  const DW = 40, DH = 50;              // hitbox del híbrido dino+cara
  const PXS = 2;

  // cuerpo del t-rex de antes, sin cabeza: la cabeza es la cara de Isi
  const DINO_BODY = [
    '#.........######....',
    '##.......#######....',
    '###.....########.#..',
    '#####..##########...',
    '#################...',
    '.###############....',
    '..#############.....',
    '...###########......'
  ];
  const LEGS_STAND = [
    '....###...###.......',
    '....##.....##.......',
    '....###....###......'
  ];
  const LEGS_A = [
    '....###...###.......',
    '....##.....###......',
    '....###.............'
  ];
  const LEGS_B = [
    '....###...###.......',
    '....###.....##......',
    '...........###......'
  ];
  const BODY_H = (DINO_BODY.length + LEGS_STAND.length) * PXS; // 22px
  const FACE_H = 32, FACE_W = 27;      // la cabeza, dibujada del sprite embebido

  // la cara de SKINYZ (pixel-art), incrustada
  const FACE_SRC = 'data:image/png;base64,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';
  const face = new Image();
  let faceReady = false;
  face.onload = () => { faceReady = true; };
  face.src = FACE_SRC;

  let state = 'idle'; // idle | run | over
  let player, obstacles, clouds, dust, t, dist, nextGap, gridOff, runT, landT;
  let best = 0;
  try { best = parseInt(localStorage.getItem('skinyz_best') || '0', 10) || 0; } catch (e) {}

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    GROUND = H - 26;
  }
  window.addEventListener('resize', resize);
  resize();

  function reset() {
    player = { y: 0, vy: 0, onGround: true };
    obstacles = [];
    dust = [];
    t = 0; dist = 0; gridOff = 0; runT = 0; landT = 9;
    nextGap = 420;
  }
  reset();
  clouds = [];
  for (let i = 0; i < 3; i++) {
    clouds.push({ x: 90 + i * 280 + Math.random() * 120, y: 12 + Math.random() * 44, w: 34 + Math.random() * 20 });
  }

  function spawnObstacle(sp) {
    const roll = Math.random();
    let w, h, kind;
    if (roll < 0.4)       { w = 18; h = 36; kind = 1; }                        // cactus pequeño
    else if (roll < 0.72) { w = 24; h = 52; kind = 2; }                        // cactus grande
    else                  { w = 46 + Math.random() * 14; h = 38; kind = 3; }   // grupo
    obstacles.push({ x: W + 60, y: 0, w, h, kind });
    nextGap = spawnGap(sp, Math.random());
  }

  // vibración sutil en móvil (donde el navegador la soporte)
  function buzz(pattern) {
    if (navigator.vibrate) { try { navigator.vibrate(pattern); } catch (e) {} }
  }

  function die() {
    state = 'over';
    buzz([26, 60, 26]);
    const sc = scoreFrom(dist);
    if (sc > best) { best = sc; try { localStorage.setItem('skinyz_best', String(best)); } catch (e) {} }
  }

  function act() {
    if (state === 'idle') { reset(); state = 'run'; return; }
    if (state === 'run') { if (player.onGround) buzz(12); player = tryJump(player); return; }
    if (state === 'over') { reset(); state = 'run'; }
  }

  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); act(); });
  function tecla(e) {
    if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'button' || tag === 'a') return;
    e.preventDefault();
    act();
  }
  window.addEventListener('keydown', tecla);

  function drawSprite(rows, x, yTop) {
    cx.fillStyle = INK;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] === '#') cx.fillRect(x + c * PXS, yTop + r * PXS, PXS, PXS);
      }
    }
  }

  function drawRunner() {
    const s = squashScale(player.vy, player.onGround, landT);
    const running = state === 'run' && player.onGround;
    const bob = running ? Math.abs(Math.sin(runT * 11)) * 2 : 0;
    const headLag = running ? Math.sin(runT * 11 - 0.9) * 1.6 : 0; // la cabeza llega tarde: gracioso
    const cxm = PXD + DW / 2;
    const feetY = GROUND - player.y + 0.5;

    cx.save();
    cx.translate(cxm, feetY);
    if (!player.onGround) cx.rotate((CFG.JUMP_V - player.vy) * 0.0001);
    else if (state === 'over') cx.rotate(-0.16);
    cx.scale(s.sx, s.sy);
    cx.translate(0, -bob);

    // cuerpo del t-rex (patas animadas a 2 frames)
    let legs = LEGS_STAND;
    if (running) legs = (Math.floor(runT * 10) % 2 === 0) ? LEGS_A : LEGS_B;
    drawSprite(DINO_BODY.concat(legs), -DW / 2, -BODY_H);

    // la cabeza: cara de Isi sobre el cuello (cols de la derecha)
    const fx = Math.round(-DW / 2 + 13 * PXS - FACE_W / 2 + 7);
    const fy = Math.round(-BODY_H - FACE_H + 5 + headLag);
    cx.imageSmoothingEnabled = false;
    if (faceReady) {
      cx.drawImage(face, fx, fy, FACE_W, FACE_H);
    } else {
      cx.fillStyle = INK;
      cx.beginPath(); cx.arc(fx + FACE_W / 2, fy + FACE_H / 2, FACE_W / 2, 0, 7); cx.fill();
    }
    cx.restore();
  }

  function spawnDust() {
    for (let i = 0; i < 6; i++) {
      dust.push({
        x: PXD + 6 + Math.random() * 26,
        y: GROUND - 2 - Math.random() * 4,
        vx: -30 - Math.random() * 70,
        vy: -25 - Math.random() * 45,
        s: 2 + (Math.random() < 0.4 ? 1 : 0),
        life: 0.45 + Math.random() * 0.2
      });
    }
  }

  function drawCactus(o) {
    cx.fillStyle = INK;
    function trunk(dx, tw, th) {
      const x = o.x + dx;
      cx.fillRect(x, GROUND - th, tw, th);            // tronco
      const ay = GROUND - th * 0.62;
      cx.fillRect(x - 5, ay, 5, 3);                   // brazo izq
      cx.fillRect(x - 5, ay - 9, 3, 12);
      cx.fillRect(x + tw, ay + 6, 5, 3);              // brazo dcho
      cx.fillRect(x + tw + 2, ay - 5, 3, 14);
    }
    if (o.kind === 3) {
      trunk(3, 7, o.h);
      trunk(o.w * 0.45, 7, o.h * 0.8);
      trunk(o.w - 10, 7, o.h * 0.92);
    } else {
      trunk((o.w - 9) / 2, 9, o.h);
    }
  }

  function drawCloud(cl) {
    cx.fillStyle = DIM;
    cx.fillRect(cl.x, cl.y + 5, cl.w, 4);
    cx.fillRect(cl.x + 6, cl.y, cl.w * 0.5, 5);
    cx.fillRect(cl.x + cl.w * 0.55, cl.y + 2, cl.w * 0.3, 3);
  }

  function drawScene() {
    cx.clearRect(0, 0, W, H);

    for (const cl of clouds) drawCloud(cl);

    // suelo estilo Chrome: línea continua + guiones sueltos
    cx.strokeStyle = INK;
    cx.lineWidth = 1.5;
    cx.beginPath(); cx.moveTo(0, GROUND + 0.5); cx.lineTo(W, GROUND + 0.5); cx.stroke();
    cx.fillStyle = DIM;
    const off = gridOff % 52;
    for (let x = -off; x < W + 52; x += 52) {
      cx.fillRect(x + 18, GROUND + 6, 6, 1.5);
      cx.fillRect(x + 38, GROUND + 11, 4, 1.5);
    }

    // polvo al aterrizar
    cx.fillStyle = DIM;
    for (const d of dust) {
      cx.globalAlpha = Math.max(0, d.life * 2);
      cx.fillRect(d.x, d.y, d.s, d.s);
    }
    cx.globalAlpha = 1;

    for (const o of obstacles) drawCactus(o);
    drawRunner();

    // marcador estilo Chrome: HI a la izquierda del actual
    const sc = scoreFrom(dist);
    cx.textAlign = 'right';
    cx.font = '700 14px "Courier New", monospace';
    cx.fillStyle = DIM;
    cx.fillText('HI ' + String(best).padStart(5, '0'), W - 92, 24);
    cx.fillStyle = INK;
    cx.fillText(String(sc).padStart(5, '0'), W - 16, 24);

    drawCredit();

    if (state === 'idle') {
      overlayText('PULSA ESPACIO O TOCA PARA JUGAR', false);
    } else if (state === 'over') {
      overlayText('G A M E  O V E R', true);
    }
  }

  // crédito dentro del lienzo, bajo la línea de suelo: nunca se corta ni tapa el juego.
  // Barrido de brillo en los rosas de la ventana, pintado con gradiente de canvas.
  const CREDIT = 'CODED BY HIGHKEY LABS';
  const CREDIT_RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawCredit() {
    cx.save();
    cx.font = '600 9px "Space Grotesk", monospace';
    try { cx.letterSpacing = '2px'; } catch (e) {}
    cx.textAlign = 'center';
    const w = Math.max(cx.measureText(CREDIT).width, 1);
    const x0 = W / 2 - w / 2;
    const p = CREDIT_RM ? 0.5 : (performance.now() / 7000) % 1;
    const clamp01 = (v) => Math.min(1, Math.max(0, v));
    const g = cx.createLinearGradient(x0, 0, x0 + w, 0);
    g.addColorStop(0, 'rgba(74,10,43,.6)');
    g.addColorStop(clamp01(p - 0.14), 'rgba(74,10,43,.6)');
    g.addColorStop(clamp01(p), 'rgba(255,45,138,1)');
    g.addColorStop(clamp01(p + 0.07), 'rgba(212,0,111,.95)');
    g.addColorStop(clamp01(p + 0.2), 'rgba(74,10,43,.6)');
    g.addColorStop(1, 'rgba(74,10,43,.6)');
    cx.fillStyle = g;
    cx.fillText(CREDIT, W / 2, H - 5);
    cx.restore();
  }

  function overlayText(msg, showRestart) {
    cx.save();
    cx.textAlign = 'center';
    cx.font = '700 15px "Courier New", monospace';
    if (!showRestart) {
      cx.globalAlpha = 0.45 + Math.abs(Math.sin(performance.now() / 500)) * 0.55;
    }
    cx.fillStyle = INK;
    cx.fillText(msg, W / 2, H / 2 - 12);
    cx.globalAlpha = 1;
    if (showRestart) {
      // icono de reinicio ↻ como el de Chrome
      const rx = W / 2, ry = H / 2 + 16;
      cx.strokeStyle = INK; cx.lineWidth = 2.5;
      cx.beginPath(); cx.arc(rx, ry, 11, -0.5, 4.3); cx.stroke();
      cx.fillStyle = INK;
      cx.beginPath();
      cx.moveTo(rx + 13, ry - 9);
      cx.lineTo(rx + 3, ry - 7);
      cx.lineTo(rx + 11, ry + 1);
      cx.closePath(); cx.fill();
    }
    cx.restore();
  }

  let raf = 0;
  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.033);
    last = now;

    const sp = state === 'run' ? speedAt(t) : CFG.BASE_SPEED * 0.4;

    if (state === 'run') {
      t += dt; runT += dt;
      dist += sp * dt;
      gridOff += sp * dt;
      const prevGround = player.onGround;
      player = stepPlayer(player, dt);
      if (!prevGround && player.onGround) { landT = 0; spawnDust(); } else landT += dt;
      obstacles = stepObstacles(obstacles, dt, sp);
      nextGap -= sp * dt;
      if (nextGap <= 0) spawnObstacle(sp);

      const pbox = { x: PXD, y: GROUND - DH - player.y, w: DW, h: DH };
      for (const o of obstacles) {
        const obox = { x: o.x, y: GROUND - o.h, w: o.w, h: o.h };
        if (aabbHit(pbox, obox, 6)) { die(); break; }
      }
    }

    // el polvo se disipa
    for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 160 * dt; d.life -= dt; }
    dust = dust.filter((d) => d.life > 0);

    // nubes a la deriva en todos los estados
    for (const cl of clouds) {
      cl.x -= sp * 0.18 * dt;
      if (cl.x + cl.w < -20) {
        cl.x = W + 30 + Math.random() * 90;
        cl.y = 12 + Math.random() * 44;
        cl.w = 34 + Math.random() * 20;
      }
    }

    drawScene();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  return function parar() {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', tecla);
    window.removeEventListener('resize', resize);
  };
}
