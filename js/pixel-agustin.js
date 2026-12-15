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

  function computeBuddySize() {
    const small = window.innerWidth < 520 || window.innerHeight < 560;
    return small ? { w: 94, h: 126 } : { w: 120, h: 160 };
  }

  let { w: BUDDY_W, h: BUDDY_H } = computeBuddySize();

  const SPRITES = {
    sit: "assets/personaje/agus-sit.png",
    walk: "assets/personaje/agus-dance-1.png",
    wave: "assets/personaje/agus-wave.png",
    sit_shades: "assets/personaje/agus-sit-shades.png",
    dance1_shades: "assets/personaje/agus-dance-1-shades.png",
    dance2_shades: "assets/personaje/agus-dance-2-shades.png",
    dance3_shades: "assets/personaje/agus-dance-3-shades.png"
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

  const spriteStage = document.createElement("div");
  spriteStage.className = "buddy-sprite-stage";

  // Pre-cargar las poses intactas para crossfade suave sin parpadeo
  const spriteImgs = {};
  Object.keys(SPRITES).forEach((key) => {
    const img = document.createElement("img");
    img.src = SPRITES[key];
    img.alt = "";
    img.draggable = false;
    img.className = "buddy-sprite-img";
    if (key === "sit") img.classList.add("is-active");
    spriteStage.appendChild(img);
    spriteImgs[key] = img;
  });

  buddy.appendChild(bubble);
  buddy.appendChild(shadowEl);
  buddy.appendChild(spriteStage);
  document.body.appendChild(buddy);

  let currentSpriteKey = "sit";
  function showSprite(key) {
    if (currentSpriteKey === key || !spriteImgs[key]) return;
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

  function resizeFx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = window.innerWidth * dpr;
    fxCanvas.height = window.innerHeight * dpr;
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const nextSize = computeBuddySize();
    BUDDY_W = nextSize.w;
    BUDDY_H = nextSize.h;
    buddy.style.width = `${BUDDY_W}px`;
    buddy.style.height = `${BUDDY_H}px`;
    if (state && state.mode !== "sitting") {
      const c = clampToViewport(state.x, state.y);
      state.x = c.x;
      state.y = c.y;
    }
  }
  window.addEventListener("resize", resizeFx);

  function spawnBuddyFx(x, y, type, count) {
    const colors = ["#C81E2B", "#E0313F", "#1D191A", "#F06570"];
    for (let i = 0; i < count; i++) {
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
  }

  function stepFx(dt) {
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
  }

  function damp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
  }

  // =========================================================
  // ESTADO Y FÍSICA FLUIDA
  // =========================================================
  const state = {
    mode: "sitting", // sitting | jumping | walking | waving | dancing | dragged
    seatKind: "joystick", // joystick | game
    seatGameIndex: 0,
    lastActiveView: "intro", // intro | songs | yes
    x: window.innerWidth / 2 - BUDDY_W / 2,
    y: 100,
    vx: 0,
    vy: 0,
    targetX: null,
    targetY: null,
    walkCurveSign: 1,
    walkPhase: 0,
    dancePattern: 0,
    sitStartedAt: performance.now(),
    sitDurationMs: 3800,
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
    visScaleX: 1,
    visScaleY: 1,
    squishImpulse: 0,
    shadowOpacity: 0,
    shadowScale: 1
  };

  let bubbleTimer = null;
  function say(text, durationMs) {
    bubble.textContent = text;
    bubble.classList.add("is-visible");
    bubble.setAttribute("aria-hidden", "false");
    if (bubbleTimer) clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => {
      bubble.classList.remove("is-visible");
      bubble.setAttribute("aria-hidden", "true");
    }, durationMs || 2200);
  }

  function isMusicPlaying() {
    return Boolean(document.querySelector(".song-card.is-playing"));
  }

  function getActiveViewName() {
    const vYes = document.getElementById("view-yes");
    if (vYes && vYes.classList.contains("view-active")) return "yes";
    const vSongs = document.getElementById("view-songs");
    if (vSongs && vSongs.classList.contains("view-active")) return "songs";
    return "intro";
  }

  function getGameThumbs() {
    return Array.from(document.querySelectorAll("#view-yes .letter-game-thumb"));
  }

  function getJoystickSeatPoint() {
    const viewIntro = document.getElementById("view-intro");
    const svg = document.getElementById("ps5-controller");
    if (!viewIntro || !viewIntro.classList.contains("view-active") || !svg) {
      return null;
    }
    const rect = svg.getBoundingClientRect();
    if (rect.width < 60 || rect.height < 60) return null;
    return {
      x: rect.left + rect.width * 0.5 - BUDDY_W / 2,
      y: rect.top + rect.height * 0.13 - BUDDY_H * 0.72,
      rect
    };
  }

  function getGameSeatPoint(index) {
    if (getActiveViewName() !== "yes") return null;
    const thumbs = getGameThumbs();
    if (!thumbs.length) return null;
    const safeIdx = ((index % thumbs.length) + thumbs.length) % thumbs.length;
    const el = thumbs[safeIdx];
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 30) return null;
    // Sentado prolijito sobre el borde superior de la portada del juego (sin tapar el texto)
    return {
      x: rect.left + rect.width * 0.5 - BUDDY_W / 2,
      y: rect.top - BUDDY_H * 0.68,
      rect,
      index: safeIdx
    };
  }

  function getCurrentSeatPoint() {
    if (state.seatKind === "game") {
      return getGameSeatPoint(state.seatGameIndex);
    }
    return getJoystickSeatPoint();
  }

  function sitOnGameCover(index, message) {
    const seat = getGameSeatPoint(index);
    if (!seat) return false;
    state.mode = "sitting";
    state.seatKind = "game";
    state.seatGameIndex = seat.index;
    state.x = seat.x;
    state.y = seat.y;
    state.vx = 0;
    state.vy = 0;
    state.squishImpulse = 0.08;
    showSprite(isMusicPlaying() ? "sit_shades" : "sit");
    if (message) say(message, 2200);
    return true;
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

  function pickNewTarget() {
    const padX = 28;
    const padY = 58;
    const w = Math.max(120, window.innerWidth - BUDDY_W - padX * 2);
    const h = Math.max(120, window.innerHeight - BUDDY_H - padY * 2);
    let bestX = padX + Math.random() * w;
    let bestY = padY + Math.random() * h;
    for (let i = 0; i < 6; i++) {
      const cx = padX + Math.random() * w;
      const cy = padY + Math.random() * h;
      if (Math.hypot(cx - state.x, cy - state.y) > 130) {
        bestX = cx;
        bestY = cy;
        break;
      }
    }
    state.targetX = bestX;
    state.targetY = bestY;
    state.walkCurveSign = Math.random() < 0.5 ? -1 : 1;
  }

  const waveGreetings = [
    "¡Hola! ♥",
    "¡Hey! ¿Todo bien?",
    "Poné play así bailo ♪",
    "Te amo ♥",
    "¡Hola, amor! ♥"
  ];
  let waveCursor = 0;

  function startWaving(customMessage, durationMs) {
    state.mode = "waving";
    state.waveUntil = performance.now() + (durationMs || 2400);
    state.squishImpulse = -0.04;
    showSprite("wave");
    const text = customMessage || waveGreetings[waveCursor % waveGreetings.length];
    if (!customMessage) waveCursor += 1;
    say(text, durationMs || 2200);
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
      say("¡A bailar techno! ♪", 2200);
      spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 22, "note", 6);
    } else {
      showSprite("wave");
      say("¡Hola! ♥", 1900);
      spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 22, "heart", 3);
    }
  }

  // =========================================================
  // INTERACCIÓN CON MOUSE Y TÁCTIL
  // =========================================================
  const ravePhrases = [
    "¡Vamos ese techno! ♪",
    "¡UNTZ UNTZ UNTZ! ♫",
    "¡Subí el volumen! ♪",
    "¡Temazo! ♥",
    "¡A bailar! ♫"
  ];
  const calmTapPhrases = [
    "¡Hola! ♥",
    "Te amo ♥",
    "Poné una canción así bailo ♪",
    "Jugador 1 listo ♥",
    "¡Aguante el 2027! ♥"
  ];
  let phraseCursor = 0;

  buddy.addEventListener("pointerdown", (e) => {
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
      say("¡Epaaa! ¿A dónde vamos?", 1600);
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
            "¡El mejor equipo! ♥",
            "Conectados por el mismo hilo ♥",
            "¡Revancha en Call of Duty!",
            "¡Sin fatality esta vez! 😂"
          ];
          const nextIdx = (state.seatGameIndex + 1) % Math.max(1, getGameThumbs().length);
          sitOnGameCover(nextIdx, gameNotes[nextIdx % gameNotes.length]);
          spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 18, "heart", 4);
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
        say(msg, 2200);
        spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 18, "mix", 8);
        showSprite("dance2_shades");
        state.vy = -255;
        state.squishImpulse = -0.09;
        state.mode = "jumping";
        state.jumpTargetY = Math.min(window.innerHeight - BUDDY_H - 14, state.y + 8);
      } else {
        const msg = calmTapPhrases[phraseCursor % calmTapPhrases.length];
        phraseCursor += 1;
        startWaving(msg, 2400);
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
        sitOnGameCover(closestIdx, "Me quedo quietito acá ♥");
        return;
      }
      // Incluso si lo soltás en otro lado de la carta, vuelve a sentarse en el juego más cercano para no tapar el texto!
      sitOnGameCover(state.seatGameIndex, "Leé tranquilo ♥");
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
        say("Descansando en la PS5 ♥", 2000);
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
      say("¡Seguimos bailando! ♪", 1600);
    } else {
      startWaving("¡Hola de nuevo! ♥", 1900);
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
        showSprite("walk");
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
        showSprite("walk");
      }
    }
  }

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "mouse") {
        handleGlobalPointer(e.clientX, e.clientY, false);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target === buddy || buddy.contains(e.target)) return;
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
      state.x = seat.x;
      state.y = seat.y;
      state.sitStartedAt = performance.now();
      showSprite("sit");
      setTimeout(() => {
        if (state.mode === "sitting") say("Hola ♥", 1900);
      }, 650);
    } else {
      state.mode = "walking";
      state.x = window.innerWidth - BUDDY_W - 28;
      state.y = window.innerHeight - BUDDY_H - 34;
      showSprite("walk");
      pickNewTarget();
    }
  }

  let lastFrameTime = performance.now();

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    const musicOn = isMusicPlaying();
    const activeView = getActiveViewName();

    // Detectar cambio de pantalla (al entrar a la carta "Sí", Agus se sienta quietito en las fotos de los juegos!)
    if (activeView !== state.lastActiveView) {
      state.lastActiveView = activeView;
      if (activeView === "yes") {
        // Sentarse tranquilo en la portada de It Takes Two para poder leer la carta cómodamente
        setTimeout(() => {
          if (getActiveViewName() === "yes") {
            sitOnGameCover(0, "Me siento acá así leés tranquilo ♥");
          }
        }, 120);
      } else if (state.mode === "sitting" && state.seatKind === "game") {
        state.seatKind = "joystick";
        if (activeView === "intro") {
          const js = getJoystickSeatPoint();
          if (js) {
            state.x = js.x;
            state.y = js.y;
            state.sitStartedAt = now;
            state.sitDurationMs = 3800;
          }
        } else {
          state.mode = musicOn ? "dancing" : "walking";
          state.x = Math.max(16, window.innerWidth - BUDDY_W - 24);
          state.y = Math.max(80, window.innerHeight - BUDDY_H - 40);
          pickNewTarget();
        }
      }
    }

    // Cambio automático al dar Play o Pausar una canción
    if (musicOn !== state.wasMusicPlaying) {
      state.wasMusicPlaying = musicOn;
      state.squishImpulse = -0.07;
      if (musicOn) {
        state.excitedUntil = now + 3000;
        if (state.mode === "sitting") {
          showSprite("sit_shades");
          say("¡Lentes puestos! ♪", 2200);
        } else {
          if (state.mode === "walking" || state.mode === "waving") {
            state.mode = "dancing";
            pickNewTarget();
          }
          showSprite("dance2_shades");
          say("¡Lentes puestos! ¡A bailar techno! ♪", 2500);
        }
        spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 18, "note", 9);
      } else {
        if (state.mode === "dancing") {
          startWaving("Sin lentes ♥ ¡Hola!", 2300);
        } else if (state.mode === "sitting") {
          showSprite("sit");
          say("Sin lentes ♥", 1600);
        } else {
          showSprite("wave");
          say("Sin lentes ♥", 1600);
        }
      }
    }

    const excited = musicOn && now < state.excitedUntil;
    const bpm = 136;
    const beatMs = 60000 / bpm;
    const beatFloat = now / beatMs;
    const beatIndex = Math.floor(beatFloat);
    const beatPhase = beatFloat - beatIndex;

    // En cada beat techno, alternar sus 3 poses 3D reales CON LENTES!
    if (beatIndex !== state.lastBeatIndex) {
      state.lastBeatIndex = beatIndex;
      if (state.mode === "dancing" && musicOn) {
        if (beatIndex >= state.nextPatternBeat) {
          state.dancePattern = (state.dancePattern + 1) % 3;
          state.nextPatternBeat = beatIndex + 4;
        }
        const step = beatIndex % 4;
        if (state.dancePattern === 0) {
          showSprite(step % 2 === 0 ? "dance1_shades" : "dance3_shades");
        } else if (state.dancePattern === 1) {
          showSprite(step === 0 || step === 2 ? "dance2_shades" : "dance3_shades");
        } else {
          showSprite(step === 0 ? "dance1_shades" : step === 2 ? "dance2_shades" : "dance3_shades");
        }
        if (beatIndex % 2 === 0) {
          spawnBuddyFx(state.x + BUDDY_W / 2, state.y + 14, "mix", 2);
        }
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
          startWaving("¡Hola! ♥", 1900);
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
        showSprite("walk");
        pickNewTarget();
      }
    } else if (state.mode === "walking") {
      showSprite("walk");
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
        const speed = 28 + 56 * arriveFactor;
        const nx = dx / dist;
        const ny = dy / dist;
        const curveStrength = Math.sin(arriveFactor * Math.PI) * 0.22 * state.walkCurveSign;
        const dirX = nx - ny * curveStrength;
        const dirY = ny + nx * curveStrength;

        state.vx = damp(state.vx, dirX * speed, 4.6, dt);
        state.vy = damp(state.vy, dirY * speed, 4.6, dt);
        state.x += state.vx * dt;
        state.y += state.vy * dt;

        const curSpeed = Math.hypot(state.vx, state.vy);
        state.walkPhase += (curSpeed * 0.1) * dt;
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

    state.squishImpulse = damp(state.squishImpulse, 0, 11, dt);

    // Transformaciones fluidas con resorte
    const tSec = now * 0.001;
    let targetVisX = 0, targetVisY = 0, targetTilt = 0;
    let targetScaleX = 1, targetScaleY = 1;
    let targetShadowOp = 1, targetShadowSc = 1;

    if (state.mode === "sitting") {
      const seatScale = state.seatKind === "game" ? 0.8 : 1;
      const breathe = Math.sin(tSec * (musicOn ? 7.2 : 2.2));
      targetVisY = breathe * (musicOn ? 2.2 : 1.2);
      targetTilt = Math.sin(tSec * (musicOn ? 4.5 : 1.3)) * (musicOn ? 3.2 : 1.6);
      targetScaleY = seatScale * (1 + breathe * 0.012);
      targetScaleX = seatScale * (1 - breathe * 0.008);
      targetShadowOp = 0;
    } else if (state.mode === "dragged") {
      const dragLean = Math.max(-18, Math.min(18, state.dragVelX * 1.05));
      state.dragVelX = damp(state.dragVelX, 0, 10, dt);
      targetTilt = dragLean + Math.sin(tSec * 7.5) * 3.2;
      targetScaleY = 1.045;
      targetScaleX = 0.965;
      targetShadowOp = 0;
    } else if (state.mode === "jumping") {
      targetTilt = Math.max(-12, Math.min(12, state.vx * 0.045));
      targetScaleY = 1.05;
      targetScaleX = 0.96;
      targetShadowOp = 0;
    } else if (state.mode === "waving") {
      const sway = Math.sin(tSec * 4.6);
      targetVisY = -Math.abs(sway) * 1.6;
      targetTilt = sway * 3.8;
      targetScaleY = 1 + Math.abs(sway) * 0.015;
      targetScaleX = 1 - Math.abs(sway) * 0.008;
      targetShadowOp = 1;
      targetShadowSc = 0.98;
    } else if (state.mode === "walking") {
      const speedNorm = Math.min(1, Math.hypot(state.vx, state.vy) / 68);
      const stepSin = Math.sin(state.walkPhase);
      const stepArc = Math.abs(stepSin);
      targetVisX = stepSin * 2.4 * speedNorm;
      targetVisY = -stepArc * 5.2 * speedNorm;
      const velocityLean = Math.max(-4.5, Math.min(4.5, state.vx * 0.045));
      targetTilt = velocityLean + stepSin * 3.0 * speedNorm;
      targetScaleY = 1 + (stepArc - 0.35) * 0.034 * speedNorm;
      targetScaleX = 1 - (stepArc - 0.35) * 0.022 * speedNorm;
      targetShadowOp = 1;
      targetShadowSc = 1 - stepArc * 0.09 * speedNorm;
    } else {
      // MODO TECHNO A TODO RITMO (con las 3 poses reales con lentes!)
      const hop = Math.pow(Math.sin(beatPhase * Math.PI), 0.85);
      const groove = Math.sin(beatFloat * Math.PI);
      targetVisX = groove * 3.5;
      targetVisY = -hop * (excited ? 14 : 11);
      const velocityLean = Math.max(-5, Math.min(5, state.vx * 0.025));
      targetTilt = velocityLean + groove * (excited ? 7.5 : 6.0);
      targetScaleY = 1 + (hop - 0.38) * 0.088;
      targetScaleX = 1 - (hop - 0.38) * 0.056;
      targetShadowOp = 1;
      targetShadowSc = 1 - hop * 0.25;
    }

    state.visX = damp(state.visX, targetVisX, 14, dt);
    state.visY = damp(state.visY, targetVisY, 15, dt);
    state.visTilt = damp(state.visTilt, targetTilt, 12, dt);
    state.visScaleX = damp(state.visScaleX, targetScaleX + state.squishImpulse, 14, dt);
    state.visScaleY = damp(state.visScaleY, targetScaleY - state.squishImpulse, 14, dt);
    state.shadowOpacity = damp(state.shadowOpacity, targetShadowOp, 10, dt);
    state.shadowScale = damp(state.shadowScale, targetShadowSc, 14, dt);

    buddy.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0)`;
    buddy.classList.toggle("bubble-below", state.y < 48);
    spriteStage.style.transform = `translate3d(${state.visX.toFixed(2)}px, ${state.visY.toFixed(2)}px, 0) rotate(${state.visTilt.toFixed(2)}deg) scale(${state.visScaleX.toFixed(3)}, ${state.visScaleY.toFixed(3)})`;
    shadowEl.style.opacity = state.shadowOpacity.toFixed(3);
    shadowEl.style.transform = `translateX(-50%) scale(${state.shadowScale.toFixed(3)})`;

    stepFx(dt);
    requestAnimationFrame(tick);
  }

  window.addEventListener(
    "scroll",
    () => {
      if (state.mode !== "sitting") return;
      const seat = getCurrentSeatPoint();
      if (!seat) return;
      state.x = seat.x;
      state.y = seat.y;
      buddy.style.transform = `translate3d(${state.x.toFixed(2)}px, ${state.y.toFixed(2)}px, 0)`;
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
