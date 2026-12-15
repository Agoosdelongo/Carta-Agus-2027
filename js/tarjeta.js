(function () {
  "use strict";

  const cfg = (window.PROYECTO_CONFIG && window.PROYECTO_CONFIG.tarjetaQR) || {};

  const canvas = document.getElementById("card-canvas");
  const ctx = canvas.getContext("2d");

  const inputUrl = document.getElementById("input-url");
  const inputLabel = document.getElementById("input-label");
  const inputTitle = document.getElementById("input-title");
  const inputSubtitle = document.getElementById("input-subtitle");
  const inputFooter = document.getElementById("input-footer");

  const btnDownload = document.getElementById("btn-download-png");
  const btnPrint = document.getElementById("btn-print");

  const state = {
    url: cfg.urlDestino || "https://tu-link-aca.netlify.app",
    label: cfg.etiqueta || "PARA AGUSTÍN",
    title: cfg.titulo || "Tengo algo para vos",
    subtitle: cfg.subtitulo || "Escaneá el código y subí el volumen",
    footer: cfg.pie || "EDICIÓN 2027",
    style: "editorial", // editorial | sello | minimal
    qrColor: "red",     // red | black
    centerHeart: true
  };

  // Inicializar valores de inputs
  inputUrl.value = state.url;
  inputLabel.value = state.label;
  inputTitle.value = state.title;
  inputSubtitle.value = state.subtitle;
  inputFooter.value = state.footer;

  const RED = "#C81E2B";
  const RED_DARK = "#A71622";
  const RED_SOFT = "#F6DCE0";
  const INK = "#1D191A";
  const MUTED = "#6B6063";

  function drawHeart(context, cx, cy, size, fillStyle) {
    // Corazón pixelado estilo Minecraft
    context.save();
    context.fillStyle = fillStyle;
    const rows = [
      [0, 1, 1, 0, 0, 0, 1, 1, 0],
      [1, 1, 1, 1, 0, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1],
      [0, 1, 1, 1, 1, 1, 1, 1, 0],
      [0, 0, 1, 1, 1, 1, 1, 0, 0],
      [0, 0, 0, 1, 1, 1, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0, 0]
    ];
    const u = (size * 2.15) / rows[0].length;
    const ox = cx - (rows[0].length * u) / 2;
    const oy = cy - (rows.length * u) / 2;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (rows[r][c]) {
          context.fillRect(ox + c * u, oy + r * u, u + 0.5, u + 0.5);
        }
      }
    }
    context.restore();
  }

  function roundRectPath(context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + w - r, y);
    context.quadraticCurveTo(x + w, y, x + w, y + r);
    context.lineTo(x + w, y + h - r);
    context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    context.lineTo(x + r, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function drawTrackedText(context, text, cx, y, letterSpacing) {
    const chars = Array.from(text);
    if (!chars.length) return;
    let totalW = 0;
    const widths = chars.map((ch) => {
      const w = context.measureText(ch).width;
      totalW += w;
      return w;
    });
    totalW += letterSpacing * (chars.length - 1);

    let x = cx - totalW / 2;
    for (let i = 0; i < chars.length; i++) {
      context.fillText(chars[i], x + widths[i] / 2, y);
      x += widths[i] + letterSpacing;
    }
  }

  function wrapLines(context, text, maxWidth) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (context.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
    return lines;
  }

  function drawFrameDecoration(W, H) {
    if (state.style === "editorial") {
      // Doble marco fino en rojo con esquinas reforzadas
      ctx.strokeStyle = RED_SOFT;
      ctx.lineWidth = 3;
      roundRectPath(ctx, 56, 56, W - 112, H - 112, 26);
      ctx.stroke();

      ctx.strokeStyle = RED;
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, 76, 76, W - 152, H - 152, 18);
      ctx.stroke();

      // Pequeñas esquinas minimalistas en rojo
      const inset = 96;
      const arm = 34;
      ctx.strokeStyle = RED;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";

      // Arriba izquierda
      ctx.beginPath();
      ctx.moveTo(inset, inset + arm);
      ctx.lineTo(inset, inset);
      ctx.lineTo(inset + arm, inset);
      ctx.stroke();

      // Arriba derecha
      ctx.beginPath();
      ctx.moveTo(W - inset - arm, inset);
      ctx.lineTo(W - inset, inset);
      ctx.lineTo(W - inset, inset + arm);
      ctx.stroke();

      // Abajo izquierda
      ctx.beginPath();
      ctx.moveTo(inset, H - inset - arm);
      ctx.lineTo(inset, H - inset);
      ctx.lineTo(inset + arm, H - inset);
      ctx.stroke();

      // Abajo derecha
      ctx.beginPath();
      ctx.moveTo(W - inset - arm, H - inset);
      ctx.lineTo(W - inset, H - inset);
      ctx.lineTo(W - inset, H - inset - arm);
      ctx.stroke();

      // Corazón superior dentro de halo suave
      ctx.fillStyle = "#FDF2F3";
      ctx.beginPath();
      ctx.arc(W / 2, 195, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = RED_SOFT;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawHeart(ctx, W / 2, 200, 22, RED);
    } else if (state.style === "sello") {
      // Marco exterior sutil + sello rojo sólido arriba
      ctx.strokeStyle = "#ECE4E5";
      ctx.lineWidth = 3;
      roundRectPath(ctx, 64, 64, W - 128, H - 128, 30);
      ctx.stroke();

      // Sello de lacre minimalista en el borde superior
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.arc(W / 2, 190, 48, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, 190, 39, 0, Math.PI * 2);
      ctx.stroke();

      drawHeart(ctx, W / 2, 195, 21, "#FFFFFF");

      // Puntitos rojos minimalistas en las 4 esquinas interiores
      ctx.fillStyle = RED;
      const pts = [
        [114, 114],
        [W - 114, 114],
        [114, H - 114],
        [W - 114, H - 114]
      ];
      pts.forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      // Minimal: franja roja fina arriba y abajo + aire blanco puro
      ctx.fillStyle = RED;
      ctx.fillRect(0, 0, W, 18);
      ctx.fillRect(0, H - 18, W, 18);

      // Corazón pequeño y limpio arriba
      drawHeart(ctx, W / 2, 194, 20, RED);
    }
  }

  function drawQrCode(qr, boxX, boxY, boxSize) {
    // Marco blanco del QR con borde fino rojo
    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    roundRectPath(ctx, boxX, boxY, boxSize, boxSize, 28);
    ctx.fill();

    ctx.strokeStyle = state.style === "minimal" ? "#F0D5D8" : RED_SOFT;
    ctx.lineWidth = 3;
    roundRectPath(ctx, boxX, boxY, boxSize, boxSize, 28);
    ctx.stroke();

    const quietPadding = 54;
    const innerSize = boxSize - quietPadding * 2;
    const cell = innerSize / qr.size;
    const originX = boxX + quietPadding;
    const originY = boxY + quietPadding;

    const moduleColor = state.qrColor === "red" ? RED_DARK : INK;
    ctx.fillStyle = moduleColor;

    // Radio del centro reservado para el corazón (solo si está activado)
    const heartClearModules = state.centerHeart ? Math.floor(qr.size * 0.14) : 0;
    const mid = (qr.size - 1) / 2;

    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (!qr.modules[r][c]) continue;
        if (
          state.centerHeart &&
          Math.abs(r - mid) <= heartClearModules &&
          Math.abs(c - mid) <= heartClearModules
        ) {
          continue;
        }
        // Dibujar cada módulo con ligero solapamiento (+0.35px) para evitar grietas sub-píxel
        ctx.fillRect(
          originX + c * cell,
          originY + r * cell,
          cell + 0.35,
          cell + 0.35
        );
      }
    }

    if (state.centerHeart) {
      const cx = boxX + boxSize / 2;
      const cy = boxY + boxSize / 2;
      const badgeR = cell * (heartClearModules + 1.05);

      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = RED_SOFT;
      ctx.lineWidth = 3;
      ctx.stroke();

      drawHeart(ctx, cx, cy + badgeR * 0.08, badgeR * 0.56, RED);
    }

    ctx.restore();
  }

  function renderCard() {
    const W = canvas.width;  // 1200
    const H = canvas.height; // 1800

    // Fondo blanco puro
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, W, H);

    // Decoración minimalista en rojo
    drawFrameDecoration(W, H);

    // Etiqueta superior
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = RED;
    ctx.font = '700 24px "Silkscreen", monospace';
    drawTrackedText(ctx, (state.label || "").toUpperCase(), W / 2, 292, 5);

    // Título principal estilo Minecraft
    ctx.fillStyle = INK;
    ctx.font = '700 58px "Silkscreen", monospace';
    const titleLines = wrapLines(ctx, state.title || "Tengo algo para vos", W - 240);
    let currentY = 382;
    titleLines.slice(0, 2).forEach((line) => {
      ctx.fillText(line, W / 2, currentY);
      currentY += 74;
    });

    // Línea roja minimalista debajo del título
    const lineY = currentY - 18;
    ctx.fillStyle = RED;
    ctx.fillRect(W / 2 - 54, lineY, 108, 6);

    // Subtítulo
    ctx.fillStyle = MUTED;
    ctx.font = '400 42px "VT323", monospace';
    const subLines = wrapLines(ctx, state.subtitle || "", W - 260);
    let subY = lineY + 54;
    subLines.slice(0, 2).forEach((line) => {
      ctx.fillText(line, W / 2, subY);
      subY += 42;
    });

    // Código QR centrado
    const qrBoxSize = 680;
    const qrBoxX = (W - qrBoxSize) / 2;
    const qrBoxY = Math.max(620, subY + 38);

    try {
      const targetUrl = (state.url || "").trim() || "https://tu-link-aca.netlify.app";
      const qr = window.QREngine.generate(targetUrl, "H");
      drawQrCode(qr, qrBoxX, qrBoxY, qrBoxSize);
    } catch (err) {
      ctx.fillStyle = RED;
      ctx.font = '700 24px "Silkscreen", monospace';
      ctx.fillText("Link demasiado largo para generar el QR", W / 2, qrBoxY + qrBoxSize / 2);
    }

    // Pie elegante con líneas laterales en rojo
    const footerY = H - 186;
    const footerText = (state.footer || "").toUpperCase();
    ctx.fillStyle = RED;
    ctx.font = '700 22px "Silkscreen", monospace';
    drawTrackedText(ctx, footerText, W / 2, footerY, 5);

    // Líneas sutiles a los costados del pie
    ctx.strokeStyle = RED_SOFT;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(210, footerY);
    ctx.lineTo(410, footerY);
    ctx.moveTo(W - 410, footerY);
    ctx.lineTo(W - 210, footerY);
    ctx.stroke();

    // Corazoncito final discreto
    drawHeart(ctx, W / 2, footerY + 56, 12, RED);
  }

  // Listeners de texto
  const bindInput = (el, key) => {
    el.addEventListener("input", () => {
      state[key] = el.value;
      renderCard();
    });
  };
  bindInput(inputUrl, "url");
  bindInput(inputLabel, "label");
  bindInput(inputTitle, "title");
  bindInput(inputSubtitle, "subtitle");
  bindInput(inputFooter, "footer");

  // Listeners de botones segmentados
  document.querySelectorAll("[data-style]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-style]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      state.style = btn.dataset.style;
      renderCard();
    });
  });

  document.querySelectorAll("[data-qrcolor]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-qrcolor]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      state.qrColor = btn.dataset.qrcolor;
      renderCard();
    });
  });

  document.querySelectorAll("[data-heart]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-heart]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      state.centerHeart = btn.dataset.heart === "yes";
      renderCard();
    });
  });

  // Descargar PNG HD
  btnDownload.addEventListener("click", () => {
    renderCard();
    const link = document.createElement("a");
    link.download = "tarjeta-qr-agustin-2027.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  });

  // Imprimir / Guardar PDF
  btnPrint.addEventListener("click", () => {
    renderCard();
    window.print();
  });

  // Render inicial + re-render cuando terminen de cargar Google Fonts
  renderCard();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(renderCard);
  }
})();
