/**
 * =========================================================================
 *  AGUSTÍN 3D (CHIBI PIXAR) — FLUIDO, SIN DEFORMACIONES
 * =========================================================================
 *  Usa siempre las poses 3D completas intactas (cero cortes ni costuras):
 *  - SIN MÚSICA (sin lentes):
 *    Sentado pegado 1:1 en el joystick PS5 -> baja a caminar tranqui con
 *    aceleración/curva/frenado suave -> frena y saluda con la mano.
 *  - CON MÚSICA ("Tu sonrisa" / versión en inglés):
 *    Se pone automáticamente sus lentes negros y baila techno a todo ritmo
 *    alternando sus 3 poses reales de baile (fist-pump, manos arriba y
 *    shuffle) con rebote elástico al beat.
 * =========================================================================
 */
(function () {
  "use strict";

  const isMobileLite =
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
    window.innerWidth <= 820;

  function computeBuddySize() {
    const small = window.innerWidth < 520 || window.innerHeight < 560;
    return small ? { w: 94, h: 126 } : { w: 120, h: 160 };
  }

  let { w: BUDDY_W, h: BUDDY_H } = computeBuddySize();

  const SPRITES = {
    sit: "assets/personaje/agus-sit.png",
    walk_left: "assets/personaje/agus-walk-left.png",
    walk_right: "assets/personaje/agus-walk-right.png",
    wave: "assets/personaje/agus-wave.png",
    sit_shades: "assets/personaje/agus-sit-shades.png",
    dance1_shades: "assets/personaje/agus-dance-1-shades.png",
    dance2_shades: "assets/personaje/agus-dance-2-shades.png",
    dance3_shades: "assets/personaje/agus-dance-3-shades.png"
  };

  // Calibración fina de escala por pose para que la cabeza y proporciones nunca salten al cambiar de pose
  const SPRITE_SCALES = {
    sit: 0.9,
    sit_shades: 0.9,
    walk_left: 0.98,
    walk_right: 0.98,
    wave: 1.0,
    dance1_shades: 0.99,
    dance2_shades: 1.04,
    dance3_shades: 1.0
  };

  // Coordenadas normalizadas de los ojos por pose (sin lentes) para parpadeo natural Pixar
  const EYE_RIG = {
    sit: { y: 0.278, lx: 0.362, rx: 0.638, ew: 0.082, eh: 0.044 },
    wave: { y: 0.274, lx: 0.422, rx: 0.678, ew: 0.078, eh: 0.042 },
    walk_right: { y: 0.264, lx: 0.405, rx: 0.665, ew: 0.082, eh: 0.042 },
    walk_left: { y: 0.264, lx: 0.335, rx: 0.595, ew: 0.082, eh: 0.042 }
  };

  const buddy = document.createElement("div");
  buddy.id = "pixel-agustin";
  buddy.className = "pixel-buddy";
  buddy.style.width = `${BUDDY_W}px`;
  buddy.style.height = `${BUDDY_H}px`;
  buddy.setAttribute("role", "button");
  buddy.setAttribute("aria-label", "Agustín 3D interactivo");

  const bubble = document.createElement("div");
  bubble.className = "pixel-buddy-bubble";
  bubble.setAttribute("aria-hidden", "true");

  const shadowEl = document.createElement("div");
  shadowEl.className = "buddy-floor-shadow";
  shadowEl.setAttribute("aria-hidden", "true");

  const seatAoEl = document.createElement("div");
  seatAoEl.className = "buddy-seat-ao";
  seatAoEl.setAttribute("aria-hidden", "true");

  const spriteStage = document.createElement("div");
  spriteStage.className = "buddy-sprite-stage";

  // Canvas 2D fluido 60fps (Nivel A: mantiene 100% su carita exacta + parpadeo real + movimiento continuo + crossfade)
  const buddyFluidCanvas = document.createElement("canvas");
  buddyFluidCanvas.className = "buddy-fluid-canvas";
  buddyFluidCanvas.setAttribute("aria-hidden", "true");
  spriteStage.appendChild(buddyFluidCanvas);
  const buddyFluidCtx = buddyFluidCanvas.getContext("2d");
  let buddyFluidActive = false;
  let fluidCanvasW = 0;
  let fluidCanvasH = 0;
  let fluidDpr = 1;

  // Canvas Three.js 3D REAL (Opción 2: modelo .glb/.fbx PBR de estudio con rigging Mixamo si el usuario los agrega)
  const buddyThreeCanvas = document.createElement("canvas");
  buddyThreeCanvas.className = "buddy-three-canvas";
  buddyThreeCanvas.setAttribute("aria-hidden", "true");
  spriteStage.appendChild(buddyThreeCanvas);

  let threeEngine = null;
  let threeActive = false;

  function bootThreeEngineIfPresent() {
    if (threeEngine || !window.AgusThreeEngine) return;
    window.AgusThreeEngine
      .tryInit(buddyThreeCanvas)
      .then((engine) => {
        if (!engine) return;
        threeEngine = engine;
        threeActive = true;
        threeEngine.resize(BUDDY_W, BUDDY_H);
        spriteStage.classList.add("has-three-3d");
      })
      .catch(() => {});
  }

  setTimeout(bootThreeEngineIfPresent, 80);
  window.addEventListener("load", bootThreeEngineIfPresent);

  let currentSpriteKey = "sit";
  let prevSpriteKey = "sit";
  let spriteBlendStart = 0;
  const SPRITE_BLEND_MS = 230;

  function syncFluidCanvasSize() {
    if (!buddyFluidCanvas || !buddyFluidCtx) return;
    const dpr = isMobileLite
      ? Math.min(window.devicePixelRatio || 1, 1.5)
      : Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(BUDDY_W * dpr);
    const targetH = Math.round(BUDDY_H * dpr);
    if (targetW === fluidCanvasW && targetH === fluidCanvasH && dpr === fluidDpr) return;
    fluidCanvasW = targetW;
    fluidCanvasH = targetH;
    fluidDpr = dpr;
    buddyFluidCanvas.width = targetW;
    buddyFluidCanvas.height = targetH;
    buddyFluidCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawFluidPose(ctx, key, alpha, tSec, beatFloat, mode) {
    const img = spriteImgs[key];
    if (!img || !img.complete || !img.naturalWidth || alpha <= 0.01) return;

    const scaleFix = SPRITE_SCALES[key] || 1.0;
    const fit = Math.min(BUDDY_W / img.naturalWidth, BUDDY_H / img.naturalHeight) * scaleFix;
    const drawW = img.naturalWidth * fit;
    const drawH = img.naturalHeight * fit;
    const baseX = (BUDDY_W - drawW) * 0.5;
    const baseY = BUDDY_H - drawH;

    const strips = isMobileLite ? 18 : 24;
    const srcStripH = img.naturalHeight / strips;
    const dstStripH = drawH / strips;
    const breath = Math.sin(tSec * 3.0);
    const walkWave = state.walkPhase;
    const danceWave = beatFloat * Math.PI;
    const speedNorm = Math.min(1, Math.hypot(state.vx, state.vy) / 68);

    // Cabeza rígida (0..0.42) para mantener la carita 100% nítida sin deformaciones!
    let headShiftX = 0;
    let headShiftY = 0;
    if (mode === "waving") {
      headShiftX = Math.sin(tSec * 4.4) * 1.6;
      headShiftY = breath * 1.1;
    } else if (mode === "dancing") {
      headShiftX = Math.sin(danceWave) * 2.4;
      headShiftY = Math.sin(danceWave * 2) * 1.5;
    } else if (mode === "sitting") {
      headShiftX = Math.sin(tSec * 1.6) * 1.0;
      headShiftY = breath * 0.9;
    } else if (mode === "walking") {
      headShiftX = Math.sin(walkWave) * 1.2 * speedNorm;
      headShiftY = -Math.abs(Math.sin(walkWave)) * 1.2 * speedNorm;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;

    for (let i = 0; i < strips; i++) {
      const v = i / strips;
      let ox = 0;
      let oy = 0;
      let sx = 1;

      if (v <= 0.42) {
        // Zona de cabeza: traslación uniforme limpia, cero deformación
        ox = headShiftX;
        oy = headShiftY;
      } else if (v <= 0.68) {
        // Zona torso / brazos: respiración suave y balanceo orgánico
        const torsoT = (v - 0.42) / 0.26;
        sx = 1 + breath * 0.013 * Math.sin(torsoT * Math.PI);
        if (mode === "waving") {
          ox = headShiftX * (1 - torsoT * 0.5) + Math.sin(tSec * 6.0 - torsoT) * 2.4;
        } else if (mode === "dancing") {
          ox = Math.sin(danceWave - torsoT * 1.4) * 4.0;
          sx = 1 + Math.sin(danceWave * 2) * 0.022;
        } else if (mode === "walking") {
          ox = headShiftX * (1 - torsoT * 0.7) + Math.sin(walkWave + torsoT * 1.2) * 1.6 * speedNorm;
        } else {
          ox = headShiftX * (1 - torsoT * 0.65);
        }
        oy = headShiftY * (1 - torsoT * 0.5);
      } else {
        // Zona piernas / zapatillas: balanceo sentado, paso fluido caminando o groove bailando
        const legT = (v - 0.68) / 0.32;
        if (mode === "sitting") {
          ox = Math.sin(tSec * 3.1) * 3.6 * legT;
          oy = Math.cos(tSec * 3.1) * 1.1 * legT;
        } else if (mode === "walking") {
          ox = Math.sin(walkWave + legT * 2.1) * 4.8 * legT * speedNorm;
        } else if (mode === "dancing") {
          ox = Math.sin(danceWave - 1.4 - legT * 1.8) * 5.2 * legT;
        } else if (mode === "waving") {
          ox = Math.sin(tSec * 2.8) * 0.9 * legT;
        }
      }

      const sw = drawW * sx;
      ctx.drawImage(
        img,
        0, i * srcStripH, img.naturalWidth, srcStripH + 0.8,
        baseX + ox - (sw - drawW) * 0.5,
        baseY + oy + i * dstStripH,
        sw,
        dstStripH + 0.7
      );
    }

    // Parpadeo natural Pixar cada ~3.6s (solo en poses sin lentes!)
    const eyeSpec = EYE_RIG[key];
    if (eyeSpec && alpha > 0.45) {
      const cycle = tSec % 3.7;
      if (cycle > 3.52) {
        const blinkPhase = (cycle - 3.52) / 0.18; // 0 -> 1
        const closeAmt = Math.sin(blinkPhase * Math.PI); // suave abrir y cerrar
        if (closeAmt > 0.08) {
          const ey = baseY + headShiftY + drawH * eyeSpec.y;
          const ew = drawW * eyeSpec.ew;
          const eh = drawH * eyeSpec.eh * closeAmt;
          const lx = baseX + headShiftX + drawW * eyeSpec.lx;
          const rx = baseX + headShiftX + drawW * eyeSpec.rx;

          ctx.fillStyle = "#E2AE8C";
          ctx.beginPath();
          ctx.ellipse(lx, ey, ew, eh, 0, 0, Math.PI * 2);
          ctx.ellipse(rx, ey, ew, eh, 0, 0, Math.PI * 2);
          ctx.fill();

          // Línea suave de pestaña cerrada
          if (closeAmt > 0.55) {
            ctx.strokeStyle = "#331F18";
            ctx.lineWidth = Math.max(1.2, drawW * 0.015);
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.arc(lx, ey + eh * 0.15, ew * 0.82, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(rx, ey + eh * 0.15, ew * 0.82, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
          }
        }
      }
    }

    ctx.restore();
  }

  // Pre-cargar las poses intactas (sirven de fuente para el motor fluido 60fps y fallback inmediato)
  const spriteImgs = {};
  Object.keys(SPRITES).forEach((key) => {
    const img = document.createElement("img");
    img.decoding = "async";
    if (isMobileLite && key.includes("shades")) {
      img.loading = "lazy";
    }
    img.src = SPRITES[key];
    img.alt = "";
    img.draggable = false;
    img.className = "buddy-sprite-img";
    if (key === "sit") img.classList.add("is-active");
    spriteStage.appendChild(img);
    spriteImgs[key] = img;
  });

  // Reflejo rojo LED sutil sobre su pierna/zapatilla izquierda cuando está sentado en la PS5
  const ledBounceEl = document.createElement("div");
  ledBounceEl.className = "buddy-led-bounce";
  ledBounceEl.setAttribute("aria-hidden", "true");
  spriteStage.appendChild(ledBounceEl);

  buddy.appendChild(bubble);
  buddy.appendChild(shadowEl);
  buddy.appendChild(seatAoEl);
  buddy.appendChild(spriteStage);
  document.body.appendChild(buddy);

  function showSprite(key) {
    if (currentSpriteKey === key || !spriteImgs[key]) return;
    prevSpriteKey = currentSpriteKey;
    spriteBlendStart = performance.now();
    if (spriteImgs[currentSpriteKey]) {
      spriteImgs[currentSpriteKey].classList.remove("is-active");
    }
    spriteImgs[key].classList.add("is-active");
    currentSpriteKey = key;
  }

  // Partículas suaves (corazones y notas musicales)
  const fxCanvas = document.createElement("canvas");
  fxCanvas.id = "pixel-buddy-fx";
  fxCanvas.className = "pixel-buddy-fx";
  fxCanvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(fxCanvas);
  const fxCtx = fxCanvas.getContext("2d");

  let fxParticles = [];
  let fxCanvasDirty = false;

  function resizeFx() {
    const mobileNow =
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      window.innerWidth <= 820;
    const dpr = mobileNow ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = window.innerWidth * dpr;
    fxCanvas.height = window.innerHeight * dpr;
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const nextSize = computeBuddySize();
    BUDDY_W = nextSize.w;
    BUDDY_H = nextSize.h;
    buddy.style.width = `${BUDDY_W}px`;
    buddy.style.height = `${BUDDY_H}px`;
    invalidateSeatCache();
    if (state && state.mode !== "sitting") {
      const c = clampToViewport(state.x, state.y);
      state.x = c.x;
      state.y = c.y;
    }
  }
  window.addEventListener("resize", resizeFx);

  function spawnBuddyFx(x, y, type, count) {
    const colors = ["#C81E2B", "#E0313F", "#1D191A", "#F06570"];
    const finalCount = isMobileLite ? Math.max(2, Math.ceil(count * 0.6)) : count;
    for (let i = 0; i < finalCount; i++) {
      fxParticles.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 70,
        vy: -(55 + Math.random() * 65),
        swayPhase: Math.random() * Math.PI * 2,
        type: type === "mix" ? (Math.random() < 0.55 ? "heart" : "note") : type,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 13 + Math.random() * 5,
        age: 0,
        maxAge: 0.9 + Math.random() * 0.45
      });
    }
    fxCanvasDirty = true;
  }

  function stepFx(dt) {
    if (fxParticles.length === 0) {
      if (fxCanvasDirty) {
        fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        fxCanvasDirty = false;
      }
      return;
    }
    fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    fxParticles = fxParticles.filter((p) => {
      p.age += dt;
      if (p.age >= p.maxAge) return false;
      p.x += (p.vx + Math.sin(p.age * 5 + p.swayPhase) * 18) * dt;
      p.y += p.vy * dt;
      p.vy *= Math.pow(0.45, dt);
      const t = p.age / p.maxAge;
      const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, alpha);
      fxCtx.fillStyle = p.color;
      fxCtx.font = `700 ${Math.round(p.size)}px sans-serif`;
      fxCtx.textAlign = "center";
      fxCtx.fillText(p.type === "heart" ? "♥" : "♪", p.x, p.y);
      fxCtx.restore();
      return true;
    });
    fxCanvasDirty = true;
  }

  function damp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
  }

  // =========================================================
  // ESTADO Y FÍSICA FLUIDA
  // =========================================================
  const state = {
    mode: "sitting", // sitting | jumping | hopping_seat | walking | waving | dancing | dragged
    seatKind: "joystick", // joystick | game
    seatGameIndex: 0,
    hopFromX: 0,
    hopFromY: 0,
    hopStartAt: 0,
    hopDurationMs: 460,
    hopTargetIndex: 0,
    hopMessage: null,
    lastActiveView: "intro", // intro | songs | yes
    x: window.innerWidth / 2 - BUDDY_W / 2,
    y: 100,
    vx: 0,
    vy: 0,
    targetX: null,
    targetY: null,
    walkCurveSign: 1,
    walkPhase: 0,
    facing: 1, // -1 izquierda | 1 derecha (cambia pose 3/4 real sin espejar la remera!)
    dancePattern: 0,
    sitStartedAt: performance.now(),
    sitDurationMs: 4200,
    waveUntil: 0,
    wasMusicPlaying: false,
    lastBeatIndex: -1,
    nextPatternBeat: 6,
    excitedUntil: 0,
    isDragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
    dragMoved: false,
    dragStartX: 0,
    dragStartY: 0,
    lastDragX: 0,
    lastDragY: 0,
    dragVelX: 0,
    dragVelY: 0,
    visX: 0,
    visY: 0,
    visTilt: 0,
    visYaw: 0,
    visPitch: 0,
    visScaleX: 1,
    visScaleY: 1,
    squishImpulse: 0,
    shadowOpacity: 0,
    shadowScale: 1
  };

  const GUIDE_DURATION_MS = 7000;
  const GUIDE_GAP_MS = 650;
  let bubbleTimer = null;
  let bubbleVisibleUntil = 0;
  let guideTimers = [];

  function clearGuideTimers() {
    while (guideTimers.length > 0) {
      clearTimeout(guideTimers.pop());
    }
  }

  function say(text, durationMs) {
    const dur = durationMs || GUIDE_DURATION_MS;
    bubble.textContent = text;
    bubble.classList.add("is-visible");
    bubble.setAttribute("aria-hidden", "false");
    bubbleVisibleUntil = performance.now() + dur;
    if (bubbleTimer) clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => {
      bubble.classList.remove("is-visible");
      bubble.setAttribute("aria-hidden", "true");
    }, dur);
  }

  // Guion interactivo de 7 segundos por pantalla: Agus guía paso a paso todo el regalo
  const VIEW_GUIDES = {
    intro: [
      "¡Hola! Yo te guío en este regalo y te cuento cómo va esto ♥",
      "Ella trabajó mucho para esta sorpresa y pensó cada detalle para vos ♥",
      "Tip secreto: probá tocar el corazón del medio del joystick PS5 😉",
      "Cuando estés listo, apretá el botón rojo X del joystick para empezar ▶"
    ],
    songs: [
      "¡Llegamos al Soundtrack! Ella compuso estas 2 canciones pensando en vos ♪",
      "Dale Play a 'Tu sonrisa' (español o inglés) y mirá cómo me pongo los lentes 😎",
      "Mientras suena la música, tocá el botón rojo '¡Apretame!' abajo ♥"
    ],
    contract: [
      "¡Llegaste al Save Room! Acá es donde guardás nuestra partida 2027 ♥",
      "Leé la hoja con calma... probá tocar la cinta de tinta o la hierba verde 😉",
      "Cuando confirmes, la máquina guarda el contrato y desbloquea la última sorpresa ♥"
    ],
    yes: [
      "¡Sabía que ibas a decir que Sí! Me siento acá así leés tranquilo ♥",
      "Ella armó esta carta con nuestros juegos favoritos y todo su amor ♥",
      "Si me tocás, salto de un juego a otro. ¡Espero que te haya gustado! ♥"
    ]
  };

  function runViewGuide(viewName, initialDelayMs) {
    clearGuideTimers();
    const script = VIEW_GUIDES[viewName];
    if (!script || !script.length) return;

    let offset = initialDelayMs || 500;
    script.forEach((line) => {
      const id = setTimeout(() => {
        if (getActiveViewName() !== viewName) return;
        say(line, GUIDE_DURATION_MS);
      }, offset);
      guideTimers.push(id);
      offset += GUIDE_DURATION_MS + GUIDE_GAP_MS;
    });
  }

  function isMusicPlaying() {
    return Boolean(document.querySelector(".ps5-music-console.is-playing, .song-card.is-playing"));
  }

  function getActiveViewName() {
    const vYes = document.getElementById("view-yes");
    if (vYes && vYes.classList.contains("view-active")) return "yes";
    const vContract = document.getElementById("view-contract");
    if (vContract && vContract.classList.contains("view-active")) return "contract";
    const vSongs = document.getElementById("view-songs");
    if (vSongs && vSongs.classList.contains("view-active")) return "songs";
    return "intro";
  }

  function getGameThumbs() {
    return Array.from(document.querySelectorAll("#view-yes .letter-game-block"));
  }

  function getJoystickSeatPoint() {
    const viewIntro = document.getElementById("view-intro");
    const svg = document.getElementById("ps5-controller");
    if (!viewIntro || !viewIntro.classList.contains("view-active") || !svg) {
      return null;
    }
    const rect = svg.getBoundingClientRect();
    if (rect.width < 60 || rect.height < 60) return null;
    // Sentado en el hombro derecho superior del DualSense (al lado de la luz LED roja,
    // dejando completamente libres el touchpad y los botones △ ○ □ ×!)
    return {
      x: rect.left + rect.width * 0.71 - BUDDY_W / 2,
      y: rect.top + rect.height * 0.056 - BUDDY_H * 0.703,
      rect
    };
  }

  let lastSeatedVisualKey = "";
  function syncSeatedVisualStates() {
    const seatedOnPs5 = state.mode === "sitting" && state.seatKind === "joystick";
    const seatedOnGame = state.mode === "sitting" && state.seatKind === "game";
    const key = `${seatedOnPs5 ? 1 : 0}:${seatedOnGame ? state.seatGameIndex : -1}`;
    if (key === lastSeatedVisualKey) return;
    lastSeatedVisualKey = key;

    buddy.classList.toggle("is-seated-ps5", seatedOnPs5);
    buddy.classList.toggle("is-seated-game", seatedOnGame);
    const svg = document.getElementById("ps5-controller");
    if (svg) {
      svg.classList.toggle("has-agus-seated", seatedOnPs5);
    }
    const blocks = getGameThumbs();
    blocks.forEach((b, idx) => {
      b.classList.toggle("is-agus-active", seatedOnGame && idx === state.seatGameIndex);
    });
  }

  function getGameSeatPoint(index) {
    if (getActiveViewName() !== "yes") return null;
    const blocks = getGameThumbs();
    if (!blocks.length) return null;
    const safeIdx = ((index % blocks.length) + blocks.length) % blocks.length;
    const el = blocks[safeIdx];
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 30) return null;

    // Sentado prolijamente SOBRE el borde superior sólido de la tarjeta del juego (como una repisa real):
    // así nunca queda cortado por el borde rosa ni flotando sobre los logos o personajes de las fotos!
    const insetRight = Math.min(76, Math.max(44, rect.width * 0.14));
    return {
      x: rect.right - insetRight - BUDDY_W / 2,
      y: rect.top - BUDDY_H * 0.72,
      rect,
      index: safeIdx
    };
  }

  let cachedSeatPoint = null;
  let cachedSeatAt = 0;

  function invalidateSeatCache() {
    cachedSeatPoint = null;
    cachedSeatAt = 0;
  }

  function getCurrentSeatPoint(force) {
    const now = performance.now();
    if (!force && cachedSeatPoint && now - cachedSeatAt < 320) {
      return cachedSeatPoint;
    }
    cachedSeatPoint =
      state.seatKind === "game"
        ? getGameSeatPoint(state.seatGameIndex)
        : getJoystickSeatPoint();
    cachedSeatAt = now;
    return cachedSeatPoint;
  }

  function sitOnGameCover(index, message, animateEntry) {
    const seat = getGameSeatPoint(index);
    if (!seat) return false;
    state.mode = "sitting";
    state.seatKind = "game";
    state.seatGameIndex = seat.index;
    state.x = seat.x;
    state.y = seat.y;
    state.vx = 0;
    state.vy = 0;
    if (animateEntry) {
      state.visY = -30;
    }
    state.squishImpulse = 0.07;
    showSprite(isMusicPlaying() ? "sit_shades" : "sit");
    if (message) say(message, 2200);
    return true;
  }

  function hopToGameCover(nextIdx, message) {
    const targetSeat = getGameSeatPoint(nextIdx);
    if (!targetSeat) return false;
    state.mode = "hopping_seat";
    state.seatKind = "game";
    state.hopFromX = state.x;
    state.hopFromY = state.y;
    state.hopStartAt = performance.now();
    state.hopDurationMs = 440;
    state.hopTargetIndex = targetSeat.index;
    state.hopMessage = message || null;
    state.squishImpulse = -0.08;
    showSprite(isMusicPlaying() ? "dance2_shades" : "wave");
    spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 18, "heart", 4);
    return true;
  }

  // =========================================================
  // PRIORIDAD A BOTONES INTERACTIVOS (AGUS NUNCA BLOQUEA CLICS)
  // =========================================================
  const INTERACTIVE_SELECTOR = [
    "button",
    "a",
    "input",
    "select",
    "textarea",
    "label",
    '[role="button"]:not(#pixel-agustin)',
    ".ps5-btn",
    ".play-btn",
    ".seek-slider",
    ".mini-play-btn",
    ".letter-game-thumb",
    ".polaroid-frame",
    ".cameo-actor",
    ".re-prop-btn",
    ".re-welcome-garland",
    ".typewriter-machine-wrap",
    ".lightbox.is-open"
  ].join(", ");

  const PROTECTED_BUTTON_SELECTOR = [
    ".btn-primary-cta",
    ".arcade-cta-btn",
    ".ps-back-btn",
    ".btn-choice",
    ".re-prop-btn",
    ".re-welcome-garland",
    ".save-room-decision-dock",
    ".typewriter-machine-wrap",
    ".typewriter-paper",
    ".play-btn",
    ".transport-play-btn",
    ".transport-side-btn",
    ".track-tab",
    ".seek-slider",
    "#ps5-btn-x",
    "#ps5-btn-ps",
    ".mini-player.is-visible",
    ".back-link",
    ".yes-action-btn"
  ].join(", ");

  let hasMousePos = false;
  let lastMouseX = -9999;
  let lastMouseY = -9999;
  let touchPassThroughActive = false;
  let touchPassThroughTimer = null;
  let cachedProtectedRects = [];
  let lastProtectedRefresh = 0;

  function isPointOverBuddy(clientX, clientY) {
    return (
      clientX >= state.x &&
      clientX <= state.x + BUDDY_W &&
      clientY >= state.y &&
      clientY <= state.y + BUDDY_H
    );
  }

  function getInteractiveUnderPoint(clientX, clientY) {
    let stack = [];
    if (typeof document.elementsFromPoint === "function") {
      stack = document.elementsFromPoint(clientX, clientY);
    } else {
      const prevPE = buddy.style.pointerEvents;
      buddy.style.pointerEvents = "none";
      const single = document.elementFromPoint(clientX, clientY);
      buddy.style.pointerEvents = prevPE;
      if (single) stack = [single];
    }

    for (let i = 0; i < stack.length; i++) {
      const el = stack[i];
      if (!el || el === buddy || buddy.contains(el)) continue;
      const hit = typeof el.closest === "function" ? el.closest(INTERACTIVE_SELECTOR) : null;
      if (!hit || hit === buddy) continue;
      if (hit.closest && hit.closest(".view-hidden")) continue;
      return hit;
    }
    return null;
  }

  function updatePassThroughAt(clientX, clientY) {
    if (state.isDragging) {
      buddy.classList.remove("is-pass-through", "is-yielding");
      return null;
    }
    const under = getInteractiveUnderPoint(clientX, clientY);
    if (under) {
      buddy.classList.add("is-pass-through");
      buddy.classList.toggle("is-yielding", isPointOverBuddy(clientX, clientY));
      return under;
    }
    if (!touchPassThroughActive) {
      buddy.classList.remove("is-pass-through", "is-yielding");
    }
    return null;
  }

  function getProtectedButtonRects(force) {
    const now = performance.now();
    if (!force && now - lastProtectedRefresh < 180) {
      return cachedProtectedRects;
    }
    lastProtectedRefresh = now;
    const rects = [];
    const nodes = document.querySelectorAll(PROTECTED_BUTTON_SELECTOR);
    const pad = 10;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.closest && el.closest(".view-hidden")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) {
        continue;
      }
      rects.push({
        left: r.left - pad,
        top: r.top - pad,
        right: r.right + pad,
        bottom: r.bottom + pad
      });
    }
    cachedProtectedRects = rects;
    return rects;
  }

  function rectOverlapArea(x, y, w, h, r) {
    const ox = Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left));
    if (ox <= 0) return 0;
    const oy = Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top));
    return ox * oy;
  }

  function totalOverlapWithProtected(x, y, rects) {
    let total = 0;
    for (let i = 0; i < rects.length; i++) {
      total += rectOverlapArea(x, y, BUDDY_W, BUDDY_H, rects[i]);
    }
    return total;
  }

  function clampToViewport(x, y) {
    const pad = 10;
    const maxX = Math.max(pad, window.innerWidth - BUDDY_W - pad);
    const maxY = Math.max(pad, window.innerHeight - BUDDY_H - pad);
    return {
      x: Math.min(maxX, Math.max(pad, x)),
      y: Math.min(maxY, Math.max(pad, y))
    };
  }

  function pickNewTarget(extraAvoidRect) {
    const padX = 16;
    const padY = 58;
    const w = Math.max(80, window.innerWidth - BUDDY_W - padX * 2);
    const h = Math.max(80, window.innerHeight - BUDDY_H - padY * 2);

    const rects = getProtectedButtonRects(true).slice();
    // En pantallas amplias (compu/tablet), Agus evita pararse encima de la consola de música o del contrato
    // y camina/baila libremente por los costados para NO tapar nunca el texto!
    if (window.innerWidth >= 780) {
      const centerCards = document.querySelectorAll(
        "#view-songs.view-active .ps5-music-console, #view-contract.view-active .save-room-stage, #view-contract.view-active .re-welcome-garland"
      );
      centerCards.forEach((card) => {
        const cr = card.getBoundingClientRect();
        if (cr.width > 40 && cr.height > 40) {
          rects.push({
            left: cr.left - 14,
            top: cr.top - 14,
            right: cr.right + 14,
            bottom: cr.bottom + 14
          });
        }
      });
    }
    if (extraAvoidRect) {
      rects.push({
        left: extraAvoidRect.left - 18,
        top: extraAvoidRect.top - 18,
        right: extraAvoidRect.right + 18,
        bottom: extraAvoidRect.bottom + 18
      });
    }

    let bestX = padX + Math.random() * w;
    let bestY = padY + Math.random() * h;
    let bestScore = Infinity;

    for (let i = 0; i < 24; i++) {
      const cx = padX + Math.random() * w;
      const cy = padY + Math.random() * h;
      const overlap = totalOverlapWithProtected(cx, cy, rects);
      const distFromCur = Math.hypot(cx - state.x, cy - state.y);
      const tooClosePenalty = distFromCur < 120 ? (120 - distFromCur) * 8 : 0;
      const score = overlap * 12 + tooClosePenalty;
      if (score < bestScore) {
        bestScore = score;
        bestX = cx;
        bestY = cy;
        if (overlap === 0 && distFromCur >= 140) break;
      }
    }

    state.targetX = bestX;
    state.targetY = bestY;
    state.walkCurveSign = Math.random() < 0.5 ? -1 : 1;
  }

  function getWalkSpriteKey() {
    // Mantiene la pose 3/4 coherente con la dirección de avance (cero saltos bruscos de imagen!)
    return state.facing >= 0 ? "walk_right" : "walk_left";
  }

  function nudgeAwayFromRect(rect) {
    if (state.mode === "sitting" || state.mode === "dragged" || state.mode === "jumping") return;
    pickNewTarget(rect);
    if (!isMusicPlaying() && state.mode === "waving") {
      state.mode = "walking";
      showSprite(getWalkSpriteKey());
    }
  }

  const waveGreetings = [
    "Ella trabajó mucho para esta sorpresa ♥",
    "¡Espero que te guste todo lo que armó para vos! ♥",
    "Cuidó cada detalle pensando en vos ♥",
    "¿Ya probaste todos los botones? ¡Seguí explorando! ▶",
    "Ella te ama mucho ♥"
  ];
  let waveCursor = 0;

  function startWaving(customMessage, durationMs) {
    state.mode = "waving";
    state.waveUntil = performance.now() + (durationMs || 3200);
    state.squishImpulse = -0.04;
    showSprite("wave");
    // Si ya hay un mensaje guía activo en pantalla, no interrumpirlo salvo que sea un mensaje explícito
    if (customMessage) {
      say(customMessage, durationMs || GUIDE_DURATION_MS);
    } else if (performance.now() > bubbleVisibleUntil) {
      const text = waveGreetings[waveCursor % waveGreetings.length];
      waveCursor += 1;
      say(text, GUIDE_DURATION_MS);
    }
  }

  function hopOffJoystick() {
    if (state.mode !== "sitting") return;
    const musicOn = isMusicPlaying();
    state.mode = "jumping";
    const dir = Math.random() < 0.5 ? -1 : 1;
    state.vx = dir * (135 + Math.random() * 50);
    state.vy = -305;
    state.squishImpulse = -0.08;
    state.jumpTargetY = Math.min(
      window.innerHeight - BUDDY_H - 26,
      state.y + 155 + Math.random() * 85
    );
    if (musicOn) {
      showSprite("dance2_shades");
      say("¡Escuchá el temazo que te hizo! ♪", GUIDE_DURATION_MS);
      spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 22, "note", 6);
    } else {
      showSprite("wave");
      if (performance.now() > bubbleVisibleUntil) {
        say("Ella trabajó mucho para esta sorpresa ♥", GUIDE_DURATION_MS);
      }
      spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 22, "heart", 3);
    }
  }

  // =========================================================
  // INTERACCIÓN CON MOUSE Y TÁCTIL
  // =========================================================
  const ravePhrases = [
    "¡Qué temazo te compuso! Ella hizo la letra y la pista para vos ♪",
    "¡Espero que te guste! Después bajá y tocá el botón '¡Apretame!' ♥",
    "¡Subí el volumen, esto es arte! ¡A bailar techno! ♫",
    "¡Ella trabajó un montón en estas canciones para vos! ♪"
  ];
  const calmTapPhrases = [
    "¡Hola! Yo te guío: apretá la X del joystick o explorá cada pantalla ♥",
    "Ella trabajó mucho para esta sorpresa, ¡espero te guste! ♥",
    "Dale Play a las canciones para verme poner los lentes y bailar ♪",
    "Acordate de tocar el botón rojo '¡Apretame!' para la misión final ♥",
    "¡Apretá Sí en el contrato 2027, eh! 😉"
  ];
  let phraseCursor = 0;

  buddy.addEventListener("pointerdown", (e) => {
    // Si hay un botón/control interactivo debajo de donde tocó el usuario,
    // el botón SIEMPRE tiene prioridad (PC y celular): dejamos pasar el toque y corremos a Agus!
    const under = getInteractiveUnderPoint(e.clientX, e.clientY);
    if (under) {
      e.preventDefault();
      e.stopPropagation();

      touchPassThroughActive = true;
      buddy.classList.add("is-pass-through", "is-yielding");
      if (touchPassThroughTimer) clearTimeout(touchPassThroughTimer);
      touchPassThroughTimer = setTimeout(() => {
        touchPassThroughActive = false;
        if (hasMousePos) {
          updatePassThroughAt(lastMouseX, lastMouseY);
        } else {
          buddy.classList.remove("is-pass-through", "is-yielding");
        }
      }, 420);

      if (under.tagName === "INPUT" && under.type === "range") {
        const r = under.getBoundingClientRect();
        if (r.width > 0) {
          const min = Number(under.min) || 0;
          const max = Number(under.max) || 100;
          const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
          under.value = String(min + ratio * (max - min));
          under.dispatchEvent(new Event("input", { bubbles: true }));
          under.dispatchEvent(new Event("change", { bubbles: true }));
        }
      } else {
        under.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            view: window,
            clientX: e.clientX,
            clientY: e.clientY
          })
        );
      }

      nudgeAwayFromRect(under.getBoundingClientRect());
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    buddy.setPointerCapture(e.pointerId);

    state.isDragging = true;
    state.dragMoved = false;
    state.dragStartX = e.clientX;
    state.dragStartY = e.clientY;
    state.lastDragX = e.clientX;
    state.lastDragY = e.clientY;
    state.dragVelX = 0;
    state.dragVelY = 0;
    state.dragOffsetX = e.clientX - state.x;
    state.dragOffsetY = e.clientY - state.y;
  });

  buddy.addEventListener("pointermove", (e) => {
    if (!state.isDragging) return;
    const dx = e.clientX - state.dragStartX;
    const dy = e.clientY - state.dragStartY;
    if (!state.dragMoved && Math.hypot(dx, dy) > 7) {
      state.dragMoved = true;
      state.mode = "dragged";
      buddy.classList.add("is-dragging");
      state.squishImpulse = -0.06;
      showSprite(isMusicPlaying() ? "dance2_shades" : "wave");
      say("¡Epaaa! Cuidame que costé trabajo 😂", 1900);
    }
    if (state.dragMoved) {
      state.dragVelX = e.clientX - state.lastDragX;
      state.dragVelY = e.clientY - state.lastDragY;
      state.lastDragX = e.clientX;
      state.lastDragY = e.clientY;
      const pos = clampToViewport(
        e.clientX - state.dragOffsetX,
        e.clientY - state.dragOffsetY
      );
      state.x = pos.x;
      state.y = pos.y;
    }
  });

  function finishDrag(e) {
    if (!state.isDragging) return;
    state.isDragging = false;
    buddy.classList.remove("is-dragging");
    try {
      buddy.releasePointerCapture(e.pointerId);
    } catch (_) {}

    const musicOn = isMusicPlaying();

    if (!state.dragMoved) {
      if (state.mode === "sitting") {
        // En la carta romántica ("Sí"), tocarlo hace que salte a sentarse en el siguiente juego (sin molestar la lectura!)
        if (state.seatKind === "game" && getActiveViewName() === "yes") {
          const gameNotes = [
            "¡El mejor equipo en It Takes Two! ♥",
            "Conectados por el mismo hilo ♥",
            "Ella pensó en cada juego nuestro ♥",
            "¡Sin fatality esta vez! Espero te guste 😂"
          ];
          const nextIdx = (state.seatGameIndex + 1) % Math.max(1, getGameThumbs().length);
          hopToGameCover(nextIdx, gameNotes[nextIdx % gameNotes.length]);
          return;
        }
        hopOffJoystick();
        return;
      }

      if (musicOn) {
        state.excitedUntil = performance.now() + 2600;
        state.dancePattern = (state.dancePattern + 1) % 3;
        const msg = ravePhrases[phraseCursor % ravePhrases.length];
        phraseCursor += 1;
        say(msg, GUIDE_DURATION_MS);
        spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 18, "mix", 8);
        showSprite("dance2_shades");
        state.vy = -255;
        state.squishImpulse = -0.09;
        state.mode = "jumping";
        state.jumpTargetY = Math.min(window.innerHeight - BUDDY_H - 14, state.y + 8);
      } else {
        const msg = calmTapPhrases[phraseCursor % calmTapPhrases.length];
        phraseCursor += 1;
        startWaving(msg, GUIDE_DURATION_MS);
        state.squishImpulse = 0.07;
        spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 18, "heart", 5);
      }
      return;
    }

    // Si estamos en la carta romántica, permitir sentarlo sobre cualquiera de las 4 portadas de juegos
    if (getActiveViewName() === "yes") {
      const thumbs = getGameThumbs();
      let closestIdx = -1;
      let closestDist = 140;
      thumbs.forEach((_, idx) => {
        const gs = getGameSeatPoint(idx);
        if (!gs) return;
        const d = Math.hypot(state.x - gs.x, state.y - gs.y);
        if (d < closestDist) {
          closestDist = d;
          closestIdx = idx;
        }
      });
      if (closestIdx !== -1) {
        sitOnGameCover(closestIdx, "Me quedo acá así leés tranquilo ♥");
        return;
      }
      // Incluso si lo soltás en otro lado de la carta, vuelve a sentarse en el juego más cercano para no tapar el texto!
      sitOnGameCover(state.seatGameIndex, "Te lo hizo con mucho amor ♥");
      return;
    }

    const seat = getJoystickSeatPoint();
    if (seat) {
      const distToSeat = Math.hypot(state.x - seat.x, state.y - seat.y);
      if (distToSeat < 120) {
        state.mode = "sitting";
        state.seatKind = "joystick";
        state.x = seat.x;
        state.y = seat.y;
        state.vx = 0;
        state.vy = 0;
        state.squishImpulse = 0.08;
        state.sitStartedAt = performance.now();
        state.sitDurationMs = 4600;
        showSprite(musicOn ? "sit_shades" : "sit");
        say("¡Espero que te guste esta sorpresa! ♥", 2400);
        return;
      }
    }

    state.squishImpulse = 0.09;
    if (musicOn) {
      state.mode = "dancing";
      state.excitedUntil = performance.now() + 2000;
      showSprite("dance2_shades");
      pickNewTarget();
      spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 24, "note", 5);
      say("¡Seguimos bailando tu canción! ♪", 2000);
    } else {
      startWaving("Ella trabajó mucho para esto ♥", 2400);
    }
  }

  buddy.addEventListener("pointerup", finishDrag);
  buddy.addEventListener("pointercancel", finishDrag);

  function handleGlobalPointer(clientX, clientY, isTap) {
    if (state.isDragging || state.mode === "sitting" || state.mode === "jumping") return;

    const cx = state.x + BUDDY_W / 2;
    const cy = state.y + BUDDY_H / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const musicOn = isMusicPlaying();

    if (isTap) {
      const goal = clampToViewport(clientX - BUDDY_W / 2, clientY - BUDDY_H / 2);
      state.targetX = goal.x;
      state.targetY = goal.y;
      if (!musicOn && state.mode === "waving") {
        state.mode = "walking";
        showSprite(getWalkSpriteKey());
      }
      if (musicOn && dist < 190) {
        state.excitedUntil = performance.now() + 1800;
        spawnBuddyFx(cx, state.y + 18, "note", 3);
      }
    } else if (dist < 200 && dist > 48) {
      const goal = clampToViewport(clientX - BUDDY_W / 2, clientY - BUDDY_H / 2);
      state.targetX = goal.x;
      state.targetY = goal.y;
      if (!musicOn && state.mode === "waving") {
        state.mode = "walking";
        showSprite(getWalkSpriteKey());
      }
    }
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "mouse") {
        hasMousePos = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        const under = updatePassThroughAt(e.clientX, e.clientY);
        if (under) return;
        if (
          e.target &&
          typeof e.target.closest === "function" &&
          e.target.closest(".ps5-music-console, .song-card, .proposal-letter, .ps5-controller-wrap, .mini-player")
        ) {
          return;
        }
        handleGlobalPointer(e.clientX, e.clientY, false);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target === buddy || buddy.contains(e.target)) return;
      if (getInteractiveUnderPoint(e.clientX, e.clientY)) return;
      if (
        e.target &&
        typeof e.target.closest === "function" &&
        e.target.closest(".ps5-music-console, .song-card, .proposal-letter, .ps5-controller-wrap, .mini-player")
      ) {
        return;
      }
      handleGlobalPointer(e.clientX, e.clientY, true);
    },
    { passive: true }
  );

  // =========================================================
  // BUCLE PRINCIPAL FLUIDO (60 / 120 / 144 FPS)
  // =========================================================
  function initPosition() {
    const seat = getJoystickSeatPoint();
    if (seat) {
      state.mode = "sitting";
      state.seatKind = "joystick";
      state.x = seat.x;
      state.y = seat.y;
      // Entrada suave cayendo a sentarse justo cuando termina de encender el joystick PS5
      state.visY = -44;
      state.squishImpulse = -0.06;
      state.sitStartedAt = performance.now() + 500;
      showSprite("sit");
      setTimeout(() => {
        state.squishImpulse = 0.08;
      }, 420);
      // Arranca la presentación guiada de 7s por frase apenas aparece Agus!
      runViewGuide("intro", 850);
    } else {
      state.mode = "walking";
      state.x = window.innerWidth - BUDDY_W - 28;
      state.y = window.innerHeight - BUDDY_H - 34;
      showSprite(getWalkSpriteKey());
      pickNewTarget();
      runViewGuide(getActiveViewName(), 700);
    }
    syncSeatedVisualStates();
  }

  let lastFrameTime = performance.now();

  function tick(now) {
    if (document.hidden) {
      lastFrameTime = now;
      requestAnimationFrame(tick);
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    const musicOn = isMusicPlaying();
    const activeView = getActiveViewName();

    // Detectar cambio de pantalla -> activar la guía de 7s de esa vista y reubicar a Agus
    if (activeView !== state.lastActiveView) {
      invalidateSeatCache();
      state.lastActiveView = activeView;
      if (activeView === "yes") {
        // Sentarse tranquilo en la portada de It Takes Two con aterrizaje suave
        setTimeout(() => {
          if (getActiveViewName() === "yes") {
            sitOnGameCover(0, null, true);
            runViewGuide("yes", 250);
          }
        }, 140);
      } else {
        if (state.mode === "sitting" && state.seatKind === "game") {
          state.seatKind = "joystick";
          if (activeView === "intro") {
            const js = getJoystickSeatPoint();
            if (js) {
              state.x = js.x;
              state.y = js.y;
              state.sitStartedAt = now;
              state.sitDurationMs = 5200;
            }
          } else {
            state.mode = musicOn ? "dancing" : "walking";
            state.x = Math.max(16, window.innerWidth - BUDDY_W - 24);
            state.y = Math.max(80, window.innerHeight - BUDDY_H - 40);
            pickNewTarget();
          }
        } else if (activeView === "songs" || activeView === "contract") {
          setTimeout(() => {
            if (state.mode === "walking" || state.mode === "waving" || state.mode === "dancing") {
              pickNewTarget();
              if (!isMusicPlaying() && state.mode === "waving") {
                state.mode = "walking";
                showSprite(getWalkSpriteKey());
              }
            }
          }, 90);
        }
        runViewGuide(activeView, 450);
      }
    }

    // Cambio automático al dar Play o Pausar una canción
    if (musicOn !== state.wasMusicPlaying) {
      state.wasMusicPlaying = musicOn;
      state.squishImpulse = -0.07;
      if (musicOn) {
        state.excitedUntil = now + 3000;
        clearGuideTimers();
        if (state.mode === "sitting") {
          showSprite("sit_shades");
          say("¡Lentes puestos! Ella hizo letra y pista pensando en vos ♪", GUIDE_DURATION_MS);
        } else {
          if (state.mode === "walking" || state.mode === "waving") {
            state.mode = "dancing";
            pickNewTarget();
          }
          showSprite("dance2_shades");
          say("¡Lentes puestos! Ella hizo esta canción para vos ♪ ¡A bailar!", GUIDE_DURATION_MS);
          if (getActiveViewName() === "songs") {
            const nextTip = setTimeout(() => {
              if (getActiveViewName() === "songs") {
                say("Mientras escuchás, tocá el botón rojo '¡Apretame!' abajo ♥", GUIDE_DURATION_MS);
              }
            }, GUIDE_DURATION_MS + GUIDE_GAP_MS);
            guideTimers.push(nextTip);
          }
        }
        spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 18, "note", 9);
      } else {
        if (state.mode === "dancing") {
          startWaving("Sin lentes ♥ ¡Espero que te haya gustado la canción!", GUIDE_DURATION_MS);
        } else if (state.mode === "sitting") {
          showSprite("sit");
          say("Sin lentes ♥ ¡Espero que te guste!", GUIDE_DURATION_MS);
        } else {
          showSprite("wave");
          say("Sin lentes ♥", 3000);
        }
      }
    }

    const excited = musicOn && now < state.excitedUntil;
    const bpm = 136;
    const beatMs = 60000 / bpm;
    const beatFloat = now / beatMs;
    const beatIndex = Math.floor(beatFloat);
    const beatPhase = beatFloat - beatIndex;

    // En cada 2 beats techno alternar poses 3D reales CON LENTES (fluido, sin parpadeo brusco!)
    if (beatIndex !== state.lastBeatIndex) {
      state.lastBeatIndex = beatIndex;
      if (state.mode === "dancing" && musicOn && beatIndex % 2 === 0) {
        if (beatIndex >= state.nextPatternBeat) {
          state.dancePattern = (state.dancePattern + 1) % 3;
          state.nextPatternBeat = beatIndex + 8;
        }
        const halfStep = Math.floor(beatIndex / 2) % 3;
        const danceKeys = ["dance1_shades", "dance3_shades", "dance2_shades"];
        showSprite(danceKeys[(halfStep + state.dancePattern) % 3]);
        spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 14, "mix", 2);
      }
    }

    // Física de traslación
    if (state.mode === "sitting") {
      showSprite(musicOn ? "sit_shades" : "sit");
      const seat = getCurrentSeatPoint();
      if (!seat) {
        hopOffJoystick();
      } else {
        state.x = seat.x;
        state.y = seat.y;
        state.vx = 0;
        state.vy = 0;
        // En el joystick PS5 se baja después de unos segundos; en las fotos de los juegos se queda quietito!
        if (state.seatKind === "joystick" && now - state.sitStartedAt >= state.sitDurationMs) {
          hopOffJoystick();
        }
      }
    } else if (state.mode === "hopping_seat") {
      // Salto parabólico fluido de una portada de juego a la siguiente (sin teletransporte!)
      const dest = getGameSeatPoint(state.hopTargetIndex);
      const rawT = Math.min(1, (now - state.hopStartAt) / Math.max(1, state.hopDurationMs));
      const ease = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
      if (!dest || rawT >= 1) {
        sitOnGameCover(state.hopTargetIndex, state.hopMessage, false);
      } else {
        const arcH = 68 * 4 * rawT * (1 - rawT);
        state.x = state.hopFromX + (dest.x - state.hopFromX) * ease;
        state.y = state.hopFromY + (dest.y - state.hopFromY) * ease - arcH;
        state.vx = (dest.x - state.hopFromX) * 2.2;
        state.vy = 0;
      }
    } else if (state.mode === "jumping") {
      state.vy += 980 * dt;
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      const clamped = clampToViewport(state.x, state.y);
      state.x = clamped.x;
      if (
        state.y >= (state.jumpTargetY || window.innerHeight - BUDDY_H - 26) ||
        state.y >= window.innerHeight - BUDDY_H - 12
      ) {
        state.y = Math.min(window.innerHeight - BUDDY_H - 12, state.y);
        state.vx *= 0.35;
        state.vy = 0;
        state.squishImpulse = 0.1;
        if (musicOn) {
          state.mode = "dancing";
          showSprite("dance1_shades");
          pickNewTarget();
        } else {
          startWaving(null, 2800);
        }
      }
    } else if (state.mode === "waving") {
      showSprite("wave");
      state.vx = damp(state.vx, 0, 10, dt);
      state.vy = damp(state.vy, 0, 10, dt);
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      if (now >= state.waveUntil) {
        state.mode = "walking";
        showSprite(getWalkSpriteKey());
        pickNewTarget();
      }
    } else if (state.mode === "walking") {
      if (state.targetX === null || state.targetY === null) {
        pickNewTarget();
      }
      const dx = state.targetX - state.x;
      const dy = state.targetY - state.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 14) {
        startWaving(null, 2400);
      } else {
        const arriveFactor = Math.min(1, dist / 95);
        const speed = 32 + 58 * arriveFactor;
        const nx = dx / dist;
        const ny = dy / dist;
        const curveStrength = Math.sin(arriveFactor * Math.PI) * 0.22 * state.walkCurveSign;
        const dirX = nx - ny * curveStrength;
        const dirY = ny + nx * curveStrength;

        state.vx = damp(state.vx, dirX * speed, 4.6, dt);
        state.vy = damp(state.vy, dirY * speed, 4.6, dt);
        state.x += state.vx * dt;
        state.y += state.vy * dt;

        if (Math.abs(state.vx) > 14) {
          state.facing = state.vx > 0 ? 1 : -1;
        }

        const curSpeed = Math.hypot(state.vx, state.vy);
        state.walkPhase += (curSpeed * 0.115) * dt;
        showSprite(getWalkSpriteKey());
      }
      const clamped = clampToViewport(state.x, state.y);
      state.x = clamped.x;
      state.y = clamped.y;
    } else if (state.mode === "dancing") {
      if (state.targetX === null || state.targetY === null) {
        pickNewTarget();
      }
      const dx = state.targetX - state.x;
      const dy = state.targetY - state.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 20) {
        pickNewTarget();
      } else {
        const arriveFactor = Math.min(1, dist / 90);
        const groovePulse = 0.72 + 0.48 * Math.sin(beatPhase * Math.PI);
        const speed = (70 + 84 * arriveFactor) * groovePulse;
        const nx = dx / dist;
        const ny = dy / dist;
        const curveStrength = Math.sin(beatFloat * Math.PI * 0.5) * 0.28;
        const dirX = nx - ny * curveStrength;
        const dirY = ny + nx * curveStrength;

        state.vx = damp(state.vx, dirX * speed, 5.5, dt);
        state.vy = damp(state.vy, dirY * speed, 5.5, dt);
        state.x += state.vx * dt;
        state.y += state.vy * dt;
      }
      const clamped = clampToViewport(state.x, state.y);
      state.x = clamped.x;
      state.y = clamped.y;
    }

    // Si Agus está libre (caminando, saludando o bailando) y queda tapando un botón importante,
    // se desvía solito hacia espacio libre para no estorbar nunca.
    if (state.mode === "waving" || state.mode === "walking" || state.mode === "dancing") {
      const protectedRects = getProtectedButtonRects(false);
      let pushX = 0;
      let pushY = 0;
      let blocked = false;
      const buddyCx = state.x + BUDDY_W * 0.5;
      const buddyCy = state.y + BUDDY_H * 0.5;

      for (let i = 0; i < protectedRects.length; i++) {
        const r = protectedRects[i];
        if (rectOverlapArea(state.x, state.y, BUDDY_W, BUDDY_H, r) > 0) {
          blocked = true;
          const rCx = (r.left + r.right) * 0.5;
          const rCy = (r.top + r.bottom) * 0.5;
          let dx = buddyCx - rCx;
          let dy = buddyCy - rCy;
          const d = Math.hypot(dx, dy) || 1;
          pushX += dx / d;
          pushY += dy / d;
        }
      }

      if (blocked) {
        if (state.mode === "waving") {
          state.mode = musicOn ? "dancing" : "walking";
          showSprite(musicOn ? "dance1_shades" : getWalkSpriteKey());
          pickNewTarget();
        } else {
          const pLen = Math.hypot(pushX, pushY) || 1;
          state.vx += (pushX / pLen) * 260 * dt;
          state.vy += (pushY / pLen) * 260 * dt;
          if (
            state.targetX !== null &&
            state.targetY !== null &&
            totalOverlapWithProtected(state.targetX, state.targetY, protectedRects) > 0
          ) {
            pickNewTarget();
          }
        }
      }
    }

    // Re-evaluar transparencia de paso si el mouse quieto quedó sobre un botón por donde pasa Agus
    if (
      hasMousePos &&
      !state.isDragging &&
      (isPointOverBuddy(lastMouseX, lastMouseY) || buddy.classList.contains("is-yielding"))
    ) {
      updatePassThroughAt(lastMouseX, lastMouseY);
    }

    syncSeatedVisualStates();
    state.squishImpulse = damp(state.squishImpulse, 0, 11, dt);

    // Transformaciones fluidas con profundidad 3D (perspectiva + giro Y/X + resorte)
    const tSec = now * 0.001;
    let targetVisX = 0, targetVisY = 0, targetTilt = 0;
    let targetYaw = 0, targetPitch = 0;
    let targetScaleX = 1, targetScaleY = 1;
    let targetShadowOp = 1, targetShadowSc = 1;

    if (state.mode === "sitting") {
      const seatScale = state.seatKind === "game" ? 0.76 : 0.9;
      const breathe = Math.sin(tSec * (musicOn ? 7.2 : 2.2));
      targetVisY = breathe * (musicOn ? 2.0 : 1.1);
      targetTilt = Math.sin(tSec * (musicOn ? 4.5 : 1.3)) * (musicOn ? 3.0 : 1.4);
      targetYaw = Math.sin(tSec * (musicOn ? 3.6 : 0.9)) * (musicOn ? 8 : 5);
      targetPitch = breathe * 2.5;
      targetScaleY = seatScale * (1 + breathe * 0.012);
      targetScaleX = seatScale * (1 - breathe * 0.008);
      targetShadowOp = 0;
    } else if (state.mode === "dragged") {
      const dragLean = Math.max(-18, Math.min(18, state.dragVelX * 1.05));
      state.dragVelX = damp(state.dragVelX, 0, 10, dt);
      targetTilt = dragLean + Math.sin(tSec * 7.5) * 3.2;
      targetYaw = Math.max(-22, Math.min(22, dragLean * 1.1));
      targetPitch = 6;
      targetScaleY = 1.045;
      targetScaleX = 0.965;
      targetShadowOp = 0;
    } else if (state.mode === "jumping" || state.mode === "hopping_seat") {
      targetTilt = Math.max(-12, Math.min(12, state.vx * 0.04));
      targetYaw = Math.max(-16, Math.min(16, state.vx * 0.06));
      targetPitch = state.mode === "hopping_seat" ? -6 : Math.max(-12, Math.min(12, -state.vy * 0.03));
      const hopScale = state.mode === "hopping_seat" ? 0.85 : 1;
      targetScaleY = hopScale * 1.05;
      targetScaleX = hopScale * 0.96;
      targetShadowOp = 0;
    } else if (state.mode === "waving") {
      const sway = Math.sin(tSec * 4.6);
      targetVisY = -Math.abs(sway) * 1.8;
      targetTilt = sway * 3.6;
      targetYaw = sway * 8.5;
      targetPitch = Math.cos(tSec * 2.3) * 2.5;
      targetScaleY = 1 + Math.abs(sway) * 0.015;
      targetScaleX = 1 - Math.abs(sway) * 0.008;
      targetShadowOp = 1;
      targetShadowSc = 0.98;
    } else if (state.mode === "walking") {
      const speedNorm = Math.min(1, Math.hypot(state.vx, state.vy) / 68);
      const stepSin = Math.sin(state.walkPhase);
      const stepArc = Math.abs(stepSin);
      targetVisX = stepSin * 2.4 * speedNorm;
      targetVisY = -stepArc * 6.2 * speedNorm;
      const velocityLean = Math.max(-4.5, Math.min(4.5, state.vx * 0.045));
      targetTilt = velocityLean + stepSin * 3.2 * speedNorm;
      targetYaw = state.facing * 9 * speedNorm + stepSin * 7.5 * speedNorm;
      targetPitch = (state.vy * 0.045) + (stepArc - 0.4) * 4 * speedNorm;
      targetScaleY = 1 + (stepArc - 0.35) * 0.036 * speedNorm;
      targetScaleX = 1 - (stepArc - 0.35) * 0.022 * speedNorm;
      targetShadowOp = 1;
      targetShadowSc = 1 - stepArc * 0.11 * speedNorm;
    } else {
      // MODO TECHNO A TODO RITMO (con las 3 poses reales con lentes + giro 3D!)
      const hop = Math.pow(Math.sin(beatPhase * Math.PI), 0.85);
      const groove = Math.sin(beatFloat * Math.PI);
      targetVisX = groove * 3.5;
      targetVisY = -hop * (excited ? 14 : 11);
      const velocityLean = Math.max(-5, Math.min(5, state.vx * 0.025));
      targetTilt = velocityLean + groove * (excited ? 7.5 : 6.0);
      targetYaw = groove * (excited ? 16 : 12);
      targetPitch = (hop - 0.4) * 9;
      targetScaleY = 1 + (hop - 0.38) * 0.088;
      targetScaleX = 1 - (hop - 0.38) * 0.056;
      targetShadowOp = 1;
      targetShadowSc = 1 - hop * 0.25;
    }

    state.visX = damp(state.visX, targetVisX, 14, dt);
    state.visY = damp(state.visY, targetVisY, 15, dt);
    state.visTilt = damp(state.visTilt, targetTilt, 12, dt);
    state.visYaw = damp(state.visYaw, targetYaw, 11, dt);
    state.visPitch = damp(state.visPitch, targetPitch, 11, dt);
    state.visScaleX = damp(state.visScaleX, targetScaleX + state.squishImpulse, 14, dt);
    state.visScaleY = damp(state.visScaleY, targetScaleY - state.squishImpulse, 14, dt);
    state.shadowOpacity = damp(state.shadowOpacity, targetShadowOp, 10, dt);
    state.shadowScale = damp(state.shadowScale, targetShadowSc, 14, dt);

    buddy.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;
    const wantBelow = state.y < 64;
    const wantLeft = state.x < 95;
    const wantRight = state.x + BUDDY_W > window.innerWidth - 95;
    if (wantBelow !== state._prevBelow) {
      state._prevBelow = wantBelow;
      buddy.classList.toggle("bubble-below", wantBelow);
    }
    if (wantLeft !== state._prevLeft) {
      state._prevLeft = wantLeft;
      buddy.classList.toggle("bubble-align-left", wantLeft);
    }
    if (wantRight !== state._prevRight) {
      state._prevRight = wantRight;
      buddy.classList.toggle("bubble-align-right", wantRight);
    }
    if (isMobileLite) {
      spriteStage.style.transform =
        `translate3d(${state.visX.toFixed(1)}px, ${state.visY.toFixed(1)}px, 0) ` +
        `rotate(${state.visTilt.toFixed(1)}deg) ` +
        `scale(${state.visScaleX.toFixed(3)}, ${state.visScaleY.toFixed(3)})`;
    } else {
      spriteStage.style.transform =
        `perspective(680px) translate3d(${state.visX.toFixed(2)}px, ${state.visY.toFixed(2)}px, 0) ` +
        `rotateY(${state.visYaw.toFixed(2)}deg) rotateX(${state.visPitch.toFixed(2)}deg) rotate(${state.visTilt.toFixed(2)}deg) ` +
        `scale(${state.visScaleX.toFixed(3)}, ${state.visScaleY.toFixed(3)})`;
    }
    shadowEl.style.opacity = state.shadowOpacity.toFixed(2);
    shadowEl.style.transform = `translateX(-50%) scale(${state.shadowScale.toFixed(2)})`;

    // 1) Si hay un modelo real .glb/.fbx cargado en assets/personaje/3d/, usar Three.js PBR 3D real!
    if (threeActive && threeEngine) {
      let cursorLookX = 0;
      let cursorLookY = 0;
      if (hasMousePos) {
        const bCx = state.x + BUDDY_W * 0.5;
        const bCy = state.y + BUDDY_H * 0.38;
        cursorLookX = Math.max(-1, Math.min(1, (lastMouseX - bCx) / 260));
        cursorLookY = Math.max(-1, Math.min(1, (lastMouseY - bCy) / 260));
      }
      threeEngine.resize(BUDDY_W, BUDDY_H);
      threeEngine.update({
        dt,
        tSec,
        beatPhase,
        mode: state.mode,
        vx: state.vx,
        vy: state.vy,
        musicOn,
        seatedOnPs5: state.mode === "sitting" && state.seatKind === "joystick",
        cursorLookX,
        cursorLookY
      });
    } else if (buddyFluidCtx) {
      // 2) Nivel A: Motor fluido 60fps 2D (conserva 100% la carita exacta + parpadeo real + movimiento continuo + crossfade)
      const curImg = spriteImgs[currentSpriteKey];
      if (curImg && curImg.complete && curImg.naturalWidth > 0) {
        if (!buddyFluidActive) {
          buddyFluidActive = true;
          spriteStage.classList.add("has-fluid-2d");
        }
        syncFluidCanvasSize();
        buddyFluidCtx.clearRect(0, 0, BUDDY_W, BUDDY_H);

        const rawMix = Math.max(0, Math.min(1, (now - spriteBlendStart) / SPRITE_BLEND_MS));
        const mixT = 1 - Math.pow(1 - rawMix, 2); // ease-out suave

        if (prevSpriteKey !== currentSpriteKey && mixT < 0.99) {
          drawFluidPose(buddyFluidCtx, prevSpriteKey, 1 - mixT, tSec, beatFloat, state.mode);
          drawFluidPose(buddyFluidCtx, currentSpriteKey, mixT, tSec, beatFloat, state.mode);
        } else {
          drawFluidPose(buddyFluidCtx, currentSpriteKey, 1, tSec, beatFloat, state.mode);
        }
      }
    }

    stepFx(dt);
    requestAnimationFrame(tick);
  }

  // Salto automático de Agus entre las tarjetas de juegos a medida que se baja/sube leyendo la carta ("Sí")
  let lastScrollHopAt = 0;
  const scrollGameNotes = [
    "¡El mejor equipo en It Takes Two! ♥",
    "Dos personas tirando del mismo hilo ♥",
    "¡Acompañándote en cada mapa de Dead Space! ♥",
    "11 a 5 en colosos... ¡pero juntos ganamos siempre! 😄",
    "¡Sin fatality esta vez! Ella te ama mucho ♥"
  ];

  function checkAutoHopOnScroll() {
    if (getActiveViewName() !== "yes") return;
    if (state.mode !== "sitting" || state.seatKind !== "game" || state.isDragging) return;
    const now = performance.now();
    if (now - lastScrollHopAt < 580) return;

    const thumbs = getGameThumbs();
    if (thumbs.length < 2) return;

    // Elegir la portada visible más cercana a la zona cómoda de lectura (36% de la pantalla).
    // Si hay dos portadas lado a lado (Call of Duty + Mortal Kombat), preferimos la derecha para no estorbar.
    const idealY = window.innerHeight * 0.36;
    let bestIdx = -1;
    let bestDist = Infinity;

    thumbs.forEach((el, idx) => {
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 30) return;
      if (r.top < 78 || r.top > window.innerHeight * 0.78) return;
      const dist = Math.abs(r.top - idealY);
      // Si están a la misma altura (fila dúo), desempatar a favor del índice derecho (idx mayor)
      if (dist < bestDist - 8 || (Math.abs(dist - bestDist) <= 8 && idx > bestIdx)) {
        bestDist = dist;
        bestIdx = idx;
      }
    });

    if (bestIdx !== -1 && bestIdx !== state.seatGameIndex) {
      lastScrollHopAt = now;
      const msg = now > bubbleVisibleUntil ? scrollGameNotes[bestIdx % scrollGameNotes.length] : null;
      hopToGameCover(bestIdx, msg);
    }
  }

  let scrollRafPending = false;
  window.addEventListener(
    "scroll",
    () => {
      if (state.mode !== "sitting" || scrollRafPending) return;
      scrollRafPending = true;
      requestAnimationFrame(() => {
        scrollRafPending = false;
        if (state.mode === "sitting") {
          const seat = getCurrentSeatPoint(true);
          if (seat) {
            state.x = seat.x;
            state.y = seat.y;
            buddy.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0)`;
          }
          checkAutoHopOnScroll();
        }
      });
    },
    { passive: true }
  );

  resizeFx();

  if (document.readyState === "complete") {
    initPosition();
    requestAnimationFrame(tick);
  } else {
    window.addEventListener("load", () => {
      initPosition();
      requestAnimationFrame(tick);
    });
  }
})();
