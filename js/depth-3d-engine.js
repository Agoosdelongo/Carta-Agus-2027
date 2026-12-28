/**
 * =========================================================================
 *  MOTOR 3D VOLUMÉTRICO EN TIEMPO REAL (WebGL Depth + Normal + Rim Lighting)
 * =========================================================================
 *  Convierte renders PNG transparentes (DualSense PS5 y poses de Agus) en
 *  objetos 3D con volumen real en tiempo real:
 *   1) Calcula un campo de profundidad 3D suave (Distance Transform + perfil
 *      esférico/anatómico + micro-relieve de textura) y un Normal Map 3D.
 *   2) Aplica Parallax Occlusion Mapping (desplazamiento volumétrico real al
 *      inclinar/girar: sticks, cabeza, nariz y zapatillas sobresalen de verdad).
 *   3) Iluminación 3D dinámica en vivo: luz especular de estudio que recorre
 *      las curvas, Fresnel Rim Light escultórico, Ambient Occlusion y luz
 *      puntual roja LED que rebota solo en las caras 3D orientadas al LED.
 * =========================================================================
 */
(function () {
  "use strict";

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      vUv.y = 1.0 - vUv.y;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;

    uniform sampler2D uColorA;
    uniform sampler2D uDepthA;
    uniform sampler2D uColorB;
    uniform sampler2D uDepthB;
    uniform float uMix;

    uniform vec2 uTilt;          // (-1..1, -1..1) inclinación 3D
    uniform float uDepthScale;   // intensidad del desplazamiento 3D
    uniform float uPad;          // margen UV para que el parallax no corte bordes
    uniform float uDarkMode;     // 0 claro | 1 oscuro
    uniform float uSpecularStr;  // fuerza brillo especular
    uniform float uRimStr;       // fuerza luz de borde (Fresnel rim)
    uniform vec3 uKeyLightDir;   // dirección luz principal de estudio
    uniform vec3 uLedPos;        // posición luz roja LED (x, y en UV, z altura)
    uniform float uLedIntensity; // intensidad del rebote rojo LED
    uniform vec3 uLedColor;      // color del rebote LED

    vec4 sampleDepthBlended(vec2 uv) {
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        return vec4(0.5, 0.5, 1.0, 0.0);
      }
      vec4 dA = texture2D(uDepthA, uv);
      if (uMix <= 0.001) return dA;
      vec4 dB = texture2D(uDepthB, uv);
      return mix(dA, dB, uMix);
    }

    vec4 sampleColorBlended(vec2 uv) {
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        return vec4(0.0);
      }
      vec4 cA = texture2D(uColorA, uv);
      if (uMix <= 0.001) return cA;
      vec4 cB = texture2D(uColorB, uv);
      return mix(cA, cB, uMix);
    }

    void main() {
      // Mapear UV con un pequeño margen interior para permitir desplazamiento 3D limpio
      vec2 baseUv = (vUv - vec2(uPad)) / (1.0 - 2.0 * uPad);

      // Parallax Occlusion Mapping (8 pasos) para volumen real al inclinar/girar
      vec2 parallaxDir = uTilt * uDepthScale;
      const int STEPS = 8;
      float layerStep = 1.0 / float(STEPS);
      float curLayer = 1.0;
      vec2 deltaUv = parallaxDir * layerStep;
      vec2 curUv = baseUv + parallaxDir * 0.42;

      float h = sampleDepthBlended(curUv).a;
      vec2 prevUv = curUv;
      float prevH = h;
      float prevLayer = curLayer;

      for (int i = 0; i < STEPS; i++) {
        if (h >= curLayer) break;
        prevUv = curUv;
        prevH = h;
        prevLayer = curLayer;
        curUv -= deltaUv;
        curLayer -= layerStep;
        h = sampleDepthBlended(curUv).a;
      }

      // Refinamiento lineal entre el paso actual y el anterior (cero escalonado)
      float afterD = h - curLayer;
      float beforeD = prevH - prevLayer;
      float denom = afterD - beforeD;
      float weight = abs(denom) > 0.0001 ? clamp(afterD / denom, 0.0, 1.0) : 0.0;
      vec2 finalUv = mix(curUv, prevUv, weight);

      vec4 col = sampleColorBlended(finalUv);
      if (col.a < 0.015) discard;

      vec4 dn = sampleDepthBlended(finalUv);
      float height = dn.a;
      vec3 N = normalize(vec3(
        (dn.r * 2.0 - 1.0) + uTilt.x * 0.28,
        (dn.g * 2.0 - 1.0) + uTilt.y * 0.28,
        max(0.18, dn.b * 2.0 - 1.0)
      ));

      // Vector de vista
      vec3 V = normalize(vec3(-uTilt.x * 0.35, -uTilt.y * 0.35, 1.0));

      // 1. Luz principal suave tipo softbox (arriba-izquierda) + relleno cálido (sombras nunca negras)
      vec3 L = normalize(uKeyLightDir + vec3(-uTilt.x * 0.28, -uTilt.y * 0.24, 0.0));
      float ndl = dot(N, L);
      float softboxDiff = clamp((ndl + 0.65) / 1.65, 0.0, 1.0);
      vec3 fillDir = normalize(vec3(0.65, 0.15, 0.72));
      float fillDiff = clamp((dot(N, fillDir) + 0.4) / 1.4, 0.0, 1.0) * 0.12;
      float sculptShade = mix(0.84, 1.05, softboxDiff) + fillDiff;

      // 2. Ambient Occlusion más marcado en pliegues, cuello y bordes bajos
      float ao = mix(0.84, 1.02, smoothstep(0.0, 0.72, height));

      // 3. Acabado mate Pixar suave (sheen aterciopelado, cero brillo plástico duro)
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), 18.0) * (uSpecularStr * 0.55);
      float velvetSheen = pow(max(dot(N, H), 0.0), 4.5) * (uSpecularStr * 0.34);

      // 4. Fresnel Rim Light trasero sutil para despegar la silueta del fondo
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.7);
      float topRimMask = clamp(0.48 - N.y * 0.65, 0.0, 1.0);
      vec3 rimCol = mix(vec3(1.0, 0.97, 0.95), vec3(1.0, 0.88, 0.90), uDarkMode);
      vec3 rimLight = rimCol * fresnel * uRimStr * (0.52 + 0.55 * topRimMask) * (1.0 + uDarkMode * 0.42);

      // 5. Luz puntual roja LED rebotando solo en caras 3D orientadas hacia el LED
      vec3 ledBounce = vec3(0.0);
      if (uLedIntensity > 0.005) {
        vec3 toLed = vec3(uLedPos.xy - finalUv, uLedPos.z);
        float distLed = length(toLed);
        vec3 ledDir = toLed / max(distLed, 0.001);
        float ledAtten = 1.0 / (1.0 + distLed * distLed * 9.5);
        float ledNdl = clamp((dot(N, ledDir) + 0.28) / 1.28, 0.0, 1.0);
        float ledFresnel = 0.55 + 0.65 * fresnel;
        ledBounce = uLedColor * (ledAtten * ledNdl * ledFresnel * uLedIntensity);
      }

      vec3 baseRgb = col.rgb / max(col.a, 0.001);
      vec3 lit = baseRgb * (sculptShade * ao);
      lit += vec3(1.0, 0.97, 0.95) * (spec + velvetSheen) * (0.4 + 0.6 * height);
      lit += rimLight;
      lit += ledBounce;

      // Proteger contra sobreexposición y salida premultiplicada (cero halo oscuro en bordes blancos)
      lit = clamp(lit, 0.0, 1.0);

      gl_FragColor = vec4(lit * col.a, col.a);
    }
  `;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  /**
   * Genera en ~3ms un Mapa de Profundidad + Normal Map 3D suave a partir del PNG
   */
  function buildDepthNormalImageData(img, preset) {
    const maxDim = preset === "dualsense" ? 220 : 180;
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const w = aspect >= 1 ? maxDim : Math.max(48, Math.round(maxDim * aspect));
    const h = aspect >= 1 ? Math.max(48, Math.round(maxDim / aspect)) : maxDim;

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img._raw || img, 0, 0, w, h);

    // Puede lanzar SecurityError solo si se abre directo por file://
    const src = ctx.getImageData(0, 0, w, h).data;
    const n = w * h;
    const dist = new Float32Array(n);
    const luma = new Float32Array(n);
    const INF = 1e6;

    for (let i = 0; i < n; i++) {
      const a = src[i * 4 + 3];
      dist[i] = a > 28 ? INF : 0;
      luma[i] = (src[i * 4] * 0.299 + src[i * 4 + 1] * 0.587 + src[i * 4 + 2] * 0.114) / 255;
    }

    // Chamfer Distance Transform (2 pasadas) para distancia suave al contorno
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        let d = dist[idx];
        if (d === 0) continue;
        if (x > 0) d = Math.min(d, dist[idx - 1] + 1.0);
        if (y > 0) {
          d = Math.min(d, dist[idx - w] + 1.0);
          if (x > 0) d = Math.min(d, dist[idx - w - 1] + 1.414);
          if (x < w - 1) d = Math.min(d, dist[idx - w + 1] + 1.414);
        }
        dist[idx] = d;
      }
    }
    for (let y = h - 1; y >= 0; y--) {
      const row = y * w;
      for (let x = w - 1; x >= 0; x--) {
        const idx = row + x;
        let d = dist[idx];
        if (d === 0) continue;
        if (x < w - 1) d = Math.min(d, dist[idx + 1] + 1.0);
        if (y < h - 1) {
          d = Math.min(d, dist[idx + w] + 1.0);
          if (x > 0) d = Math.min(d, dist[idx + w - 1] + 1.414);
          if (x < w - 1) d = Math.min(d, dist[idx + w + 1] + 1.414);
        }
        dist[idx] = d;
      }
    }

    // Construir altura 3D esférica + refuerzos anatómicos / DualSense
    const maxRadius = Math.min(w, h) * (preset === "dualsense" ? 0.23 : 0.27);
    const height = new Float32Array(n);

    for (let y = 0; y < h; y++) {
      const ny = y / (h - 1);
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const nx = x / (w - 1);
        const idx = row + x;
        if (dist[idx] <= 0) {
          height[idx] = 0;
          continue;
        }
        const u = Math.min(1, dist[idx] / maxRadius);
        // Perfil de domo esférico real (pendiente redondeada en bordes)
        let dome = Math.sqrt(Math.max(0, 1 - (1 - u) * (1 - u)));
        let boost = 0;

        if (preset === "dualsense") {
          // Sticks L3 / R3 sobresalen notablemente hacia adelante en 3D
          const dL = Math.hypot((nx - 0.348) * 1.55, ny - 0.536);
          const dR = Math.hypot((nx - 0.652) * 1.55, ny - 0.536);
          if (dL < 0.115) boost += Math.cos((dL / 0.115) * Math.PI * 0.5) * 0.42;
          if (dR < 0.115) boost += Math.cos((dR / 0.115) * Math.PI * 0.5) * 0.42;

          // Botones de acción (X, △, ○, □) y cruceta ligeramente elevados
          const dX = Math.hypot((nx - 0.827) * 1.55, ny - 0.386);
          if (dX < 0.068) boost += Math.cos((dX / 0.068) * Math.PI * 0.5) * 0.22;

          // Mangos ergonómicos curvos con más volumen frontal
          const gripL = Math.hypot((nx - 0.145) * 1.25, (ny - 0.58) * 0.85);
          const gripR = Math.hypot((nx - 0.855) * 1.25, (ny - 0.58) * 0.85);
          if (gripL < 0.26) boost += Math.cos((gripL / 0.26) * Math.PI * 0.5) * 0.16;
          if (gripR < 0.26) boost += Math.cos((gripR / 0.26) * Math.PI * 0.5) * 0.16;

          // Touchpad levemente plano/inclinado en el centro
          if (nx > 0.31 && nx < 0.69 && ny > 0.05 && ny < 0.38) {
            dome = Math.min(dome, 0.72);
          }
        } else {
          // Personaje Agus: cabeza esférica bien voluminosa + pecho/zapas con relieve
          const dHead = Math.hypot((nx - 0.5) * 1.35, (ny - 0.26) * 2.0);
          if (dHead < 0.52) {
            boost += Math.cos((dHead / 0.52) * Math.PI * 0.5) * 0.34;
          }
          const dTorso = Math.hypot((nx - 0.5) * 1.5, (ny - 0.58) * 2.2);
          if (dTorso < 0.48) {
            boost += Math.cos((dTorso / 0.48) * Math.PI * 0.5) * 0.14;
          }
          // Zapatillas adelantadas en el frente
          if (ny > 0.8) {
            boost += (ny - 0.8) * 0.65;
          }
        }

        // Micro-relieve sutil de pliegues, pelo, costuras y botones
        const micro = (luma[idx] - 0.45) * 0.14;
        height[idx] = Math.max(0.02, Math.min(1.0, dome * 0.78 + boost + micro));
      }
    }

    // Suavizado separable rápido (2 pasadas) para normales sedosas sin ruido
    const smoothH = new Float32Array(n);
    const tmpH = new Float32Array(n);
    for (let pass = 0; pass < 2; pass++) {
      const srcArr = pass === 0 ? height : smoothH;
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const i = row + x;
          if (dist[i] <= 0) {
            tmpH[i] = 0;
            continue;
          }
          const l = x > 0 ? srcArr[i - 1] : srcArr[i];
          const r = x < w - 1 ? srcArr[i + 1] : srcArr[i];
          tmpH[i] = (l + srcArr[i] * 2 + r) * 0.25;
        }
      }
      for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const i = row + x;
          if (dist[i] <= 0) {
            smoothH[i] = 0;
            continue;
          }
          const u = y > 0 ? tmpH[i - w] : tmpH[i];
          const d = y < h - 1 ? tmpH[i + w] : tmpH[i];
          smoothH[i] = (u + tmpH[i] * 2 + d) * 0.25;
        }
      }
    }

    // Empaquetar Normal Map (RGB) + Height (A)
    const out = new Uint8Array(n * 4);
    const strength = preset === "dualsense" ? 5.2 : 6.0;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        const hL = x > 0 ? smoothH[i - 1] : smoothH[i];
        const hR = x < w - 1 ? smoothH[i + 1] : smoothH[i];
        const hU = y > 0 ? smoothH[i - w] : smoothH[i];
        const hD = y < h - 1 ? smoothH[i + w] : smoothH[i];

        const gx = (hL - hR) * strength;
        const gy = (hU - hD) * strength;
        const gz = 1.0;
        const len = Math.hypot(gx, gy, gz) || 1;

        const o = i * 4;
        out[o] = Math.round(((gx / len) * 0.5 + 0.5) * 255);
        out[o + 1] = Math.round(((gy / len) * 0.5 + 0.5) * 255);
        out[o + 2] = Math.round(((gz / len) * 0.5 + 0.5) * 255);
        out[o + 3] = Math.round(Math.max(0, Math.min(1, smoothH[i])) * 255);
      }
    }

    return { width: w, height: h, data: out };
  }

  function createGlTextureFromImage(gl, img) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    return tex;
  }

  function createGlTextureFromBytes(gl, width, height, data) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return tex;
  }

  /**
   * Crea un renderizador 3D volumétrico WebGL sobre un <canvas>
   */
  function createDepth3DRenderer(canvas, options) {
    const opts = options || {};
    const preset = opts.preset || "character";
    const gl =
      canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        powerPreference: "high-performance"
      }) ||
      canvas.getContext("experimental-webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true
      });

    if (!gl) return null;

    const prog = createProgram(gl);
    if (!prog) return null;

    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const loc = {
      aPos: gl.getAttribLocation(prog, "aPos"),
      uColorA: gl.getUniformLocation(prog, "uColorA"),
      uDepthA: gl.getUniformLocation(prog, "uDepthA"),
      uColorB: gl.getUniformLocation(prog, "uColorB"),
      uDepthB: gl.getUniformLocation(prog, "uDepthB"),
      uMix: gl.getUniformLocation(prog, "uMix"),
      uTilt: gl.getUniformLocation(prog, "uTilt"),
      uDepthScale: gl.getUniformLocation(prog, "uDepthScale"),
      uPad: gl.getUniformLocation(prog, "uPad"),
      uDarkMode: gl.getUniformLocation(prog, "uDarkMode"),
      uSpecularStr: gl.getUniformLocation(prog, "uSpecularStr"),
      uRimStr: gl.getUniformLocation(prog, "uRimStr"),
      uKeyLightDir: gl.getUniformLocation(prog, "uKeyLightDir"),
      uLedPos: gl.getUniformLocation(prog, "uLedPos"),
      uLedIntensity: gl.getUniformLocation(prog, "uLedIntensity"),
      uLedColor: gl.getUniformLocation(prog, "uLedColor")
    };

    const textures = {}; // key -> { colorTex, depthTex, w, h }
    let broken = false;

    function normalizeCharacterSource(img, scaleMul) {
      const tw = 384;
      const th = 512;
      const c = document.createElement("canvas");
      c.width = tw;
      c.height = th;
      const ctx = c.getContext("2d");
      const padX = tw * 0.05;
      const padTop = th * 0.04;
      const padBot = th * 0.03;
      const availW = tw - padX * 2;
      const availH = th - padTop - padBot;
      // Escala consistente por pose para que la cabeza nunca "salte" de tamaño entre poses!
      const baseScale = Math.min(availW / img.naturalWidth, availH / img.naturalHeight);
      const scale = Math.min(availW / img.naturalWidth, baseScale * (scaleMul || 1.0));
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = (tw - dw) * 0.5;
      const dy = th - padBot - dh;
      ctx.drawImage(img, dx, dy, dw, dh);
      return c;
    }

    function registerImage(key, img, scaleMul) {
      if (broken || !img || !img.complete || img.naturalWidth === 0) return false;
      if (textures[key]) return true;
      try {
        const source = preset === "character" ? normalizeCharacterSource(img, scaleMul) : img;
        const srcW = source.naturalWidth || source.width;
        const srcH = source.naturalHeight || source.height;
        const dn = buildDepthNormalImageData(
          {
            naturalWidth: srcW,
            naturalHeight: srcH,
            width: srcW,
            height: srcH,
            _raw: source
          },
          preset
        );
        const colorTex = createGlTextureFromImage(gl, source);
        const depthTex = createGlTextureFromBytes(gl, dn.width, dn.height, dn.data);
        textures[key] = {
          colorTex,
          depthTex,
          w: srcW,
          h: srcH
        };
        return true;
      } catch (_) {
        // Fallback automático (por ejemplo si se abre por file:// sin servidor)
        broken = true;
        return false;
      }
    }

    function hasKey(key) {
      return !broken && Boolean(textures[key]);
    }

    function resize(cssWidth, cssHeight) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.max(2, Math.round(cssWidth * dpr));
      const ph = Math.max(2, Math.round(cssHeight * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    }

    function render(params) {
      if (broken) return false;
      const tA = textures[params.keyA];
      if (!tA) return false;
      const tB = (params.keyB && textures[params.keyB]) || tA;
      const mixAmt = params.keyB && textures[params.keyB] ? params.mix || 0 : 0;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tA.colorTex);
      gl.uniform1i(loc.uColorA, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tA.depthTex);
      gl.uniform1i(loc.uDepthA, 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, tB.colorTex);
      gl.uniform1i(loc.uColorB, 2);

      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, tB.depthTex);
      gl.uniform1i(loc.uDepthB, 3);

      gl.uniform1f(loc.uMix, mixAmt);
      gl.uniform2f(loc.uTilt, params.tiltX || 0, params.tiltY || 0);
      gl.uniform1f(loc.uDepthScale, params.depthScale != null ? params.depthScale : 0.038);
      gl.uniform1f(loc.uPad, params.pad != null ? params.pad : 0.04);
      gl.uniform1f(loc.uDarkMode, params.darkMode ? 1.0 : 0.0);
      gl.uniform1f(loc.uSpecularStr, params.specular != null ? params.specular : 0.24);
      gl.uniform1f(loc.uRimStr, params.rim != null ? params.rim : 0.22);

      const kl = params.keyLight || [-0.28, -0.52, 0.8];
      gl.uniform3f(loc.uKeyLightDir, kl[0], kl[1], kl[2]);

      const lp = params.ledPos || [-0.22, 0.76, 0.35];
      gl.uniform3f(loc.uLedPos, lp[0], lp[1], lp[2]);
      gl.uniform1f(loc.uLedIntensity, params.ledIntensity || 0.0);

      const lc = params.ledColor || [1.0, 0.16, 0.24];
      gl.uniform3f(loc.uLedColor, lc[0], lc[1], lc[2]);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return true;
    }

    return {
      registerImage,
      hasKey,
      resize,
      render,
      isBroken: () => broken
    };
  }

  window.Depth3DEngine = {
    create: createDepth3DRenderer
  };
})();
