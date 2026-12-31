(function () {
  "use strict";

  const cfg = window.PROYECTO_CONFIG;
  if (!cfg) return;

  // Asegurar siempre el tema blanco minimalista + rojo (limpia cualquier preferencia anterior)
  document.documentElement.removeAttribute("data-theme");
  try {
    localStorage.removeItem("agus2027_theme");
  } catch (_) {}

  // =========================================================
  // 1. POBLAR TEXTOS DESDE config.js
  // =========================================================
  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el && typeof value === "string") el.textContent = value;
  };

  if (cfg.portada) {
    setText("svg-intro-label", cfg.portada.etiquetaSuperior);
    setText("intro-subtitle", cfg.portada.subtitulo);
  }

  if (cfg.seccionCanciones) {
    setText("songs-label", cfg.seccionCanciones.etiquetaSuperior);
    setText("songs-title", cfg.seccionCanciones.titulo);
    setText("songs-subtitle", cfg.seccionCanciones.subtitulo);
  }

  setText("btn-open-letter-text", cfg.textoBotonCarta);

  setText("proposal-label", cfg.cartaPropuesta.etiqueta);
  setText("proposal-title", cfg.cartaPropuesta.titulo);
  setText("proposal-question", cfg.cartaPropuesta.pregunta);
  setText("btn-yes", cfg.cartaPropuesta.botonSi);
  setText("btn-no", cfg.cartaPropuesta.botonNo);
  setText("no-toast-text", cfg.cartaPropuesta.mensajeNo);

  setText("yes-stamp", cfg.apartadoSi.sello);
  setText("yes-title", cfg.apartadoSi.titulo);
  const yesSubEl = document.getElementById("yes-subtitle");
  if (yesSubEl) {
    const subTxt = (cfg.apartadoSi.subtitulo || "").trim();
    yesSubEl.textContent = subTxt;
    yesSubEl.hidden = !subTxt;
  }
  setText("letter-saludo", cfg.apartadoSi.saludo);
  setText("letter-firma", cfg.apartadoSi.firma);
  setText("letter-nombre", cfg.apartadoSi.tuNombre);
  setText("letter-fecha", cfg.apartadoSi.fecha);
  setText("gallery-title", cfg.apartadoSi.tituloFotos);

  const paragraphsHost = document.getElementById("letter-paragraphs");
  if (paragraphsHost && Array.isArray(cfg.apartadoSi.parrafosCarta)) {
    paragraphsHost.innerHTML = "";
    cfg.apartadoSi.parrafosCarta.forEach((item) => {
      if (typeof item === "string") {
        const p = document.createElement("p");
        p.textContent = item;
        paragraphsHost.appendChild(p);
        return;
      }

      if (item && Array.isArray(item.imagenes) && item.imagenes.length > 0) {
        const block = document.createElement("div");
        block.className =
          item.imagenes.length > 1
            ? "letter-game-block letter-game-block-duo"
            : "letter-game-block";

        const media = document.createElement("div");
        media.className =
          item.imagenes.length > 1
            ? "letter-game-media letter-game-media-duo"
            : "letter-game-media";

        item.imagenes.forEach((imgCfg) => {
          const thumbBtn = document.createElement("button");
          thumbBtn.type = "button";
          thumbBtn.className = "letter-game-thumb";
          thumbBtn.setAttribute("aria-label", `Ver portada de ${imgCfg.titulo || item.juego || "juego"}`);

          const img = document.createElement("img");
          img.src = imgCfg.archivo;
          img.alt = imgCfg.titulo || item.juego || "Portada del juego";
          img.loading = "lazy";
          thumbBtn.appendChild(img);

          thumbBtn.addEventListener("click", () => {
            openLightbox(imgCfg.archivo, imgCfg.titulo || item.juego || "");
          });
          media.appendChild(thumbBtn);
        });

        const copy = document.createElement("div");
        copy.className = "letter-game-copy";

        if (item.juego) {
          const badge = document.createElement("span");
          badge.className = "letter-game-badge";
          badge.textContent = item.juego;
          copy.appendChild(badge);
        }

        const p = document.createElement("p");
        p.textContent = item.texto || "";
        copy.appendChild(p);

        block.appendChild(media);
        block.appendChild(copy);
        paragraphsHost.appendChild(block);
        return;
      }

      if (item && typeof item.texto === "string") {
        const p = document.createElement("p");
        if (item.destacado) p.className = "letter-highlight";
        p.textContent = item.texto;
        paragraphsHost.appendChild(p);
      }
    });
  }

  // =========================================================
  // 2. NAVEGACIÓN ENTRE VISTAS (PORTADA -> SOUNDTRACK -> CONTRATO -> SÍ)
  // =========================================================
  const viewIntro = document.getElementById("view-intro");
  const viewSongs = document.getElementById("view-songs");
  const viewContract = document.getElementById("view-contract");
  const viewYes = document.getElementById("view-yes");

  const allViews = [viewIntro, viewSongs, viewContract, viewYes];

  function showView(targetView) {
    if (targetView !== viewContract) {
      resetNoButtonPosition();
      resetTypewriterContract();
    } else {
      resetTypewriterContract();
    }
    if (targetView !== viewYes && typeof stopPs5TrophyParade === "function") {
      stopPs5TrophyParade();
    }
    allViews.forEach((v) => {
      if (!v) return;
      const active = v === targetView;
      v.classList.toggle("view-active", active);
      v.classList.toggle("view-hidden", !active);
      v.setAttribute("aria-hidden", String(!active));
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
    syncMiniPlayer();
    if (typeof syncLetterCameos === "function") {
      setTimeout(syncLetterCameos, 120);
    }
  }

  const btnGoSongs = document.getElementById("btn-go-songs");
  const btnBackIntro = document.getElementById("btn-back-intro");
  const btnBackSongsFromContract = document.getElementById("btn-back-songs-from-contract");

  if (btnGoSongs) {
    btnGoSongs.addEventListener("click", () => showView(viewSongs));
  }
  if (btnBackIntro) {
    btnBackIntro.addEventListener("click", () => showView(viewIntro));
  }
  if (btnBackSongsFromContract) {
    btnBackSongsFromContract.addEventListener("click", () => showView(viewSongs));
  }

  // Interactividad avanzada del joystick PS5 DualSense:
  // 1) Inclinación 3D interactiva (parallax) + brillo suave
  // 2) Sticks L3 / R3 móviles de verdad (siguen puntero y se pueden arrastrar)
  // 3) Ondas rojas expansivas al tocar cualquier botón
  // 4) Animación de encendido tipo consola PS5 (Boot)
  // 5) Símbolos PlayStation (△ ○ × □) y corazones flotando en el fondo
  const ps5Controller = document.getElementById("ps5-controller");
  const ps5Glow = document.getElementById("ps5-glow");
  const ps5Sheen = document.getElementById("ps5-sheen");
  const ps5RipplesLayer = document.getElementById("ps5-ripples-layer");
  const ps5Feedback = document.getElementById("ps5-feedback");
  const ps5BtnX = document.getElementById("ps5-btn-x");
  const stickL = document.getElementById("ps5-stick-l");
  const stickR = document.getElementById("ps5-stick-r");
  const stickLCap = document.getElementById("ps5-stick-l-cap");
  const stickRCap = document.getElementById("ps5-stick-r-cap");
  let ps5FeedbackTimer = null;

  const xBadgeSVG =
    '<span class="x-key-badge" aria-label="X"><svg viewBox="0 0 14 14" width="13" height="13" aria-hidden="true"><path d="M2.5 2.5 L11.5 11.5 M11.5 2.5 L2.5 11.5" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" /></svg></span>';
  const defaultPromptHTML = `APRETÁ ${xBadgeSVG} EN EL JOYSTICK PARA CONTINUAR`;

  const ps5Messages = {
    "△": "△ · APRETÁ X PARA ENTRAR",
    "○": "○ · SIEMPRE CON VOS · APRETÁ X",
    "□": "□ · PLAYER 2 LISTO · APRETÁ X",
    "UP": "↑ · SUBÍ EL VOLUMEN · APRETÁ X",
    "DOWN": "↓ · MODO ROMÁNTICO · APRETÁ X",
    "LEFT": "← · RECUERDOS JUNTOS · APRETÁ X",
    "RIGHT": "→ · SIGUIENTE NIVEL · APRETÁ X",
    "L3": "L3 · STICK CONECTADO · APRETÁ X",
    "R3": "R3 · +100 DE AMOR · APRETÁ X",
    "PS": "Te amo",
    "CREATE": "CREATE · GUARDANDO RECUERDO",
    "OPTIONS": "OPTIONS · CONTRATO 2027"
  };

  function spawnPs5Ripple(svgX, svgY) {
    if (!ps5RipplesLayer) return;
    const ns = "http://www.w3.org/2000/svg";
    const ring = document.createElementNS(ns, "circle");
    ring.setAttribute("cx", String(svgX));
    ring.setAttribute("cy", String(svgY));
    ring.setAttribute("r", "24");
    ring.setAttribute("class", "ps5-ripple-ring");
    ps5RipplesLayer.appendChild(ring);
    setTimeout(() => ring.remove(), 600);
  }

  function getElementSvgCenter(el) {
    if (el.dataset.cx && el.dataset.cy) {
      return { x: Number(el.dataset.cx), y: Number(el.dataset.cy) };
    }
    try {
      const box = el.getBBox();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    } catch (_) {
      return { x: 320, y: 180 };
    }
  }

  function triggerNextMenuFromX() {
    if (!ps5Controller) {
      showView(viewSongs);
      return;
    }
    spawnPs5Ripple(794, 235);
    if (ps5BtnX) ps5BtnX.classList.add("is-pressed");
    ps5Controller.classList.add("flash-led");
    setTimeout(() => {
      if (ps5BtnX) ps5BtnX.classList.remove("is-pressed");
      ps5Controller.classList.remove("flash-led");
      showView(viewSongs);
    }, 200);
  }

  // Terminar clase de boot inicial después de la secuencia de encendido
  let bootComplete = false;
  if (ps5Controller) {
    setTimeout(() => {
      ps5Controller.classList.remove("ps5-booting");
      bootComplete = true;
    }, 980);

    ps5Controller.querySelectorAll(".ps5-btn").forEach((el) => {
      el.addEventListener("click", () => {
        if (el.dataset.action === "next-menu") {
          triggerNextMenuFromX();
          return;
        }
        const center = getElementSvgCenter(el);
        spawnPs5Ripple(center.x, center.y);

        el.classList.add("is-pressed");
        ps5Controller.classList.add("flash-led");
        setTimeout(() => {
          el.classList.remove("is-pressed");
          ps5Controller.classList.remove("flash-led");
        }, 180);

        const key = el.dataset.btn;
        if (ps5Feedback && key) {
          const isPsLove = key === "PS";
          ps5Feedback.classList.toggle("is-love", isPsLove);
          ps5Feedback.textContent = ps5Messages[key] || `${key} · APRETÁ × PARA CONTINUAR`;
          if (isPsLove) {
            launchMiniLoveHearts();
          }
          if (ps5FeedbackTimer) clearTimeout(ps5FeedbackTimer);
          ps5FeedbackTimer = setTimeout(() => {
            ps5Feedback.classList.remove("is-love");
            ps5Feedback.innerHTML = defaultPromptHTML;
          }, isPsLove ? 3000 : 2200);
        }
      });
    });

    if (ps5BtnX) {
      ps5BtnX.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerNextMenuFromX();
        }
      });
    }
  }

  // Motor de inclinación 3D interactiva del joystick + sticks analógicos L3/R3 móviles
  const tiltState = {
    targetRx: 0,
    targetRy: 0,
    rx: 0,
    ry: 0,
    pointerNormX: 0,
    pointerNormY: 0,
    activeStick: null, // "L" | "R" | null
    stickDragX: 0,
    stickDragY: 0,
    lX: 0,
    lY: 0,
    rX: 0,
    rY: 0
  };

  function bindAnalogStick(stickEl, which) {
    if (!stickEl) return;
    const maxRadius = 11.5;
    stickEl.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      try {
        stickEl.setPointerCapture(e.pointerId);
      } catch (_) {}
      tiltState.activeStick = which;
      updateStickFromPointer(stickEl, e.clientX, e.clientY, maxRadius);
    });
    stickEl.addEventListener("pointermove", (e) => {
      if (tiltState.activeStick !== which) return;
      updateStickFromPointer(stickEl, e.clientX, e.clientY, maxRadius);
    });
    const release = (e) => {
      if (tiltState.activeStick !== which) return;
      tiltState.activeStick = null;
      tiltState.stickDragX = 0;
      tiltState.stickDragY = 0;
      try {
        stickEl.releasePointerCapture(e.pointerId);
      } catch (_) {}
    };
    stickEl.addEventListener("pointerup", release);
    stickEl.addEventListener("pointercancel", release);
  }

  function updateStickFromPointer(stickEl, clientX, clientY, maxR) {
    const r = stickEl.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const scaleToSvg = 66 / Math.max(20, r.width);
    let dx = (clientX - cx) * scaleToSvg;
    let dy = (clientY - cy) * scaleToSvg;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    tiltState.stickDragX = dx;
    tiltState.stickDragY = dy;
  }

  bindAnalogStick(stickL, "L");
  bindAnalogStick(stickR, "R");

  window.addEventListener(
    "pointermove",
    (e) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      tiltState.pointerNormX = Math.max(-1, Math.min(1, nx));
      tiltState.pointerNormY = Math.max(-1, Math.min(1, ny));
      tiltState.targetRy = tiltState.pointerNormX * 4.8;
      tiltState.targetRx = -tiltState.pointerNormY * 3.8;
    },
    { passive: true }
  );

  // Giroscopio sutil en celular
  window.addEventListener(
    "deviceorientation",
    (e) => {
      if (typeof e.gamma !== "number" || typeof e.beta !== "number") return;
      const gx = Math.max(-1, Math.min(1, e.gamma / 32));
      const gy = Math.max(-1, Math.min(1, (e.beta - 42) / 32));
      tiltState.pointerNormX = gx;
      tiltState.pointerNormY = gy;
      tiltState.targetRy = gx * 4.5;
      tiltState.targetRx = -gy * 3.5;
    },
    { passive: true }
  );

  window.addEventListener("pointerleave", () => {
    tiltState.targetRx = 0;
    tiltState.targetRy = 0;
    tiltState.pointerNormX = 0;
    tiltState.pointerNormY = 0;
  });

  // =========================================================
  // FONDO ANIMADO PLAYSTATION (△ ○ × □ Y CORAZONCITOS)
  // =========================================================
  const isMobileLite =
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
    window.innerWidth <= 820;

  const ambientCanvas = document.getElementById("ps-ambient-canvas");
  const ambientCtx = ambientCanvas ? ambientCanvas.getContext("2d") : null;
  let ambientShapes = [];

  function initAmbientShapes() {
    if (!ambientCanvas) return;
    const mobileNow =
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
      window.innerWidth <= 820;
    const dpr = mobileNow ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    ambientCanvas.width = window.innerWidth * dpr;
    ambientCanvas.height = window.innerHeight * dpr;
    if (ambientCtx) ambientCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // En la carta final necesitamos abundantes △ ○ × □ de PlayStation!
    const count = mobileNow ? 26 : 56;
    const kinds = ["tri", "cir", "cross", "sq", "tri", "cir", "cross", "sq", "heart"];
    ambientShapes = Array.from({ length: count }, (_, idx) => {
      const depth = 0.45 + Math.random() * 0.9;
      return {
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vy: -(11 + Math.random() * 19) * depth,
        vx: (Math.random() - 0.5) * 9,
        size: (9 + Math.random() * 11) * depth,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.45,
        depth,
        kind: kinds[idx % kinds.length],
        isRed: idx % 3 === 0 || kinds[idx % kinds.length] === "heart",
        alpha: 0.09 + depth * 0.1,
        extraForYes: idx >= (mobileNow ? 11 : 24)
      };
    });
  }

  let ambientResizeTimer = null;
  window.addEventListener("resize", () => {
    if (ambientResizeTimer) clearTimeout(ambientResizeTimer);
    ambientResizeTimer = setTimeout(initAmbientShapes, 160);
  });
  initAmbientShapes();

  const PS_ORIGINAL_COLORS = {
    cross: "#3B82F6", // X azul PlayStation
    tri: "#22C55E",   // △ verde PlayStation
    sq: "#EC4899",    // □ rosa PlayStation
    cir: "#EF4444",   // ○ rojo PlayStation
    heart: "#C81E2B"
  };

  // Gyarados voladores en el fondo (misma capa trasera que los símbolos de PlayStation, nunca tapa texto!)
  const ambientGyaradosImg = new Image();
  let ambientGyaradosReady = false;
  ambientGyaradosImg.onload = () => {
    ambientGyaradosReady = true;
  };
  ambientGyaradosImg.src = "assets/pokemon/gyarados.png";

  const flyingGyarados = [
    {
      x: -110,
      yRatio: 0.24,
      dir: 1,
      speed: 44,
      size: 132,
      waveAmp: 34,
      waveFreq: 1.15,
      phase: 0.4,
      depth: 0.85,
      alphaYes: 0.34,
      alphaOther: 0.2
    },
    {
      x: window.innerWidth + 140,
      yRatio: 0.72,
      dir: -1,
      speed: 34,
      size: 98,
      waveAmp: 26,
      waveFreq: 0.9,
      phase: 2.7,
      depth: 0.55,
      alphaYes: 0.24,
      alphaOther: 0.14,
      desktopOnly: true
    }
  ];

  function drawAmbientSymbol(c, shape, usePsColors) {
    const s = shape.size;
    const color = usePsColors
      ? (PS_ORIGINAL_COLORS[shape.kind] || "#C81E2B")
      : (shape.isRed ? "#C81E2B" : "#7F7376");
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = Math.max(usePsColors ? 1.8 : 1.3, s * (usePsColors ? 0.17 : 0.14));
    c.lineCap = "round";
    c.lineJoin = "round";

    if (shape.kind === "cir") {
      c.beginPath();
      c.arc(0, 0, s * 0.45, 0, Math.PI * 2);
      c.stroke();
    } else if (shape.kind === "sq") {
      const half = s * 0.42;
      c.strokeRect(-half, -half, half * 2, half * 2);
    } else if (shape.kind === "cross") {
      const half = s * 0.4;
      c.beginPath();
      c.moveTo(-half, -half);
      c.lineTo(half, half);
      c.moveTo(half, -half);
      c.lineTo(-half, half);
      c.stroke();
    } else if (shape.kind === "tri") {
      const r = s * 0.5;
      c.beginPath();
      c.moveTo(0, -r);
      c.lineTo(r * 0.9, r * 0.75);
      c.lineTo(-r * 0.9, r * 0.75);
      c.closePath();
      c.stroke();
    } else {
      // Corazoncito minimalista
      const h = s * 0.45;
      c.beginPath();
      c.moveTo(0, h * 0.65);
      c.bezierCurveTo(-h * 1.15, -h * 0.25, -h * 0.6, -h * 1.15, 0, -h * 0.4);
      c.bezierCurveTo(h * 0.6, -h * 1.15, h * 1.15, -h * 0.25, 0, h * 0.65);
      c.closePath();
      c.fill();
    }
  }

  let lastPsLoopTime = performance.now();
  let lastAmbientDraw = 0;
  let lastStickLX = 999;
  let lastStickLY = 999;
  let lastStickRX = 999;
  let lastStickRY = 999;
  let lastSheenX = 999;

  function animatePs5AndAmbient(now) {
    if (document.hidden) {
      lastPsLoopTime = now;
      requestAnimationFrame(animatePs5AndAmbient);
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastPsLoopTime) / 1000));
    lastPsLoopTime = now;
    const t = now * 0.001;
    const inIntro = viewIntro && viewIntro.classList.contains("view-active");
    const inYes = viewYes && viewYes.classList.contains("view-active");

    // 1. Actualizar partículas de fondo (en la carta final se encienden los 4 colores originales de PlayStation!)
    const ambientMinInterval = isMobileLite ? 38 : 16;
    if (ambientCtx && now - lastAmbientDraw >= ambientMinInterval) {
      const ambDt = lastAmbientDraw ? Math.min(0.08, (now - lastAmbientDraw) / 1000) : dt;
      lastAmbientDraw = now;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ambientCtx.clearRect(0, 0, w, h);
      const pxShift = isMobileLite ? 0 : tiltState.pointerNormX * 14;
      const pyShift = isMobileLite ? 0 : tiltState.pointerNormY * 10;

      for (const sh of ambientShapes) {
        sh.y += sh.vy * ambDt;
        sh.x += (sh.vx + Math.sin(t * 0.7 + sh.depth * 4) * 5) * ambDt;
        sh.angle += sh.spin * ambDt;

        if (sh.y < -30) {
          sh.y = h + 26;
          sh.x = Math.random() * w;
        }
        if (sh.x < -30) sh.x = w + 26;
        if (sh.x > w + 30) sh.x = -26;

        // En la carta final mostramos abundantes △ ○ × □ en sus 4 colores icónicos de PlayStation;
        // en las demás pantallas mantenemos menos partículas para máxima fluidez!
        if (!inYes && sh.extraForYes) continue;
        if (inYes && sh.kind === "heart") continue;

        ambientCtx.save();
        ambientCtx.globalAlpha = inYes
          ? Math.min(0.42, sh.alpha * 2.25)
          : (inIntro ? sh.alpha : sh.alpha * 0.5);
        ambientCtx.translate(sh.x - pxShift * sh.depth, sh.y - pyShift * sh.depth);
        ambientCtx.rotate(sh.angle);
        drawAmbientSymbol(ambientCtx, sh, inYes);
        ambientCtx.restore();
      }

      // 1b. Gyarados volando suavemente en el fondo (detrás de todas las tarjetas)
      if (ambientGyaradosReady) {
        for (const gy of flyingGyarados) {
          if (gy.desktopOnly && isMobileLite) continue;
          const drawSize = isMobileLite ? gy.size * 0.72 : gy.size;
          gy.x += gy.dir * gy.speed * ambDt;

          const margin = drawSize * 1.15;
          if (gy.dir > 0 && gy.x > w + margin) {
            gy.dir = -1;
            gy.yRatio = 0.16 + Math.random() * 0.66;
            gy.phase = Math.random() * Math.PI * 2;
          } else if (gy.dir < 0 && gy.x < -margin) {
            gy.dir = 1;
            gy.yRatio = 0.16 + Math.random() * 0.66;
            gy.phase = Math.random() * Math.PI * 2;
          }

          const waveY = Math.sin(t * gy.waveFreq + gy.phase) * gy.waveAmp;
          const slope = Math.cos(t * gy.waveFreq + gy.phase) * 0.14;
          const bobScale = 1 + Math.sin(t * 2.1 + gy.phase) * 0.035;
          const drawX = gy.x - pxShift * gy.depth;
          const drawY = h * gy.yRatio + waveY - pyShift * gy.depth;

          ambientCtx.save();
          ambientCtx.globalAlpha = inYes ? gy.alphaYes : gy.alphaOther;
          ambientCtx.translate(drawX, drawY);
          // gyarados.png mira hacia la izquierda por defecto: espejamos al volar hacia la derecha
          ambientCtx.scale((gy.dir > 0 ? -1 : 1) * bobScale, bobScale);
          ambientCtx.rotate(-slope);
          ambientCtx.drawImage(
            ambientGyaradosImg,
            -drawSize / 2,
            -drawSize / 2,
            drawSize,
            drawSize
          );
          ambientCtx.restore();
        }
      }
    }

    // 2. Flotación suave GPU + sticks móviles (sin re-rasterizar SVG innecesariamente en móvil!)
    if (inIntro && ps5Controller && bootComplete) {
      const smooth = 1 - Math.exp(-7.5 * dt);
      const floatY = Math.sin(t * 1.65) * (isMobileLite ? 3.4 : 4.5);

      if (isMobileLite) {
        ps5Controller.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0)`;
      } else {
        const idleRx = Math.sin(t * 1.15) * 1.2;
        const idleRy = Math.cos(t * 0.85) * 1.5;
        tiltState.rx += (tiltState.targetRx + idleRx - tiltState.rx) * smooth;
        tiltState.ry += (tiltState.targetRy + idleRy - tiltState.ry) * smooth;

        ps5Controller.style.transform =
          `translate3d(0, ${floatY.toFixed(2)}px, 0) rotateX(${tiltState.rx.toFixed(2)}deg) rotateY(${tiltState.ry.toFixed(2)}deg)`;

        if (ps5Glow) {
          ps5Glow.style.transform =
            `translate(calc(-50% + ${(tiltState.ry * 2.0).toFixed(1)}px), calc(-50% + ${(-tiltState.rx * 1.8 + floatY * 0.45).toFixed(1)}px))`;
        }

        if (ps5Sheen) {
          const sheenX = Math.round(240 + tiltState.ry * 26);
          if (Math.abs(sheenX - lastSheenX) >= 2) {
            lastSheenX = sheenX;
            ps5Sheen.setAttribute("x", String(sheenX));
          }
        }
      }

      // Sticks analógicos L3 y R3: solo actualizan el SVG cuando realmente se mueven!
      const stickSmooth = 1 - Math.exp(-13 * dt);
      const targetLX =
        tiltState.activeStick === "L"
          ? tiltState.stickDragX
          : isMobileLite ? 0 : tiltState.pointerNormX * 6.5;
      const targetLY =
        tiltState.activeStick === "L"
          ? tiltState.stickDragY
          : isMobileLite ? 0 : tiltState.pointerNormY * 5.6;
      const targetRX =
        tiltState.activeStick === "R"
          ? tiltState.stickDragX
          : isMobileLite ? 0 : tiltState.pointerNormX * 6.5;
      const targetRY =
        tiltState.activeStick === "R"
          ? tiltState.stickDragY
          : isMobileLite ? 0 : tiltState.pointerNormY * 5.6;

      tiltState.lX += (targetLX - tiltState.lX) * stickSmooth;
      tiltState.lY += (targetLY - tiltState.lY) * stickSmooth;
      tiltState.rX += (targetRX - tiltState.rX) * stickSmooth;
      tiltState.rY += (targetRY - tiltState.rY) * stickSmooth;

      if (stickLCap && (Math.abs(tiltState.lX - lastStickLX) > 0.08 || Math.abs(tiltState.lY - lastStickLY) > 0.08)) {
        lastStickLX = tiltState.lX;
        lastStickLY = tiltState.lY;
        stickLCap.setAttribute("transform", `translate(${tiltState.lX.toFixed(1)} ${tiltState.lY.toFixed(1)})`);
      }
      if (stickRCap && (Math.abs(tiltState.rX - lastStickRX) > 0.08 || Math.abs(tiltState.rY - lastStickRY) > 0.08)) {
        lastStickRX = tiltState.rX;
        lastStickRY = tiltState.rY;
        stickRCap.setAttribute("transform", `translate(${tiltState.rX.toFixed(1)} ${tiltState.rY.toFixed(1)})`);
      }
    }

    requestAnimationFrame(animatePs5AndAmbient);
  }
  requestAnimationFrame(animatePs5AndAmbient);

  // Atajo de teclado: apretar X en la portada también avanza
  document.addEventListener("keydown", (e) => {
    if (
      viewIntro &&
      viewIntro.classList.contains("view-active") &&
      (e.key === "x" || e.key === "X")
    ) {
      triggerNextMenuFromX();
    }
  });

  // =========================================================
  // 3. REPRODUCTOR ÚNICO PS5 / SPOTIFY GAMER (2 VERSIONES + ⏮ ▶ ⏭)
  // =========================================================
  const songs = Array.isArray(cfg.canciones) ? cfg.canciones : [];
  const audio = new Audio();
  audio.preload = "metadata";

  let activePlayerIndex = 0;
  let hasStartedPlayback = false;
  let isSeeking = false;

  const musicConsole = document.getElementById("ps5-music-player");
  const playerStatusLabel = document.getElementById("player-status-label");
  const playerTrackCounter = document.getElementById("player-track-counter");
  const playerTrackTitle = document.getElementById("player-track-title");
  const playerTrackNote = document.getElementById("player-track-note");
  const playerSeek = document.getElementById("player-seek");
  const playerTimeCurrent = document.getElementById("player-time-current");
  const playerTimeDuration = document.getElementById("player-time-duration");
  const playerPlayBtn = document.getElementById("player-play-btn");
  const playerPrevBtn = document.getElementById("player-prev-btn");
  const playerNextBtn = document.getElementById("player-next-btn");
  const playerIconPlay = document.getElementById("player-icon-play");
  const playerIconPause = document.getElementById("player-icon-pause");
  const playerWarning = document.getElementById("player-warning");
  const trackTabs = Array.from(document.querySelectorAll("#track-switcher .track-tab"));

  const miniPlayer = document.getElementById("mini-player");
  const miniToggle = document.getElementById("mini-player-toggle");
  const miniTitle = document.getElementById("mini-player-title");
  const miniIconPlay = document.getElementById("mini-icon-play");
  const miniIconPause = document.getElementById("mini-icon-pause");

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  function syncMiniPlayer() {
    if (!miniPlayer) return;
    const inSongsView = viewSongs && viewSongs.classList.contains("view-active");
    const song = songs[activePlayerIndex];
    if (!hasStartedPlayback || !song || inSongsView) {
      miniPlayer.classList.remove("is-visible");
      miniPlayer.setAttribute("aria-hidden", "true");
      return;
    }
    miniTitle.textContent = song.titulo;
    const isPlaying = !audio.paused;
    miniIconPlay.style.display = isPlaying ? "none" : "block";
    miniIconPause.style.display = isPlaying ? "block" : "none";
    miniPlayer.classList.add("is-visible");
    miniPlayer.setAttribute("aria-hidden", "false");
  }

  function syncConsoleUI() {
    const song = songs[activePlayerIndex];
    const playing = !audio.paused;

    if (musicConsole) musicConsole.classList.toggle("is-playing", playing);
    if (playerIconPlay) playerIconPlay.style.display = playing ? "none" : "block";
    if (playerIconPause) playerIconPause.style.display = playing ? "block" : "none";
    if (playerStatusLabel) {
      playerStatusLabel.textContent = playing
        ? "REPRODUCIENDO AHORA"
        : hasStartedPlayback
          ? "EN PAUSA"
          : "LISTO PARA ESCUCHAR";
    }
    if (playerTrackCounter) {
      playerTrackCounter.textContent = `0${activePlayerIndex + 1} / 0${Math.max(1, songs.length)}`;
    }
    if (song) {
      if (playerTrackTitle) playerTrackTitle.textContent = song.titulo;
      if (playerTrackNote) playerTrackNote.textContent = song.nota || "";
      if (playerPlayBtn) {
        playerPlayBtn.setAttribute(
          "aria-label",
          playing ? `Pausar ${song.titulo}` : `Reproducir ${song.titulo}`
        );
      }
    }
    trackTabs.forEach((tab, idx) => {
      const active = idx === activePlayerIndex;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    syncMiniPlayer();
  }

  function updateProgressUI() {
    const duration = audio.duration || 0;
    const current = audio.currentTime || 0;
    const pct = duration > 0 ? (current / duration) * 100 : 0;
    if (playerSeek) {
      playerSeek.value = String(pct);
      playerSeek.style.setProperty("--progress", `${pct}%`);
    }
    if (playerTimeCurrent) playerTimeCurrent.textContent = formatTime(current);
    if (playerTimeDuration && duration > 0) playerTimeDuration.textContent = formatTime(duration);
  }

  function loadTrack(index, autoplay) {
    if (!songs.length) return;
    const nextIdx = ((index % songs.length) + songs.length) % songs.length;
    const song = songs[nextIdx];
    activePlayerIndex = nextIdx;
    audio.src = song.archivo;
    audio.load();
    if (playerWarning) playerWarning.classList.remove("visible");
    if (playerSeek) {
      playerSeek.value = "0";
      playerSeek.style.setProperty("--progress", "0%");
    }
    if (playerTimeCurrent) playerTimeCurrent.textContent = "0:00";
    if (playerTimeDuration) playerTimeDuration.textContent = "0:00";
    syncConsoleUI();

    if (autoplay) {
      hasStartedPlayback = true;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (playerWarning) playerWarning.classList.add("visible");
          syncConsoleUI();
        });
      }
    }
  }

  function togglePlayPause() {
    if (!songs.length) return;
    if (!audio.src) {
      loadTrack(activePlayerIndex, true);
      return;
    }
    if (audio.paused) {
      hasStartedPlayback = true;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (playerWarning) playerWarning.classList.add("visible");
          syncConsoleUI();
        });
      }
    } else {
      audio.pause();
    }
  }

  audio.addEventListener("loadedmetadata", () => {
    if (playerTimeDuration) playerTimeDuration.textContent = formatTime(audio.duration);
  });

  audio.addEventListener("timeupdate", () => {
    if (!isSeeking) updateProgressUI();
  });

  audio.addEventListener("play", () => {
    hasStartedPlayback = true;
    syncConsoleUI();
  });

  audio.addEventListener("pause", syncConsoleUI);

  audio.addEventListener("ended", () => {
    // Al terminar una canción pasa automáticamente a la siguiente versión!
    if (songs.length > 1) {
      loadTrack(activePlayerIndex + 1, true);
    } else {
      syncConsoleUI();
    }
  });

  if (playerPlayBtn) playerPlayBtn.addEventListener("click", togglePlayPause);
  if (playerPrevBtn) {
    playerPrevBtn.addEventListener("click", () => {
      loadTrack(activePlayerIndex - 1, !audio.paused || hasStartedPlayback);
    });
  }
  if (playerNextBtn) {
    playerNextBtn.addEventListener("click", () => {
      loadTrack(activePlayerIndex + 1, !audio.paused || hasStartedPlayback);
    });
  }

  trackTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const idx = Number(tab.dataset.trackIdx);
      if (idx === activePlayerIndex) {
        if (audio.paused) togglePlayPause();
        return;
      }
      loadTrack(idx, !audio.paused || hasStartedPlayback);
    });
  });

  if (playerSeek) {
    playerSeek.addEventListener("input", () => {
      isSeeking = true;
      const pct = Number(playerSeek.value);
      playerSeek.style.setProperty("--progress", `${pct}%`);
      if (Number.isFinite(audio.duration) && audio.duration > 0 && playerTimeCurrent) {
        playerTimeCurrent.textContent = formatTime((pct / 100) * audio.duration);
      }
    });
    playerSeek.addEventListener("change", () => {
      const pct = Number(playerSeek.value);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (pct / 100) * audio.duration;
      }
      isSeeking = false;
    });
  }

  if (miniToggle) {
    miniToggle.addEventListener("click", togglePlayPause);
  }

  if (songs.length > 0) {
    loadTrack(0, false);
  }

  // =========================================================
  // 4. BOTÓN "NECESITO QUE ME APRIETES" -> MENÚ APARTE DEL CONTRATO
  // =========================================================
  const btnOpenLetter = document.getElementById("btn-open-letter");

  if (btnOpenLetter && viewContract) {
    btnOpenLetter.addEventListener("click", () => {
      resetNoButtonPosition();
      showView(viewContract);
    });
  }

  // =========================================================
  // 5. BOTÓN "NO" ESCAPISTA (MOUSE + TÁCTIL) + MENSAJE DE 5s
  // =========================================================
  const btnNo = document.getElementById("btn-no");
  const btnNoHomeParent = btnNo ? btnNo.parentElement : null;
  const proposalFrame = document.querySelector(".proposal-letter-frame");
  const btnYesForAvoid = document.getElementById("btn-yes");
  const noToast = document.getElementById("no-toast");
  const noToastProgress = document.getElementById("no-toast-progress");
  const noToastTimer = document.getElementById("no-toast-timer");

  let noHideTimeout = null;
  let noCountdownInterval = null;
  let lastEscapeAt = 0;

  function resetNoButtonPosition() {
    if (!btnNo) return;
    btnNo.classList.remove("is-escaping");
    btnNo.style.left = "";
    btnNo.style.top = "";
    btnNo.style.width = "";
    if (btnNoHomeParent && btnNo.parentElement !== btnNoHomeParent) {
      btnNoHomeParent.appendChild(btnNo);
    }
  }

  function showNoMessage() {
    const duration = Number(cfg.cartaPropuesta.duracionMensajeNoMs) || 5000;

    if (noHideTimeout) clearTimeout(noHideTimeout);
    if (noCountdownInterval) clearInterval(noCountdownInterval);

    noToast.classList.remove("shake");
    void noToast.offsetWidth;

    noToast.classList.add("is-visible", "shake");
    noToast.setAttribute("aria-hidden", "false");

    noToastProgress.style.transition = "none";
    noToastProgress.style.transform = "scaleX(1)";
    void noToastProgress.offsetWidth;
    noToastProgress.style.transition = `transform ${duration}ms linear`;
    noToastProgress.style.transform = "scaleX(0)";

    let remainingSec = Math.ceil(duration / 1000);
    noToastTimer.textContent = `${remainingSec}s`;

    noCountdownInterval = setInterval(() => {
      remainingSec -= 1;
      if (remainingSec > 0) {
        noToastTimer.textContent = `${remainingSec}s`;
      } else {
        clearInterval(noCountdownInterval);
        noCountdownInterval = null;
      }
    }, 1000);

    noHideTimeout = setTimeout(() => {
      noToast.classList.remove("is-visible", "shake");
      noToast.setAttribute("aria-hidden", "true");
      noHideTimeout = null;
      if (noCountdownInterval) {
        clearInterval(noCountdownInterval);
        noCountdownInterval = null;
      }
    }, duration);
  }

  function escapeNoButton(pointerX, pointerY) {
    if (isSavingContract) return;
    if (!btnNo || !proposalFrame || !viewContract || !viewContract.classList.contains("view-active")) return;
    const now = performance.now();
    if (now - lastEscapeAt < 180) return;
    lastEscapeAt = now;

    const frameRect = proposalFrame.getBoundingClientRect();
    const btnRect = btnNo.getBoundingClientRect();
    const btnW = btnRect.width || 118;
    const btnH = btnRect.height || 44;

    // Anclar el botón DENTRO de .proposal-letter-frame (position: absolute) para que
    // NUNCA siga al usuario al scrollear la página ni tape las canciones!
    if (!btnNo.classList.contains("is-escaping")) {
      const startLeft = btnRect.left - frameRect.left;
      const startTop = btnRect.top - frameRect.top;
      if (btnNo.parentElement !== proposalFrame) {
        proposalFrame.appendChild(btnNo);
      }
      btnNo.style.width = `${Math.round(btnW)}px`;
      btnNo.style.left = `${Math.round(startLeft)}px`;
      btnNo.style.top = `${Math.round(startTop)}px`;
      btnNo.classList.add("is-escaping");
      void btnNo.offsetWidth;
    }

    const pad = 12;
    const minX = pad;
    const maxX = Math.max(minX, frameRect.width - btnW - pad);
    const minY = pad;
    const maxY = Math.max(minY, frameRect.height - btnH - pad);

    const yesRect = btnYesForAvoid ? btnYesForAvoid.getBoundingClientRect() : null;
    const yesLocal = yesRect
      ? {
          left: yesRect.left - frameRect.left,
          right: yesRect.right - frameRect.left,
          top: yesRect.top - frameRect.top,
          bottom: yesRect.bottom - frameRect.top
        }
      : null;

    const px = typeof pointerX === "number" ? pointerX - frameRect.left : btnRect.left - frameRect.left + btnW / 2;
    const py = typeof pointerY === "number" ? pointerY - frameRect.top : btnRect.top - frameRect.top + btnH / 2;
    const curLeft = parseFloat(btnNo.style.left) || 0;
    const curTop = parseFloat(btnNo.style.top) || 0;

    let bestX = minX;
    let bestY = minY;
    let bestScore = -1;

    // Elegir una posición bien lejos del puntero/dedo dentro de la carta y sin tapar "Sí"
    for (let i = 0; i < 36; i++) {
      const cx = minX + Math.random() * (maxX - minX);
      const cy = minY + Math.random() * (maxY - minY);

      if (yesLocal) {
        const overlapsYes =
          cx < yesLocal.right + 12 &&
          cx + btnW > yesLocal.left - 12 &&
          cy < yesLocal.bottom + 12 &&
          cy + btnH > yesLocal.top - 12;
        if (overlapsYes) continue;
      }

      const distPointer = Math.hypot(cx + btnW / 2 - px, cy + btnH / 2 - py);
      const distOld = Math.hypot(cx - curLeft, cy - curTop);
      const score = distPointer + distOld * 0.6;
      if (score > bestScore) {
        bestScore = score;
        bestX = cx;
        bestY = cy;
      }
    }

    btnNo.style.left = `${Math.round(bestX)}px`;
    btnNo.style.top = `${Math.round(bestY)}px`;
    showNoMessage();
  }

  if (btnNo) {
    // En PC: se escapa apenas el puntero toca el botón o se acerca demasiado
    btnNo.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") {
        escapeNoButton(e.clientX, e.clientY);
      }
    });

    // En celular (táctil) o clic rápido: se escapa apenas apoya el dedo
    btnNo.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      escapeNoButton(e.clientX, e.clientY);
    });

    // Fallback por si lo activan con teclado
    btnNo.addEventListener("click", (e) => {
      e.preventDefault();
      escapeNoButton(e.clientX, e.clientY);
    });

    // Detección de proximidad del mouse (se escapa incluso un poquito antes de alcanzarlo!)
    window.addEventListener(
      "pointermove",
      (e) => {
        if (isSavingContract) return;
        if (e.pointerType !== "mouse") return;
        if (!viewContract || !viewContract.classList.contains("view-active")) return;
        const r = btnNo.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        const pad = 26;
        if (
          e.clientX >= r.left - pad &&
          e.clientX <= r.right + pad &&
          e.clientY >= r.top - pad &&
          e.clientY <= r.bottom + pad
        ) {
          escapeNoButton(e.clientX, e.clientY);
        }
      },
      { passive: true }
    );

    window.addEventListener("resize", () => {
      if (btnNo.classList.contains("is-escaping")) {
        resetNoButtonPosition();
      }
    });
  }

  // =========================================================
  // 6. SAVE ROOM TYPEWRITER + SELLO UMBRELLA + APARTADO "SÍ"
  // =========================================================
  const btnYes = document.getElementById("btn-yes");
  const btnBackSongs = document.getElementById("btn-back-songs");
  const btnMoreConfetti = document.getElementById("btn-more-confetti");
  const twPaper = document.getElementById("tw-paper");
  const twMachine = document.getElementById("tw-machine");
  const twKeyS = document.getElementById("tw-key-s");
  const twKeyI = document.getElementById("tw-key-i");
  const twStriker = document.getElementById("tw-striker");
  const twSigText = document.getElementById("tw-sig-text");
  const twSaveNote = document.getElementById("tw-save-note");
  const twCursor = document.getElementById("tw-cursor");
  const decisionDock = document.getElementById("decision-dock");
  const umbrellaStamp = document.getElementById("umbrella-stamp");
  const saveRoomStatus = document.getElementById("save-room-status");
  const rePropFeedback = document.getElementById("re-prop-feedback");
  const propInkRibbon = document.getElementById("prop-ink-ribbon");
  const propGreenHerb = document.getElementById("prop-green-herb");
  const propWelcomeBanner = document.getElementById("prop-welcome-banner");
  const reHerbSparkles = document.getElementById("re-herb-sparkles");

  let isSavingContract = false;
  let saveSequenceTimers = [];
  let reFeedbackTimer = null;
  let sfxCtx = null;

  function getSfxContext() {
    if (sfxCtx) {
      if (sfxCtx.state === "suspended") sfxCtx.resume().catch(() => {});
      return sfxCtx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sfxCtx = new AudioCtx();
      return sfxCtx;
    } catch (_) {
      return null;
    }
  }

  function playTypewriterKeySound() {
    const ctx = getSfxContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      // Clic mecánico seco tipo máquina de escribir vintage
      const bufSize = Math.floor(ctx.sampleRate * 0.022);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.22));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1750 + Math.random() * 650;
      filter.Q.value = 1.6;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
    } catch (_) {}
  }

  function playCarriageDingSound() {
    const ctx = getSfxContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = "sine";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(1920, now);
      osc2.frequency.setValueAtTime(3840, now);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.5);
      osc2.stop(now + 0.5);
    } catch (_) {}
  }

  function playStampThudSound() {
    const ctx = getSfxContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);

      // Golpe seco del sello sobre el papel
      const bufSize = Math.floor(ctx.sampleRate * 0.045);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.2));
      }
      const slap = ctx.createBufferSource();
      slap.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 650;
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.22, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      slap.connect(lp);
      lp.connect(sGain);
      sGain.connect(ctx.destination);
      slap.start(now);
    } catch (_) {}
  }

  function playRePickupSound() {
    const ctx = getSfxContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.07);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } catch (_) {}
  }

  function setReFeedback(text, highlight) {
    if (!rePropFeedback) return;
    if (reFeedbackTimer) clearTimeout(reFeedbackTimer);
    rePropFeedback.textContent = text;
    rePropFeedback.classList.toggle("is-highlight", Boolean(highlight));
    if (highlight) {
      reFeedbackTimer = setTimeout(() => {
        if (!isSavingContract && rePropFeedback) {
          rePropFeedback.textContent = "Save Room listo · Apretá SÍ abajo para firmar y guardar partida";
          rePropFeedback.classList.remove("is-highlight");
        }
      }, 3600);
    }
  }

  function triggerMachineClack() {
    if (!twMachine) return;
    twMachine.classList.remove("is-clacking");
    void twMachine.offsetWidth;
    twMachine.classList.add("is-clacking");
    if (twStriker) {
      twStriker.classList.remove("is-striking");
      void twStriker.offsetWidth;
      twStriker.classList.add("is-striking");
    }
  }

  function pressMechanicalKey(keyEl, holdMs) {
    if (!keyEl) return;
    keyEl.classList.add("is-key-pressed");
    const relId = setTimeout(() => {
      keyEl.classList.remove("is-key-pressed");
    }, holdMs || 240);
    saveSequenceTimers.push(relId);
  }

  function resetTypewriterContract() {
    isSavingContract = false;
    saveSequenceTimers.forEach((id) => clearTimeout(id));
    saveSequenceTimers = [];
    if (twPaper) {
      twPaper.classList.remove("is-feed-1", "is-feed-2", "is-feed-3", "is-stamp-hit");
    }
    if (decisionDock) {
      decisionDock.classList.remove("is-locked");
    }
    if (twKeyS) twKeyS.classList.remove("is-key-pressed");
    if (twKeyI) twKeyI.classList.remove("is-key-pressed");
    if (twStriker) twStriker.classList.remove("is-striking");
    if (twSigText) twSigText.textContent = "";
    if (twSaveNote) twSaveNote.textContent = "";
    if (twCursor) twCursor.classList.remove("is-done");
    if (umbrellaStamp) {
      umbrellaStamp.classList.remove("is-stamped");
      umbrellaStamp.setAttribute("aria-hidden", "true");
    }
    if (saveRoomStatus) {
      saveRoomStatus.textContent = "FINE";
      saveRoomStatus.classList.remove("is-saving");
    }
    if (rePropFeedback) {
      rePropFeedback.textContent = "Save Room listo · Apretá SÍ abajo para firmar y guardar partida";
      rePropFeedback.classList.remove("is-highlight");
    }
  }

  function spawnHerbSparkles() {
    if (!reHerbSparkles) return;
    reHerbSparkles.innerHTML = "";
    for (let i = 0; i < 8; i++) {
      const dot = document.createElement("span");
      dot.className = "re-sparkle-dot";
      dot.style.left = `${22 + Math.random() * 56}%`;
      dot.style.top = `${15 + Math.random() * 45}%`;
      dot.style.setProperty("--sx", `${Math.round((Math.random() - 0.5) * 34)}px`);
      dot.style.animationDelay = `${i * 55}ms`;
      if (i % 3 === 0) {
        dot.style.background = "#C81E2B";
        dot.style.boxShadow = "0 0 8px rgba(200, 30, 43, 0.55)";
      }
      reHerbSparkles.appendChild(dot);
    }
  }

  if (propWelcomeBanner) {
    propWelcomeBanner.addEventListener("click", () => {
      playRePickupSound();
      propWelcomeBanner.classList.remove("is-swaying");
      void propWelcomeBanner.offsetWidth;
      propWelcomeBanner.classList.add("is-swaying");
      setReFeedback("R.P.D. · Bienvenido a tu Save Room 2027", true);
    });
  }

  if (propInkRibbon) {
    propInkRibbon.addEventListener("click", () => {
      if (isSavingContract) return;
      playRePickupSound();
      propInkRibbon.classList.add("is-popped");
      setTimeout(() => propInkRibbon.classList.remove("is-popped"), 220);
      setReFeedback("Cinta de tinta ×∞ · Lista para guardar nuestro 2027 ♥", true);
    });
  }

  if (propGreenHerb) {
    propGreenHerb.addEventListener("click", () => {
      if (isSavingContract) return;
      playRePickupSound();
      propGreenHerb.classList.add("is-popped");
      setTimeout(() => propGreenHerb.classList.remove("is-popped"), 220);
      spawnHerbSparkles();
      setReFeedback("Hierba verde · Estado FINE — 100% energía para este 2027 ♥", true);
    });
  }

  if (twMachine) {
    twMachine.addEventListener("click", () => {
      if (isSavingContract) return;
      playTypewriterKeySound();
      triggerMachineClack();
      setReFeedback("Máquina lista · Apretá SÍ abajo para firmar y sellar la hoja", true);
    });
  }

  function openYesView() {
    if (noHideTimeout) clearTimeout(noHideTimeout);
    if (noCountdownInterval) clearInterval(noCountdownInterval);
    noToast.classList.remove("is-visible", "shake");
    noToast.setAttribute("aria-hidden", "true");

    showView(viewYes);
    launchRedConfetti();
    if (typeof startPs5TrophyParade === "function") {
      startPs5TrophyParade(650);
    }
  }

  function runTypewriterSaveSequence() {
    if (isSavingContract) return;
    isSavingContract = true;

    if (noHideTimeout) clearTimeout(noHideTimeout);
    if (noCountdownInterval) clearInterval(noCountdownInterval);
    noToast.classList.remove("is-visible", "shake");
    noToast.setAttribute("aria-hidden", "true");
    resetNoButtonPosition();

    if (decisionDock) {
      decisionDock.classList.add("is-locked");
    }
    if (saveRoomStatus) {
      saveRoomStatus.textContent = "GUARDANDO...";
      saveRoomStatus.classList.add("is-saving");
    }
    setReFeedback("Firmando contrato en la máquina de escribir...", true);

    // 1) Se presiona la tecla física "S" -> golpea la cinta -> aparece "S" como firma
    saveSequenceTimers.push(
      setTimeout(() => {
        if (!isSavingContract) return;
        pressMechanicalKey(twKeyS, 280);
        playTypewriterKeySound();
        triggerMachineClack();
        if (twPaper) twPaper.classList.add("is-feed-1");
        if (twSigText) twSigText.textContent = "S";
      }, 240)
    );

    // 2) Se presiona la tecla física "I" -> golpea la cinta -> completa la firma "SÍ"
    saveSequenceTimers.push(
      setTimeout(() => {
        if (!isSavingContract) return;
        pressMechanicalKey(twKeyI, 280);
        playTypewriterKeySound();
        triggerMachineClack();
        if (twPaper) twPaper.classList.add("is-feed-2");
        if (twSigText) twSigText.textContent = "SÍ";
      }, 720)
    );

    // 3) Timbre de carro (DING!) + la hoja sale un poquito más mostrando la firma SÍ
    saveSequenceTimers.push(
      setTimeout(() => {
        if (!isSavingContract) return;
        playCarriageDingSound();
        if (twCursor) twCursor.classList.add("is-done");
        if (twPaper) twPaper.classList.add("is-feed-3");
        if (twSaveNote) twSaveNote.textContent = "PARTIDA GUARDADA · 2027";
      }, 1180)
    );

    // 4) Golpe seco del sello original de Umbrella Corporation sobre la hoja
    saveSequenceTimers.push(
      setTimeout(() => {
        if (!isSavingContract) return;
        playStampThudSound();
        if (umbrellaStamp) {
          umbrellaStamp.setAttribute("aria-hidden", "false");
          umbrellaStamp.classList.add("is-stamped");
        }
        if (twPaper) {
          twPaper.classList.remove("is-stamp-hit");
          void twPaper.offsetWidth;
          twPaper.classList.add("is-stamp-hit");
        }
        if (saveRoomStatus) {
          saveRoomStatus.textContent = "GUARDADO ♥";
        }
        setReFeedback("¡Firmado y sellado por Umbrella! Abriendo tu carta...", true);
      }, 1520)
    );

    // 5) Pausa para disfrutar la hoja firmada con "SÍ" + sello de Umbrella y abrir la carta final
    saveSequenceTimers.push(
      setTimeout(() => {
        if (!isSavingContract) return;
        isSavingContract = false;
        openYesView();
      }, 3350)
    );
  }

  if (btnYes) btnYes.addEventListener("click", runTypewriterSaveSequence);
  if (btnBackSongs) btnBackSongs.addEventListener("click", () => showView(viewSongs));
  if (btnMoreConfetti) {
    btnMoreConfetti.addEventListener("click", () => {
      launchRedConfetti();
      if (typeof startPs5TrophyParade === "function") startPs5TrophyParade(150);
    });
  }

  // =========================================================
  // 7. GALERÍA DE FOTOS + LIGHTBOX
  // =========================================================
  const photosGrid = document.getElementById("photos-grid");
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxClose = document.getElementById("lightbox-close");

  function openLightbox(src, caption) {
    lightboxImg.src = src;
    lightboxImg.alt = caption || "Foto nuestra";
    lightboxCaption.textContent = caption || "";
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
  }

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox.classList.contains("is-open")) {
      closeLightbox();
    }
  });

  function renderGallery() {
    if (!photosGrid || !Array.isArray(cfg.apartadoSi.fotos)) return;
    photosGrid.innerHTML = "";

    cfg.apartadoSi.fotos.forEach((foto, idx) => {
      const card = document.createElement("figure");
      card.className = "polaroid-card";

      const frame = document.createElement("div");
      frame.className = "polaroid-frame";

      const img = document.createElement("img");
      img.src = foto.archivo;
      img.alt = foto.epigrafe || `Foto ${idx + 1}`;
      img.loading = "lazy";

      img.addEventListener("click", () => {
        openLightbox(foto.archivo, foto.epigrafe);
      });

      img.addEventListener("error", () => {
        frame.innerHTML = `
          <div class="polaroid-placeholder">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2.5"></rect>
              <circle cx="9" cy="10.5" r="1.5"></circle>
              <path d="M21 15l-4.5-4.5L7 20"></path>
            </svg>
            <span>Espacio para foto nuestra</span>
            <code>${foto.archivo}</code>
          </div>
        `;
      });

      frame.appendChild(img);

      const footer = document.createElement("figcaption");
      footer.className = "polaroid-footer";

      const caption = document.createElement("p");
      caption.className = "polaroid-caption";
      caption.textContent = foto.epigrafe || "";

      const tag = document.createElement("span");
      tag.className = "polaroid-tag";
      tag.textContent = foto.fecha || `0${idx + 1}`;

      footer.appendChild(caption);
      footer.appendChild(tag);

      card.appendChild(frame);
      card.appendChild(footer);
      photosGrid.appendChild(card);
    });
  }

  renderGallery();

  // =========================================================
  // 7.5 CAMEOS PIXAR 3D MONTADOS EN SUS PROPIAS PORTADAS + DUELO GHOST VS KANO
  // =========================================================
  const CARD_CAMEOS = {
    leon: {
      name: "LEON",
      img: "assets/cameos/leon.png",
      quote: "¡Hola Agus! Leon reportándose 🌿",
      taps: ["Traje hierba verde para todo el 2027 🌿", "¡Bienvenido al Save Room del amor! ♥"]
    },
    itt: {
      duo: true,
      name: "CODY & MAY",
      img: "assets/cameos/it-takes-two.png",
      quote: "¡El mejor equipo co-op! 🙌",
      taps: ["¡Si se caen, se levantan juntos! ♥", "¡Nivel 2027 desbloqueado! 🙌"]
    },
    unravel: {
      duo: true,
      name: "UNRAVEL TWO",
      img: "assets/cameos/unravel-two.png",
      quote: "¡Conectados por un mismo hilo! ♥",
      taps: ["¡Siempre tirando para el mismo lado! ♥", "¡Sosteniéndose uno al otro! 🧶"]
    },
    deadspace: {
      name: "ISAAC",
      img: "assets/cameos/dead-space.png",
      quote: "¡Sin perderse en el mapa! 🔦",
      taps: ["¡Acá tenés mi respaldo en todo! 🔦", "¡Acompañándote en cada logro! ♥"]
    },
    colossus: {
      name: "WANDER",
      img: "assets/cameos/colossus.png",
      quote: "11 a 5... ¡qué equipazo! ⚔️",
      taps: ["¡Con vos al mando no hay coloso imposible! ⚔️", "¡Paz total cuando agarrás el joystick! ♥"]
    },
    ghost: {
      name: "GHOST",
      img: "assets/cameos/ghost.png",
      battle: "left",
      quote: "¡1v1 ahora, Kano! 🎯",
      taps: ["¡Cuidado con ese ojo láser! 🎯", "¡Revancha en Call of Duty! 😂"]
    },
    kano: {
      name: "KANO",
      img: "assets/cameos/kano.png",
      battle: "right",
      quote: "¡Fatality sin piedad! 🔴",
      taps: ["¡Probá esquivar mi láser, Ghost! 🔴", "¡Al final siempre muertos de risa! 😂"]
    }
  };

  const clashWords = ["¡PEW! 💥", "¡FATALITY! 🔴", "¡1v1! 🎯", "¡REVANCHA! 😂"];
  let clashWordIdx = 0;

  function createCardCameo(key, extraClass, onBattleTap) {
    const def = CARD_CAMEOS[key];
    if (!def) return null;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `card-cameo cameo-actor${def.duo ? " card-cameo-duo" : ""}${def.battle ? " is-battle-" + def.battle : ""}${extraClass ? " " + extraClass : ""}`;
    btn.setAttribute("aria-label", def.name);

    const wrap = document.createElement("span");
    wrap.className = "card-cameo-img-wrap";

    const img = document.createElement("img");
    img.src = def.img;
    img.alt = def.name;
    img.loading = "lazy";
    img.decoding = "async";
    img.draggable = false;
    wrap.appendChild(img);

    btn.appendChild(wrap);

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      playRePickupSound();
      btn.classList.remove("is-tapped");
      void btn.offsetWidth;
      btn.classList.add("is-tapped");
      setTimeout(() => btn.classList.remove("is-tapped"), 520);
      if (typeof onBattleTap === "function") onBattleTap();
    });

    return btn;
  }

  function mountLetterCameos() {
    // 1) Leon S. Kennedy saludando arriba a la izquierda de la carta romántica!
    const letterCard = document.querySelector("#view-yes .romantic-letter-card");
    if (letterCard && !letterCard.querySelector(".card-cameo-leon")) {
      const leonEl = createCardCameo("leon", "card-cameo-leon");
      if (leonEl) letterCard.appendChild(leonEl);
    }

    // 2) Cada juego lleva su(s) personaje(s) Pixar montados directamente sobre su portada (sin diálogos!)
    const blocks = Array.from(document.querySelectorAll("#view-yes .letter-game-block"));
    blocks.forEach((block) => {
      if (block.querySelector(".card-cameo")) return;
      const badge = block.querySelector(".letter-game-badge");
      const name = (badge ? badge.textContent : "").toLowerCase();

      if (name.includes("takes two")) {
        const el = createCardCameo("itt", "card-cameo-left");
        if (el) block.appendChild(el);
      } else if (name.includes("unravel")) {
        const el = createCardCameo("unravel", "card-cameo-left");
        if (el) block.appendChild(el);
      } else if (name.includes("dead space")) {
        const el = createCardCameo("deadspace", "card-cameo-left");
        if (el) block.appendChild(el);
      } else if (name.includes("colossus")) {
        const el = createCardCameo("colossus", "card-cameo-left");
        if (el) block.appendChild(el);
      } else if (name.includes("call of duty") || name.includes("mortal kombat")) {
        // Duelo puramente visual entre Ghost (sobre Call of Duty) y Kano (sobre Mortal Kombat)!
        const battleBar = document.createElement("div");
        battleBar.className = "card-battle-fx";
        battleBar.setAttribute("aria-hidden", "true");
        battleBar.innerHTML =
          '<span class="card-ghost-bolt"></span><span class="card-kano-laser"></span>';

        const ghostEl = createCardCameo("ghost", "card-cameo-ghost");
        const kanoEl = createCardCameo("kano", "card-cameo-kano");
        block.appendChild(battleBar);
        if (ghostEl) block.appendChild(ghostEl);
        if (kanoEl) block.appendChild(kanoEl);
      }
    });
  }

  function syncLetterCameos() {
    mountLetterCameos();
  }

  mountLetterCameos();

  // =========================================================
  // 8. CONFETI ROJO MINIMALISTA (CANVAS)
  // =========================================================
  const confettiCanvas = document.getElementById("confetti-canvas");
  const ctx = confettiCanvas ? confettiCanvas.getContext("2d") : null;
  let confettiPieces = [];
  let confettiRaf = null;

  function resizeCanvas() {
    if (!confettiCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    confettiCanvas.width = window.innerWidth * dpr;
    confettiCanvas.height = window.innerHeight * dpr;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function drawMiniHeart(context, size) {
    // Corazón pixelado estilo Minecraft
    const u = Math.max(1.4, size * 0.22);
    const rows = [
      [0, 1, 1, 0, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 0, 0, 0]
    ];
    const ox = -(rows[0].length * u) / 2;
    const oy = -(rows.length * u) / 2;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c]) {
          context.fillRect(ox + c * u, oy + r * u, u + 0.3, u + 0.3);
        }
      }
    }
  }

  function launchMiniLoveHearts() {
    if (!ctx) return;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.52;
    const palette = ["#C81E2B", "#E0313F", "#9E1520", "#F06570"];
    for (let i = 0; i < 18; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 2.6 + Math.random() * 4.2;
      confettiPieces.push({
        x: cx + (Math.random() - 0.5) * 36,
        y: cy + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        gravity: 0.09,
        drag: 0.985,
        w: 8 + Math.random() * 5,
        h: 8,
        angle: (Math.random() - 0.5) * 0.4,
        spin: (Math.random() - 0.5) * 0.06,
        color: palette[Math.floor(Math.random() * palette.length)],
        isHeart: true,
        alpha: 1,
        life: 0,
        maxLife: 85 + Math.random() * 35
      });
    }
    if (!confettiRaf) animateConfetti();
  }

  function launchRedConfetti() {
    if (!ctx) return;

    const palette = ["#C81E2B", "#E0313F", "#9E1520", "#F06570", "#F8C2C7", "#FFFFFF"];
    const w = window.innerWidth;
    const count = 95;

    for (let i = 0; i < count; i++) {
      const fromSide = i < 36;
      const startX = fromSide
        ? (i % 2 === 0 ? w * 0.12 : w * 0.88)
        : Math.random() * w;
      const startY = fromSide ? window.innerHeight * 0.25 : -16 - Math.random() * 140;

      confettiPieces.push({
        x: startX,
        y: startY,
        vx: fromSide
          ? (i % 2 === 0 ? 1 : -1) * (2.5 + Math.random() * 5.2)
          : (Math.random() - 0.5) * 3.4,
        vy: fromSide ? -(4.5 + Math.random() * 5.5) : 1.5 + Math.random() * 3.2,
        gravity: 0.12 + Math.random() * 0.06,
        drag: 0.992,
        w: 6 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.18,
        color: palette[Math.floor(Math.random() * palette.length)],
        isHeart: Math.random() < 0.26,
        alpha: 1,
        life: 0,
        maxLife: 170 + Math.random() * 90
      });
    }

    if (!confettiRaf) {
      animateConfetti();
    }
  }

  function animateConfetti() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    confettiPieces = confettiPieces.filter((p) => {
      p.life += 1;
      p.vx *= p.drag;
      p.vy += p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.angle += p.spin;

      if (p.life > p.maxLife * 0.7) {
        p.alpha = Math.max(0, 1 - (p.life - p.maxLife * 0.7) / (p.maxLife * 0.3));
      }

      if (p.alpha <= 0 || p.y > h + 40) return false;

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;

      if (p.isHeart) {
        drawMiniHeart(ctx, p.w * 1.15);
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }

      ctx.restore();
      return true;
    });

    if (confettiPieces.length > 0) {
      confettiRaf = requestAnimationFrame(animateConfetti);
    } else {
      ctx.clearRect(0, 0, w, h);
      confettiRaf = null;
    }
  }

  // =========================================================
  // 9. ZONA BONUS GAMER 2027 (TROFEOS PS5, CHIKORITA VS GYARADOS,
  //    VALES CO-OP, MAGIKARP -> GYARADOS, ¡IMPACTO! Y CERTIFICADO)
  // =========================================================
  const trophyToast = document.getElementById("ps5-trophy-toast");
  const trophyIconEl = document.getElementById("ps5-trophy-icon");
  const trophyKickerEl = document.getElementById("ps5-trophy-kicker");
  const trophyTitleEl = document.getElementById("ps5-trophy-title");
  const trophyRarityEl = document.getElementById("ps5-trophy-rarity");

  const FUNNY_TROPHIES = [
    {
      icon: "🏆",
      kicker: "TROFEO PLATINO DESBLOQUEADO",
      title: "Oficialmente sin espacio personal (2027)",
      rarity: "Rareza: 0,01% · Único en el mundo"
    },
    {
      icon: "🥇",
      kicker: "TROFEO ORO DESBLOQUEADO",
      title: "Gyarados domesticado por Chikorita",
      rarity: "Rareza: 0,1% · Captura crítica"
    },
    {
      icon: "🥈",
      kicker: "TROFEO PLATA DESBLOQUEADO",
      title: "Intentó apretar NO y fracasó",
      rarity: "Rareza: 100% · Era obvio jajaja"
    },
    {
      icon: "🥉",
      kicker: "TROFEO BRONCE DESBLOQUEADO",
      title: "11 a 5 en Colossus y todavía se agranda",
      rarity: "Rareza: 5,11% · Equipo imbatible"
    },
    {
      icon: "🥇",
      kicker: "TROFEO ORO DESBLOQUEADO",
      title: "Sobreviviente de fatalities sin piedad",
      rarity: "Rareza: 1,2% · Kano aprueba"
    },
    {
      icon: "🏆",
      kicker: "TROFEO PLATINO DESBLOQUEADO",
      title: "Jugador 1 del corazón de Chikorita",
      rarity: "Rareza: 0,001% · Para siempre ♥"
    }
  ];

  let trophyIdx = 0;
  let trophyHideTimer = null;
  let trophyNextTimer = null;
  let trophyParadeActive = false;
  const TROPHY_SHOW_MS = 5000;
  const TROPHY_GAP_MS = 700;

  function playPs5TrophyBling() {
    const c = getSfxContext();
    if (!c) return;
    try {
      const now = c.currentTime;
      const notes = [880, 1174.66, 1760];
      notes.forEach((freq, i) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = i === 2 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, now + i * 0.085);
        g.gain.setValueAtTime(0.0001, now + i * 0.085);
        g.gain.linearRampToValueAtTime(0.14, now + i * 0.085 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.085 + 0.55);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now + i * 0.085);
        osc.stop(now + i * 0.085 + 0.58);
      });
    } catch (_) {}
  }

  function playImpactoBoomSound() {
    const c = getSfxContext();
    if (!c) return;
    try {
      const now = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.32);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.38);
    } catch (_) {}
  }

  function clearTrophyTimers() {
    if (trophyHideTimer) {
      clearTimeout(trophyHideTimer);
      trophyHideTimer = null;
    }
    if (trophyNextTimer) {
      clearTimeout(trophyNextTimer);
      trophyNextTimer = null;
    }
  }

  function stopPs5TrophyParade() {
    trophyParadeActive = false;
    clearTrophyTimers();
    if (trophyToast) {
      trophyToast.classList.remove("is-visible");
      trophyToast.setAttribute("aria-hidden", "true");
    }
  }

  function showPs5Trophy(index, options) {
    if (!trophyToast) return;
    const opts = options || {};
    if (!opts.keepParade) {
      trophyParadeActive = false;
      clearTrophyTimers();
    } else if (trophyHideTimer) {
      clearTimeout(trophyHideTimer);
      trophyHideTimer = null;
    }

    const safeIdx = ((index % FUNNY_TROPHIES.length) + FUNNY_TROPHIES.length) % FUNNY_TROPHIES.length;
    trophyIdx = safeIdx;
    const t = FUNNY_TROPHIES[safeIdx];
    if (trophyIconEl) trophyIconEl.textContent = t.icon;
    if (trophyKickerEl) trophyKickerEl.textContent = t.kicker;
    if (trophyTitleEl) trophyTitleEl.textContent = t.title;
    if (trophyRarityEl) trophyRarityEl.textContent = t.rarity;

    playPs5TrophyBling();
    trophyToast.classList.add("is-visible");
    trophyToast.setAttribute("aria-hidden", "false");

    trophyHideTimer = setTimeout(() => {
      trophyToast.classList.remove("is-visible");
      trophyToast.setAttribute("aria-hidden", "true");
      trophyHideTimer = null;
      if (typeof opts.onDone === "function") {
        opts.onDone();
      }
    }, TROPHY_SHOW_MS);
  }

  function startPs5TrophyParade(initialDelayMs) {
    if (!trophyToast) return;
    stopPs5TrophyParade();
    trophyParadeActive = true;

    const runStep = (idx) => {
      if (!trophyParadeActive) return;
      if (!viewYes || !viewYes.classList.contains("view-active")) {
        stopPs5TrophyParade();
        return;
      }
      if (idx >= FUNNY_TROPHIES.length) {
        trophyParadeActive = false;
        return;
      }
      showPs5Trophy(idx, {
        keepParade: true,
        onDone: () => {
          if (!trophyParadeActive) return;
          trophyNextTimer = setTimeout(() => {
            trophyNextTimer = null;
            runStep(idx + 1);
          }, TROPHY_GAP_MS);
        }
      });
    };

    const delay = typeof initialDelayMs === "number" ? initialDelayMs : 350;
    trophyNextTimer = setTimeout(() => {
      trophyNextTimer = null;
      runStep(0);
    }, delay);
  }

  function showNextPs5Trophy() {
    trophyIdx = (trophyIdx + 1) % FUNNY_TROPHIES.length;
    showPs5Trophy(trophyIdx);
  }

  // --- MINI BATALLA POKÉMON: CHIKORITA VS GYARADOS ---
  const btnPokeAttack = document.getElementById("btn-poke-attack");
  const btnPokeCatch = document.getElementById("btn-poke-catch");
  const btnPokeReset = document.getElementById("btn-poke-reset");
  const chikoImg = document.getElementById("poke-chikorita-img");
  const gyaraImg = document.getElementById("poke-gyarados-img");
  const gyaraHp = document.getElementById("gyarados-hp-fill");
  const battleBall = document.getElementById("battle-pokeball");
  const catchStars = document.getElementById("poke-catch-stars");
  const pokeLog = document.getElementById("poke-battle-log");
  let pokeBusy = false;
  let pokeCaught = false;

  if (btnPokeAttack) {
    btnPokeAttack.addEventListener("click", () => {
      if (pokeBusy || pokeCaught) return;
      pokeBusy = true;
      playRePickupSound();
      if (chikoImg) {
        chikoImg.classList.remove("is-lunging");
        void chikoImg.offsetWidth;
        chikoImg.classList.add("is-lunging");
      }
      setTimeout(() => {
        playImpactoBoomSound();
        if (gyaraImg) {
          gyaraImg.classList.remove("is-hit");
          void gyaraImg.offsetWidth;
          gyaraImg.classList.add("is-hit");
        }
        if (gyaraHp) {
          gyaraHp.style.width = "10%";
          gyaraHp.classList.add("is-low");
        }
        if (pokeLog) {
          pokeLog.textContent =
            "¡CHIKORITA usó MIMOS SIN ESPACIO PERSONAL! ¡Golpe crítico! Gyarados bajó la guardia ♥";
        }
        pokeBusy = false;
      }, 260);
    });
  }

  if (btnPokeCatch) {
    btnPokeCatch.addEventListener("click", () => {
      if (pokeBusy || pokeCaught) return;
      pokeBusy = true;
      playRePickupSound();
      if (pokeLog) pokeLog.textContent = "¡Chikorita lanzó una Pokébola 2027!";
      if (battleBall) {
        battleBall.classList.remove("is-thrown", "is-shaking", "is-locked");
        void battleBall.offsetWidth;
        battleBall.classList.add("is-thrown");
      }
      setTimeout(() => {
        if (gyaraImg) gyaraImg.classList.add("is-captured");
        if (gyaraHp) {
          gyaraHp.style.width = "5%";
          gyaraHp.classList.add("is-low");
        }
        if (battleBall) {
          battleBall.classList.remove("is-thrown");
          battleBall.classList.add("is-shaking");
        }
        if (pokeLog) pokeLog.textContent = "1… 2… 3…";
      }, 520);

      setTimeout(() => {
        pokeCaught = true;
        pokeBusy = false;
        if (battleBall) {
          battleBall.classList.remove("is-shaking");
          battleBall.classList.add("is-locked");
        }
        if (catchStars) catchStars.classList.add("is-visible");
        if (pokeLog) {
          pokeLog.textContent =
            "¡GYARADOS (AGUS) HA SIDO ATRAPADO PARA EL 2027! (0% chance de escape ♥)";
        }
        if (btnPokeReset) btnPokeReset.hidden = false;
        showPs5Trophy(1); // "Gyarados domesticado por Chikorita"
      }, 1950);
    });
  }

  if (btnPokeReset) {
    btnPokeReset.addEventListener("click", () => {
      pokeCaught = false;
      pokeBusy = false;
      if (gyaraImg) gyaraImg.classList.remove("is-captured", "is-hit");
      if (gyaraHp) {
        gyaraHp.style.width = "100%";
        gyaraHp.classList.remove("is-low");
      }
      if (battleBall) battleBall.classList.remove("is-thrown", "is-shaking", "is-locked");
      if (catchStars) catchStars.classList.remove("is-visible");
      if (pokeLog) pokeLog.textContent = "¡Un GYARADOS salvaje (Agus) apareció haciéndose el rudo!";
      btnPokeReset.hidden = true;
    });
  }

  // --- INVENTARIO DE VALES CO-OP 2027 ---
  document.querySelectorAll("#vouchers-grid .voucher-card").forEach((card) => {
    card.addEventListener("click", () => {
      const wasUnlocked = card.classList.contains("is-unlocked");
      card.classList.toggle("is-unlocked");
      if (!wasUnlocked) {
        playRePickupSound();
      }
    });
  });

  // --- HUEVOS DE PASCUA: MAGIKARP -> GYARADOS + ¡IMPACTO! + OTRO TROFEO ---
  const eggStage = document.getElementById("easter-egg-stage");
  const eggMagikarpView = document.getElementById("egg-view-magikarp");
  const eggMagikarpImg = document.getElementById("egg-magikarp-img");
  const eggMagikarpCap = document.getElementById("egg-magikarp-caption");
  const eggEvoHeart = document.getElementById("egg-evo-heart");
  const eggImpactoView = document.getElementById("egg-view-impacto");

  const btnEggMagikarp = document.getElementById("btn-egg-magikarp");
  const btnEggImpacto = document.getElementById("btn-egg-impacto");
  const btnEggTrophy = document.getElementById("btn-egg-trophy");
  const btnDownloadCert = document.getElementById("btn-download-cert");

  let magikarpTaps = 0;

  if (btnEggMagikarp && eggStage) {
    btnEggMagikarp.addEventListener("click", () => {
      eggStage.hidden = false;
      if (eggImpactoView) eggImpactoView.hidden = true;
      if (eggMagikarpView) eggMagikarpView.hidden = false;

      magikarpTaps = (magikarpTaps % 3) + 1;
      if (magikarpTaps < 3) {
        playRePickupSound();
        if (eggEvoHeart) eggEvoHeart.hidden = true;
        if (eggMagikarpImg) {
          eggMagikarpImg.src = "assets/pokemon/magikarp.png";
          eggMagikarpImg.classList.remove("is-splashing", "is-evolving");
          void eggMagikarpImg.offsetWidth;
          eggMagikarpImg.classList.add("is-splashing");
        }
        if (eggMagikarpCap) {
          eggMagikarpCap.textContent =
            magikarpTaps === 1
              ? "¡Magikarp usó Salpicadura! …No pasó nada. (Tocá 2 veces más)"
              : "¡Sigue salpicando con ganas… algo está por pasar! (1 toque más)";
        }
      } else {
        playPs5TrophyBling();
        if (eggMagikarpImg) {
          eggMagikarpImg.classList.remove("is-splashing", "is-evolving");
          void eggMagikarpImg.offsetWidth;
          eggMagikarpImg.classList.add("is-evolving");
          eggMagikarpImg.src = "assets/pokemon/gyarados.png";
        }
        if (eggEvoHeart) eggEvoHeart.hidden = false;
        if (eggMagikarpCap) {
          eggMagikarpCap.textContent = "¡EVOLUCIONÓ A GYARADOS ♥! Listo para arrasar este 2027 juntos.";
        }
      }
    });
  }

  if (btnEggImpacto && eggStage) {
    btnEggImpacto.addEventListener("click", () => {
      eggStage.hidden = false;
      if (eggMagikarpView) eggMagikarpView.hidden = true;
      if (eggImpactoView) {
        eggImpactoView.hidden = false;
        eggImpactoView.classList.remove("is-booming");
        void eggImpactoView.offsetWidth;
        eggImpactoView.classList.add("is-booming");
      }
      playImpactoBoomSound();
    });
  }

  if (btnEggTrophy) {
    btnEggTrophy.addEventListener("click", showNextPs5Trophy);
  }

  // --- DESCARGAR CERTIFICADO SELLADO 2027 (PNG EN ALTA CALIDAD) ---
  function downloadContractCertificate() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const c = canvas.getContext("2d");
    if (!c) return;

    // Fondo papel crema limpio
    c.fillStyle = "#FAF8F6";
    c.fillRect(0, 0, 1080, 1350);

    // Marco exterior e interior minimalista rojo carmesí
    c.fillStyle = "#FFFFFF";
    c.fillRect(64, 64, 952, 1222);
    c.strokeStyle = "#C81E2B";
    c.lineWidth = 6;
    c.strokeRect(64, 64, 952, 1222);
    c.strokeStyle = "rgba(200, 30, 43, 0.28)";
    c.lineWidth = 2;
    c.strokeRect(86, 86, 908, 1178);

    // Franja superior roja
    c.fillStyle = "#C81E2B";
    c.fillRect(64, 64, 952, 18);

    // Encabezado
    c.textAlign = "center";
    c.fillStyle = "#C81E2B";
    c.font = "700 26px monospace";
    c.fillText("CERTIFICADO OFICIAL · CO-OP 2027", 540, 185);

    c.fillStyle = "#1D191A";
    c.font = "700 54px monospace";
    c.fillText("RENOVACIÓN DE CONTRATO", 540, 275);

    c.fillStyle = "#C81E2B";
    c.fillRect(450, 310, 180, 6);

    c.fillStyle = "#3A3134";
    c.font = "400 34px Georgia, serif";
    c.fillText("Oficialmente renovado un año más", 540, 395);
    c.fillText("sin espacio personal.", 540, 442);

    // Datos del contrato
    c.fillStyle = "#FAF6F6";
    c.fillRect(140, 515, 800, 260);
    c.strokeStyle = "#E6D6D9";
    c.lineWidth = 2;
    c.strokeRect(140, 515, 800, 260);

    c.textAlign = "left";
    c.fillStyle = "#6C6265";
    c.font = "700 22px monospace";
    c.fillText("PLAYER 1:", 185, 585);
    c.fillText("PLAYER 2:", 185, 650);
    c.fillText("FIRMA CONFIRMADA:", 185, 715);

    c.fillStyle = "#1D191A";
    c.font = "700 28px monospace";
    c.fillText("AGUSTÍN (GYARADOS NV.100)", 455, 585);
    c.fillText("CHIKORITA ♥", 455, 650);
    c.fillStyle = "#C81E2B";
    c.font = "700 36px monospace";
    c.fillText("SÍ · GUARDADO 2027", 455, 718);

    // Sello rojo octogonal estilo Umbrella
    c.save();
    c.translate(540, 965);
    c.rotate(-0.14);
    c.strokeStyle = "#B5121E";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(0, 0, 128, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, 112, 0, Math.PI * 2);
    c.stroke();

    for (let i = 0; i < 8; i++) {
      const a0 = (i * Math.PI) / 4 - Math.PI / 8;
      const a1 = a0 + Math.PI / 4;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 68, a0, a1);
      c.closePath();
      c.fillStyle = i % 2 === 0 ? "#C81E2B" : "#FFFFFF";
      c.fill();
      c.strokeStyle = "#9C101B";
      c.lineWidth = 2;
      c.stroke();
    }
    c.fillStyle = "#B5121E";
    c.textAlign = "center";
    c.font = "700 18px monospace";
    c.fillText("UMBRELLA · 2027", 0, -82);
    c.fillText("APPROVED ♥ CO-OP", 0, 98);
    c.restore();

    // Pie
    c.textAlign = "center";
    c.fillStyle = "#6C6265";
    c.font = "700 22px monospace";
    c.fillText("SEAMOS COMO IT TAKES TWO · SIEMPRE UN EQUIPO", 540, 1185);
    c.fillStyle = "#C81E2B";
    c.font = "700 26px monospace";
    c.fillText("CON TODO MI AMOR, CHIKORITA ♥", 540, 1230);

    const link = document.createElement("a");
    link.download = "Contrato-Agustin-2027.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    playPs5TrophyBling();
  }

  if (btnDownloadCert) {
    btnDownloadCert.addEventListener("click", downloadContractCertificate);
  }
})();
