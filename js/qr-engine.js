/**
 * Generador compacto de Códigos QR (ISO/IEC 18004, Modo Byte UTF-8, Versiones 1–15).
 * Sin dependencias externas: funciona 100% local/offline.
 * Soporta niveles de corrección de error "M" (15%) y "H" (30%, ideal para ícono central).
 */
(function (root) {
  "use strict";

  const ECC_TABLES = {
    M: {
      formatBits: 0,
      eccPerBlock: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24],
      numBlocks:   [0,  1,  1,  1,  2,  2,  4,  4,  4,  5,  5,  5,  8,  9,  9, 10]
    },
    H: {
      formatBits: 2,
      eccPerBlock: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24],
      numBlocks:   [0,  1,  1,  2,  4,  4,  4,  5,  6,  8,  8, 11, 11, 16, 16, 18]
    }
  };

  function getNumRawDataModules(ver) {
    let result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      const numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }

  function getNumDataCodewords(ver, ecc) {
    const tbl = ECC_TABLES[ecc];
    return Math.floor(getNumRawDataModules(ver) / 8) - tbl.eccPerBlock[ver] * tbl.numBlocks[ver];
  }

  function getAlignmentPatternPositions(ver) {
    if (ver === 1) return [];
    const numAlign = Math.floor(ver / 7) + 2;
    const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
    const result = [6];
    for (let pos = ver * 4 + 10; result.length < numAlign; pos -= step) {
      result.splice(1, 0, pos);
    }
    return result;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const encoded = unescape(encodeURIComponent(str));
    const out = [];
    for (let i = 0; i < encoded.length; i++) out.push(encoded.charCodeAt(i));
    return out;
  }

  function gfMultiply(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function rsComputeDivisor(degree) {
    const result = new Array(degree).fill(0);
    result[degree - 1] = 1;
    let rootVal = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < result.length; j++) {
        result[j] = gfMultiply(result[j], rootVal);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      rootVal = gfMultiply(rootVal, 0x02);
    }
    return result;
  }

  function rsComputeRemainder(data, divisor) {
    const result = new Array(divisor.length).fill(0);
    for (const b of data) {
      const factor = b ^ result.shift();
      result.push(0);
      for (let i = 0; i < divisor.length; i++) {
        result[i] ^= gfMultiply(divisor[i], factor);
      }
    }
    return result;
  }

  function appendBits(val, len, bitBuf) {
    for (let i = len - 1; i >= 0; i--) {
      bitBuf.push((val >>> i) & 1);
    }
  }

  function encodeByteData(bytes, ver, ecc) {
    const dataCapacity = getNumDataCodewords(ver, ecc);
    const bitBuf = [];

    // Modo Byte = 0100
    appendBits(0x4, 4, bitBuf);
    // Longitud en bytes (8 bits en v1..9, 16 bits en v10..15)
    appendBits(bytes.length, ver <= 9 ? 8 : 16, bitBuf);
    for (const b of bytes) appendBits(b, 8, bitBuf);

    // Terminador (hasta 4 ceros)
    const capacityBits = dataCapacity * 8;
    appendBits(0, Math.min(4, capacityBits - bitBuf.length), bitBuf);
    // Relleno hasta múltiplo de 8
    appendBits(0, (8 - (bitBuf.length % 8)) % 8, bitBuf);

    // Bytes de relleno alternados 0xEC y 0x11
    for (let padByte = 0xec; bitBuf.length < capacityBits; padByte ^= 0xec ^ 0x11) {
      appendBits(padByte, 8, bitBuf);
    }

    const codewords = new Array(dataCapacity).fill(0);
    for (let i = 0; i < bitBuf.length; i++) {
      codewords[i >>> 3] |= bitBuf[i] << (7 - (i & 7));
    }
    return codewords;
  }

  function addEccAndInterleave(data, ver, ecc) {
    const tbl = ECC_TABLES[ecc];
    const numBlocks = tbl.numBlocks[ver];
    const blockEccLen = tbl.eccPerBlock[ver];
    const rawCodewords = Math.floor(getNumRawDataModules(ver) / 8);
    const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);

    const blocks = [];
    const rsDiv = rsComputeDivisor(blockEccLen);
    let offset = 0;
    for (let i = 0; i < numBlocks; i++) {
      const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
      const dat = data.slice(offset, offset + datLen);
      offset += datLen;
      const ec = rsComputeRemainder(dat, rsDiv);
      if (i < numShortBlocks) dat.push(0);
      blocks.push(dat.concat(ec));
    }

    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
      for (let j = 0; j < blocks.length; j++) {
        if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) {
          result.push(blocks[j][i]);
        }
      }
    }
    return result;
  }

  function buildQrMatrix(text, eccLevel) {
    const ecc = ECC_TABLES[eccLevel] ? eccLevel : "H";
    const bytes = utf8Bytes(text || " ");

    // Elegir la versión más pequeña (1..15) donde entren los datos
    let version = -1;
    for (let v = 1; v <= 15; v++) {
      const headerBits = 4 + (v <= 9 ? 8 : 16);
      const totalBits = headerBits + bytes.length * 8;
      if (totalBits <= getNumDataCodewords(v, ecc) * 8) {
        version = v;
        break;
      }
    }
    if (version === -1) {
      throw new Error("La URL es demasiado larga para este generador QR.");
    }

    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunction = Array.from({ length: size }, () => new Array(size).fill(false));

    function setFunctionModule(x, y, isDark) {
      modules[y][x] = isDark;
      isFunction[y][x] = true;
    }

    function drawFinderPattern(cx, cy) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const xx = cx + dx;
          const yy = cy + dy;
          if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
            const dist = Math.max(Math.abs(dx), Math.abs(dy));
            setFunctionModule(xx, yy, dist !== 2 && dist !== 4);
          }
        }
      }
    }

    function drawAlignmentPattern(cx, cy) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunctionModule(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }

    function drawFormatBits(mask) {
      const data = (ECC_TABLES[ecc].formatBits << 3) | mask;
      let rem = data;
      for (let i = 0; i < 10; i++) {
        rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      }
      const bits = ((data << 10) | rem) ^ 0x5412;

      for (let i = 0; i <= 5; i++) setFunctionModule(8, i, ((bits >>> i) & 1) !== 0);
      setFunctionModule(8, 7, ((bits >>> 6) & 1) !== 0);
      setFunctionModule(8, 8, ((bits >>> 7) & 1) !== 0);
      setFunctionModule(7, 8, ((bits >>> 8) & 1) !== 0);
      for (let i = 9; i < 15; i++) setFunctionModule(14 - i, 8, ((bits >>> i) & 1) !== 0);

      for (let i = 0; i < 8; i++) setFunctionModule(size - 1 - i, 8, ((bits >>> i) & 1) !== 0);
      for (let i = 8; i < 15; i++) setFunctionModule(8, size - 15 + i, ((bits >>> i) & 1) !== 0);
      setFunctionModule(8, size - 8, true); // Módulo oscuro fijo
    }

    function drawVersionBits() {
      if (version < 7) return;
      let rem = version;
      for (let i = 0; i < 12; i++) {
        rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      }
      const bits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = ((bits >>> i) & 1) !== 0;
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunctionModule(a, b, bit);
        setFunctionModule(b, a, bit);
      }
    }

    // 1. Patrones de sincronización (timing)
    for (let i = 0; i < size; i++) {
      setFunctionModule(6, i, i % 2 === 0);
      setFunctionModule(i, 6, i % 2 === 0);
    }

    // 2. Patrones buscadores (3 esquinas)
    drawFinderPattern(3, 3);
    drawFinderPattern(size - 4, 3);
    drawFinderPattern(3, size - 4);

    // 3. Patrones de alineación
    const alignPos = getAlignmentPatternPositions(version);
    for (let i = 0; i < alignPos.length; i++) {
      for (let j = 0; j < alignPos.length; j++) {
        if (
          !(i === 0 && j === 0) &&
          !(i === 0 && j === alignPos.length - 1) &&
          !(i === alignPos.length - 1 && j === 0)
        ) {
          drawAlignmentPattern(alignPos[i], alignPos[j]);
        }
      }
    }

    // 4. Información de formato (placeholder) y versión
    drawFormatBits(0);
    drawVersionBits();

    // 5. Colocar los bits codificados + corrección de error en zigzag
    const dataCw = encodeByteData(bytes, version, ecc);
    const allCw = addEccAndInterleave(dataCw, version, ecc);

    let bitIndex = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunction[y][x] && bitIndex < allCw.length * 8) {
            modules[y][x] = ((allCw[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
            bitIndex++;
          }
        }
      }
    }

    // 6. Probar las 8 máscaras y elegir la de menor penalización (ISO 18004)
    function applyMask(mask) {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (isFunction[y][x]) continue;
          let invert = false;
          switch (mask) {
            case 0: invert = (x + y) % 2 === 0; break;
            case 1: invert = y % 2 === 0; break;
            case 2: invert = x % 3 === 0; break;
            case 3: invert = (x + y) % 3 === 0; break;
            case 4: invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
            case 5: invert = ((x * y) % 2) + ((x * y) % 3) === 0; break;
            case 6: invert = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break;
            case 7: invert = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0; break;
          }
          if (invert) modules[y][x] = !modules[y][x];
        }
      }
    }

    function getPenaltyScore() {
      let score = 0;

      // Regla 1: filas y columnas con >= 5 módulos iguales seguidos
      for (let y = 0; y < size; y++) {
        let runColor = modules[y][0];
        let runLen = 1;
        for (let x = 1; x < size; x++) {
          if (modules[y][x] === runColor) {
            runLen++;
            if (runLen === 5) score += 3;
            else if (runLen > 5) score += 1;
          } else {
            runColor = modules[y][x];
            runLen = 1;
          }
        }
      }
      for (let x = 0; x < size; x++) {
        let runColor = modules[0][x];
        let runLen = 1;
        for (let y = 1; y < size; y++) {
          if (modules[y][x] === runColor) {
            runLen++;
            if (runLen === 5) score += 3;
            else if (runLen > 5) score += 1;
          } else {
            runColor = modules[y][x];
            runLen = 1;
          }
        }
      }

      // Regla 2: bloques 2x2 del mismo color
      for (let y = 0; y < size - 1; y++) {
        for (let x = 0; x < size - 1; x++) {
          const c = modules[y][x];
          if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) {
            score += 3;
          }
        }
      }

      // Regla 4: proporción de módulos oscuros cercana al 50%
      let dark = 0;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (modules[y][x]) dark++;
        }
      }
      const total = size * size;
      const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
      score += Math.max(0, k) * 10;

      return score;
    }

    let bestMask = 0;
    let minPenalty = Infinity;
    for (let m = 0; m < 8; m++) {
      applyMask(m);
      drawFormatBits(m);
      const p = getPenaltyScore();
      if (p < minPenalty) {
        minPenalty = p;
        bestMask = m;
      }
      applyMask(m); // revertir
    }

    applyMask(bestMask);
    drawFormatBits(bestMask);

    return {
      version,
      size,
      ecc,
      mask: bestMask,
      modules
    };
  }

  root.QREngine = {
    generate: buildQrMatrix
  };
})(typeof window !== "undefined" ? window : globalThis);
