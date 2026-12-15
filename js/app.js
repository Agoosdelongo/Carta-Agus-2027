(function () {
  "use strict";

  const cfg = window.PROYECTO_CONFIG;
  if (!cfg) return;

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
  setText("yes-subtitle", cfg.apartadoSi.subtitulo);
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
  // 2. NAVEGACIÓN ENTRE VISTAS (PORTADA -> CANCIONES -> SÍ)
  // =========================================================
  const viewIntro = document.getElementById("view-intro");
  const viewSongs = document.getElementById("view-songs");
  const viewYes = document.getElementById("view-yes");

  const allViews = [viewIntro, viewSongs, viewYes];

  function showView(targetView) {
    if (targetView !== viewSongs) {
      resetNoButtonPosition();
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
  }

  const btnGoSongs = document.getElementById("btn-go-songs");
  const btnBackIntro = document.getElementById("btn-back-intro");

  if (btnGoSongs) {
    btnGoSongs.addEventListener("click", () => showView(viewSongs));
  }
  if (btnBackIntro) {
    btnBackIntro.addEventListener("click", () => showView(viewIntro));
  }

  // Interactividad del joystick PS5 DualSense (el menú principal es el joystick; X pasa al siguiente menú)
  const ps5Controller = document.getElementById("ps5-controller");
  const ps5Feedback = document.getElementById("ps5-feedback");
  const ps5BtnX = document.getElementById("ps5-btn-x");
  let ps5FeedbackTimer = null;

  const defaultPromptHTML = 'APRETÁ <span class="x-key-badge">×</span> EN EL JOYSTICK PARA CONTINUAR';

  const ps5Messages = {
    "△": "△ · APRETÁ × PARA ENTRAR",
    "○": "○ · SIEMPRE CON VOS · APRETÁ ×",
    "□": "□ · PLAYER 2 LISTO · APRETÁ ×",
    "UP": "↑ · SUBÍ EL VOLUMEN · APRETÁ ×",
    "DOWN": "↓ · MODO ROMÁNTICO · APRETÁ ×",
    "LEFT": "← · RECUERDOS JUNTOS · APRETÁ ×",
    "RIGHT": "→ · SIGUIENTE NIVEL · APRETÁ ×",
    "L3": "L3 · DUALSENSE CONECTADO · APRETÁ ×",
    "R3": "R3 · +100 DE AMOR · APRETÁ ×",
    "PS": "Te amo",
    "CREATE": "CREATE · GUARDANDO RECUERDO",
    "OPTIONS": "OPTIONS · CONTRATO 2027"
  };

  function triggerNextMenuFromX() {
    if (!ps5Controller) {
      showView(viewSongs);
      return;
    }
    if (ps5BtnX) ps5BtnX.classList.add("is-pressed");
    ps5Controller.classList.add("flash-led");
    setTimeout(() => {
      if (ps5BtnX) ps5BtnX.classList.remove("is-pressed");
      ps5Controller.classList.remove("flash-led");
      showView(viewSongs);
    }, 190);
  }

  if (ps5Controller) {
    ps5Controller.querySelectorAll(".ps5-btn").forEach((el) => {
      el.addEventListener("click", () => {
        if (el.dataset.action === "next-menu") {
          triggerNextMenuFromX();
          return;
        }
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
  // 3. REPRODUCTOR DE LAS 2 CANCIONES
  // =========================================================
  const songsList = document.getElementById("songs-list");
  const players = [];
  let activePlayerIndex = -1;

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
    const inSongsView = viewSongs && viewSongs.classList.contains("view-active");
    if (activePlayerIndex === -1 || inSongsView) {
      miniPlayer.classList.remove("is-visible");
      miniPlayer.setAttribute("aria-hidden", "true");
      return;
    }
    const current = players[activePlayerIndex];
    miniTitle.textContent = current.song.titulo;
    const isPlaying = !current.audio.paused;
    miniIconPlay.style.display = isPlaying ? "none" : "block";
    miniIconPause.style.display = isPlaying ? "block" : "none";
    miniPlayer.classList.add("is-visible");
    miniPlayer.setAttribute("aria-hidden", "false");
  }

  function pauseOtherPlayers(exceptIdx) {
    players.forEach((p, idx) => {
      if (idx !== exceptIdx && !p.audio.paused) {
        p.audio.pause();
      }
    });
  }

  function createSongCard(song, index) {
    const audio = new Audio();
    audio.preload = "metadata";
    audio.src = song.archivo;

    const card = document.createElement("article");
    card.className = "song-card";

    card.innerHTML = `
      <div class="song-top">
        <button class="play-btn" type="button" aria-label="Reproducir ${song.titulo}">
          <svg class="icon-play" viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
            <path d="M8 5v14l11-7z"/>
          </svg>
          <svg class="icon-pause" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" style="display:none;">
            <path d="M6 5h4v14H6zm8 0h4v14h-4z"/>
          </svg>
        </button>

        <div class="song-meta">
          <div class="song-track-row">
            <span class="song-number">${song.numero || "0" + (index + 1)}</span>
            <h2 class="song-title"></h2>
          </div>
          <p class="song-note"></p>
        </div>

        <div class="eq-bars" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
        </div>
      </div>

      <div class="song-progress-wrap">
        <span class="time-label time-current">0:00</span>
        <input class="seek-slider" type="range" min="0" max="100" step="0.1" value="0" aria-label="Progreso de ${song.titulo}" />
        <span class="time-label time-duration">0:00</span>
      </div>

      <div class="song-warning" role="status">
        Todavía falta colocar el archivo <code>${song.archivo}</code> en la carpeta del proyecto.
      </div>
    `;

    card.querySelector(".song-title").textContent = song.titulo;
    card.querySelector(".song-note").textContent = song.nota || "";

    const playBtn = card.querySelector(".play-btn");
    const iconPlay = card.querySelector(".icon-play");
    const iconPause = card.querySelector(".icon-pause");
    const slider = card.querySelector(".seek-slider");
    const timeCurrent = card.querySelector(".time-current");
    const timeDuration = card.querySelector(".time-duration");
    const warning = card.querySelector(".song-warning");

    let hasError = false;
    let isSeeking = false;

    const updateProgressUI = () => {
      const duration = audio.duration || 0;
      const current = audio.currentTime || 0;
      const pct = duration > 0 ? (current / duration) * 100 : 0;
      slider.value = String(pct);
      slider.style.setProperty("--progress", `${pct}%`);
      timeCurrent.textContent = formatTime(current);
      if (duration > 0) timeDuration.textContent = formatTime(duration);
    };

    const setPlayingState = (playing) => {
      card.classList.toggle("is-playing", playing);
      iconPlay.style.display = playing ? "none" : "block";
      iconPause.style.display = playing ? "block" : "none";
      playBtn.setAttribute(
        "aria-label",
        playing ? `Pausar ${song.titulo}` : `Reproducir ${song.titulo}`
      );
      syncMiniPlayer();
    };

    audio.addEventListener("loadedmetadata", () => {
      hasError = false;
      warning.classList.remove("visible");
      timeDuration.textContent = formatTime(audio.duration);
    });

    audio.addEventListener("timeupdate", () => {
      if (!isSeeking) updateProgressUI();
    });

    audio.addEventListener("play", () => {
      activePlayerIndex = index;
      setPlayingState(true);
    });

    audio.addEventListener("pause", () => {
      setPlayingState(false);
    });

    audio.addEventListener("ended", () => {
      setPlayingState(false);
      slider.value = "0";
      slider.style.setProperty("--progress", "0%");
      timeCurrent.textContent = "0:00";
    });

    audio.addEventListener("error", () => {
      hasError = true;
    });

    playBtn.addEventListener("click", () => {
      if (audio.paused) {
        pauseOtherPlayers(index);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            warning.classList.add("visible");
            setPlayingState(false);
          });
        } else if (hasError) {
          warning.classList.add("visible");
        }
      } else {
        audio.pause();
      }
    });

    slider.addEventListener("input", () => {
      isSeeking = true;
      const pct = Number(slider.value);
      slider.style.setProperty("--progress", `${pct}%`);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        timeCurrent.textContent = formatTime((pct / 100) * audio.duration);
      }
    });

    slider.addEventListener("change", () => {
      const pct = Number(slider.value);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (pct / 100) * audio.duration;
      }
      isSeeking = false;
    });

    songsList.appendChild(card);
    players.push({ song, audio, card });
  }

  if (songsList && Array.isArray(cfg.canciones)) {
    cfg.canciones.forEach(createSongCard);
  }

  if (miniToggle) {
    miniToggle.addEventListener("click", () => {
      if (activePlayerIndex === -1) return;
      const current = players[activePlayerIndex];
      if (current.audio.paused) {
        current.audio.play().catch(() => {});
      } else {
        current.audio.pause();
      }
    });
  }

  // =========================================================
  // 4. BOTÓN "NECESITO QUE ME APRIETES" Y CARTA DESPLEGABLE
  // =========================================================
  const btnOpenLetter = document.getElementById("btn-open-letter");
  const letterWrapper = document.getElementById("proposal-letter-wrapper");

  if (btnOpenLetter && letterWrapper) {
    btnOpenLetter.addEventListener("click", () => {
      const isOpen = letterWrapper.classList.toggle("is-open");
      btnOpenLetter.classList.toggle("is-opened", isOpen);
      btnOpenLetter.setAttribute("aria-expanded", String(isOpen));
      letterWrapper.setAttribute("aria-hidden", String(!isOpen));

      if (!isOpen) {
        resetNoButtonPosition();
      } else {
        setTimeout(() => {
          letterWrapper.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 180);
      }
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
    if (!btnNo || !proposalFrame || !letterWrapper || !letterWrapper.classList.contains("is-open")) return;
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
        if (e.pointerType !== "mouse") return;
        if (!letterWrapper || !letterWrapper.classList.contains("is-open")) return;
        if (!viewSongs || !viewSongs.classList.contains("view-active")) return;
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
  // 6. BOTÓN "SÍ" -> NUEVO APARTADO + CONFETI ROJO + FOTOS
  // =========================================================
  const btnYes = document.getElementById("btn-yes");
  const btnBackSongs = document.getElementById("btn-back-songs");
  const btnMoreConfetti = document.getElementById("btn-more-confetti");

  function openYesView() {
    if (noHideTimeout) clearTimeout(noHideTimeout);
    if (noCountdownInterval) clearInterval(noCountdownInterval);
    noToast.classList.remove("is-visible", "shake");
    noToast.setAttribute("aria-hidden", "true");

    showView(viewYes);
    launchRedConfetti();
  }

  if (btnYes) btnYes.addEventListener("click", openYesView);
  if (btnBackSongs) btnBackSongs.addEventListener("click", () => showView(viewSongs));
  if (btnMoreConfetti) btnMoreConfetti.addEventListener("click", launchRedConfetti);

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
})();
