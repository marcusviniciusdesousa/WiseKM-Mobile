// scripts/gerar-assets.js
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function criarChunk(tipo, dados) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(dados.length, 0);
  const tipoBuf = Buffer.from(tipo, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([tipoBuf, dados])), 0);
  return Buffer.concat([len, tipoBuf, dados, crcBuf]);
}

function gerarPngIcone(tamanho, caminhoSaida, comFundo) {
  const raw = Buffer.alloc(tamanho * (1 + tamanho * 4));
  const cx = tamanho / 2;
  const cy = tamanho / 2;
  const raioExterno = tamanho * 0.34;
  const raioInterno = tamanho * 0.23;

  for (let y = 0; y < tamanho; y++) {
    const rowStart = y * (1 + tamanho * 4);
    raw[rowStart] = 0; // Filtro None

    for (let x = 0; x < tamanho; x++) {
      const idx = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const angulo = Math.atan2(dy, dx); // -PI a PI

      // Cor de fundo (#090D16) ou transparente
      let r = comFundo ? 9 : 0;
      let g = comFundo ? 13 : 0;
      let b = comFundo ? 22 : 0;
      let a = comFundo ? 255 : 0;

      // Brilho radial sutil no centro
      if (comFundo && dist < tamanho * 0.48) {
        const fator = 1 - dist / (tamanho * 0.48);
        r = Math.min(255, Math.round(r + 12 * fator));
        g = Math.min(255, Math.round(g + 28 * fator));
        b = Math.min(255, Math.round(b + 52 * fator));
      }

      // Arco de velocímetro (de 135° até 45° no sentido horário)
      const emArco =
        dist <= raioExterno &&
        dist >= raioInterno &&
        !(angulo > Math.PI * 0.28 && angulo < Math.PI * 0.72);

      if (emArco) {
        // Gradiente Sky Blue (#0EA5E9 -> #38BDF8)
        const progresso = (x / tamanho) * 0.4 + 0.6;
        r = Math.round(14 + 42 * (1 - progresso));
        g = Math.round(165 + 24 * (1 - progresso));
        b = Math.round(233 + 15 * (1 - progresso));
        a = 255;
      }

      // Ponteiro diagonal apontando para cima/direita (-42°)
      const cosA = Math.cos(-0.73);
      const sinA = Math.sin(-0.73);
      const proj = dx * cosA + dy * sinA;
      const perp = Math.abs(-dx * sinA + dy * cosA);
      const larguraPonteiro = tamanho * 0.026 * (1 - Math.max(0, proj) / (raioExterno * 1.1));

      if (proj >= -tamanho * 0.03 && proj <= raioExterno * 0.88 && perp <= larguraPonteiro) {
        r = 248;
        g = 250;
        b = 252;
        a = 255;
      }

      // Pino central do velocímetro
      if (dist <= tamanho * 0.055) {
        r = 14;
        g = 165;
        b = 233;
        a = 255;
      }
      if (dist <= tamanho * 0.024) {
        r = 255;
        g = 255;
        b = 255;
        a = 255;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tamanho, 0);
  ihdr.writeUInt32BE(tamanho, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const assinatura = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const comprimido = zlib.deflateSync(raw, { level: 6 });

  const png = Buffer.concat([
    assinatura,
    criarChunk("IHDR", ihdr),
    criarChunk("IDAT", comprimido),
    criarChunk("IEND", Buffer.alloc(0)),
  ]);

  fs.mkdirSync(path.dirname(caminhoSaida), { recursive: true });
  fs.writeFileSync(caminhoSaida, png);
  console.log("Gerado:", caminhoSaida);
}

gerarPngIcone(1024, path.join(__dirname, "../assets/images/icon.png"), true);
gerarPngIcone(1024, path.join(__dirname, "../assets/images/adaptive-icon.png"), false);
gerarPngIcone(512, path.join(__dirname, "../assets/images/splash-logo.png"), false);
