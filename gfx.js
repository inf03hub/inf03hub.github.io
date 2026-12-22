/* =====================================================================
   INF.03 Hub – grafika modułu GIMP (window.INF_GFX)
   Wszystkie obrazy powstają w przeglądarce na <canvas>: nie ma plików
   zewnętrznych, więc podglądy i pobieranie działają także z file://.
     SCENES  – rysunki o dowolnych wymiarach (nazwa sceny w content/gimp.py)
     OPS     – operacje odpowiadające poleceniom GIMP-a (skaluj, kadruj …)
     build() – wykonuje przepis { scene|from, w, h, p, ops } i zwraca canvas
   ===================================================================== */
window.INF_GFX = (function () {
  'use strict';

  const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const TAU = Math.PI * 2;

  function make(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.round(w); c.height = Math.round(h);
    return c;
  }
  // tryb wybiera pierwsze getContext(), a prawie każdy obrazek jest potem czytany przez getImageData()
  const ctx2d = c => c.getContext('2d', { willReadFrequently: true });

  /** powtarzalny generator liczb – plik startowy zawsze wygląda tak samo */
  function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

  /* ------------------------------------------------------------ kształty */
  const path = (g, fill, fn) => { g.beginPath(); fn(g); if (fill) { g.fillStyle = fill; g.fill(); } };
  const circle = (g, x, y, r, fill) => path(g, fill, () => g.arc(x, y, r, 0, TAU));
  const ellipse = (g, x, y, rx, ry, fill, rot = 0) => path(g, fill, () => g.ellipse(x, y, rx, ry, rot, 0, TAU));
  const poly = (g, pts, fill) => path(g, fill, () => { pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); });
  const rect = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
  function round(g, x, y, w, h, r, fill) {
    path(g, fill, () => {
      g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    });
  }
  function grad(g, x0, y0, x1, y1, stops) {
    const k = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((c, i) => k.addColorStop(i / (stops.length - 1), c));
    return k;
  }
  function hills(g, w, base, amp, color, phase, h) {
    path(g, color, () => {
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) g.lineTo(x, base - amp * (0.6 * Math.sin(x / w * 5 + phase) + 0.4 * Math.sin(x / w * 11 + phase * 2)));
      g.lineTo(w, h); g.closePath();
    });
  }
  function cloud(g, x, y, s, color = 'rgba(255,255,255,.85)') {
    [[0, 0, 1], [1.1, -0.35, 1.25], [2.3, 0, 1]].forEach(([dx, dy, r]) => circle(g, x + dx * s, y + dy * s, r * s, color));
    rect(g, x, y, 2.3 * s, s, color);
  }
  function text(g, s, x, y, size, color, { weight = 700, align = 'left', base = 'alphabetic', family = FONT } = {}) {
    g.font = `${weight} ${size}px ${family}`; g.textAlign = align; g.textBaseline = base; g.fillStyle = color; g.fillText(s, x, y);
  }

  /* ------------------------------------------------------------ pojedyncze obiekty */
  function balloon(g, x, y, r, colors) {
    g.save(); g.translate(x, y);
    path(g, null, () => { g.moveTo(0, r * 1.35); g.bezierCurveTo(-r * 1.35, r * 0.55, -r * 1.1, -r, 0, -r); g.bezierCurveTo(r * 1.1, -r, r * 1.35, r * 0.55, 0, r * 1.35); });
    g.save(); g.clip();
    for (let i = 0; i < 6; i++) rect(g, -r * 1.2 + i * r * 0.4, -r, r * 0.41, r * 2.5, colors[i % colors.length]);
    g.restore();
    g.strokeStyle = '#4b3a2a'; g.lineWidth = Math.max(1, r * 0.025);
    g.beginPath(); g.moveTo(-r * 0.16, r * 1.24); g.lineTo(-r * 0.15, r * 1.6); g.moveTo(r * 0.16, r * 1.24); g.lineTo(r * 0.15, r * 1.6); g.stroke();
    round(g, -r * 0.19, r * 1.58, r * 0.38, r * 0.3, r * 0.05, '#8a5a2b');
    g.restore();
  }
  function cup(g, x, y, s, color = '#c0452c') {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.lineWidth = 16; g.strokeStyle = color; g.beginPath(); g.arc(72, -4, 30, -Math.PI / 2, Math.PI / 2); g.stroke();
    path(g, color, () => { g.moveTo(-76, -60); g.lineTo(76, -60); g.bezierCurveTo(76, 50, 50, 70, 26, 72); g.lineTo(-26, 72); g.bezierCurveTo(-50, 70, -76, 50, -76, -60); });
    ellipse(g, 0, -60, 76, 15, '#e06b4f'); ellipse(g, 0, -58, 64, 10, '#4a2817');
    ellipse(g, 0, 78, 84, 11, '#8f2f1c');
    g.restore();
  }
  function apple(g, w, h) {
    const s = Math.min(w, h) / 400;
    g.save(); g.translate(w / 2, h / 2); g.scale(s, s);
    path(g, '#c8202f', () => {
      g.moveTo(0, -78); g.bezierCurveTo(-60, -125, -150, -90, -145, 10); g.bezierCurveTo(-140, 95, -80, 160, -38, 150);
      g.bezierCurveTo(-15, 143, 15, 143, 38, 150); g.bezierCurveTo(80, 160, 140, 95, 145, 10); g.bezierCurveTo(150, -90, 60, -125, 0, -78);
    });
    ellipse(g, -78, -20, 20, 48, '#e4606a', 0.35);
    g.strokeStyle = '#5b3a1d'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -80); g.quadraticCurveTo(4, -120, 24, -146); g.stroke();
    path(g, '#4f9a37', () => { g.moveTo(16, -112); g.quadraticCurveTo(52, -166, 112, -140); g.quadraticCurveTo(76, -88, 16, -112); });
    g.restore();
  }
  function emblem(g, w, h) {           /* logo „Azymut”: róża wiatrów + nazwa */
    const s = Math.min(w / 500, h / 400);
    g.save(); g.translate(w / 2, h / 2); g.scale(s, s);
    circle(g, 0, -45, 135, '#17506b'); circle(g, 0, -45, 114, '#f4efe2');
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(0, -45); g.rotate(i * Math.PI / 2);
      poly(g, [[0, -100], [19, -19], [0, 0]], '#d9572b'); poly(g, [[0, -100], [-19, -19], [0, 0]], '#8f3216');
      g.restore();
    }
    circle(g, 0, -45, 11, '#17506b');
    text(g, 'AZYMUT', 0, 172, 78, '#17506b', { align: 'center', weight: 800 });
    g.restore();
  }

  /* ------------------------------------------------------------ sceny */
  const SCENES = {
    zamek(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#5fa3cf', '#cfe6ee', '#f7e3bd']));
      circle(g, w * 0.82, h * 0.2, h * 0.075, '#fff3c9'); cloud(g, w * 0.12, h * 0.2, h * 0.045); cloud(g, w * 0.6, h * 0.13, h * 0.03);
      hills(g, w, h * 0.7, h * 0.09, '#8fb39a', 1, h); hills(g, w, h * 0.78, h * 0.1, '#5c8a5a', 2.6, h);
      const x = w * 0.3, y = h * 0.78, u = h * 0.01, st = '#c9b79a', dk = '#9d8a6d';
      const tower = (tx, tw, th, roof) => {
        rect(g, tx, y - th, tw, th, st); rect(g, tx + tw * 0.7, y - th, tw * 0.3, th, dk);
        poly(g, [[tx - u, y - th], [tx + tw / 2, y - th - roof], [tx + tw + u, y - th]], '#a33b2c');
        round(g, tx + tw * 0.32, y - th * 0.78, tw * 0.22, tw * 0.45, tw * 0.1, '#4b3f33');
      };
      rect(g, x, y - 26 * u, 62 * u, 26 * u, st);
      for (let i = 0; i < 8; i++) rect(g, x + i * 8 * u, y - 30 * u, 5 * u, 5 * u, st);
      tower(x - 6 * u, 13 * u, 40 * u, 16 * u); tower(x + 24 * u, 15 * u, 50 * u, 20 * u); tower(x + 55 * u, 13 * u, 38 * u, 16 * u);
      path(g, '#4b3f33', () => { g.moveTo(x + 12 * u, y); g.lineTo(x + 12 * u, y - 9 * u); g.arc(x + 16.5 * u, y - 9 * u, 4.5 * u, Math.PI, 0); g.lineTo(x + 21 * u, y); });
      hills(g, w, h * 0.9, h * 0.06, '#3f6d43', 4.2, h);
    },
    wybrzeze(g, w, h) {
      rect(g, 0, 0, w, h * 0.45, grad(g, 0, 0, 0, h * 0.45, ['#3d8fc6', '#c4e4ef']));
      circle(g, w * 0.2, h * 0.17, h * 0.07, '#fff0b8'); cloud(g, w * 0.62, h * 0.16, h * 0.04);
      rect(g, 0, h * 0.42, w, h * 0.3, grad(g, 0, h * 0.42, 0, h * 0.72, ['#14628c', '#39a7b8']));
      poly(g, [[w * 0.42, h * 0.45], [w * 0.52, h * 0.45], [w * 0.5, h * 0.48], [w * 0.44, h * 0.48]], '#7a3420');
      poly(g, [[w * 0.475, h * 0.3], [w * 0.475, h * 0.44], [w * 0.54, h * 0.44]], '#fff'); poly(g, [[w * 0.467, h * 0.33], [w * 0.467, h * 0.44], [w * 0.425, h * 0.44]], '#f1e3cf');
      path(g, '#fff', () => { g.moveTo(0, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.62, w * 0.55, h * 0.8, w, h * 0.66); g.lineTo(w, h); g.lineTo(0, h); });
      path(g, '#ecd3a0', () => { g.moveTo(0, h * 0.72); g.bezierCurveTo(w * 0.3, h * 0.64, w * 0.55, h * 0.82, w, h * 0.68); g.lineTo(w, h); g.lineTo(0, h); });
      g.strokeStyle = '#7b5a35'; g.lineWidth = h * 0.012; g.beginPath(); g.moveTo(w * 0.75, h * 0.56); g.lineTo(w * 0.77, h * 0.9); g.stroke();
      const ux = w * 0.747, uy = h * 0.58, r = h * 0.2;
      for (let i = 0; i < 6; i++) path(g, i % 2 ? '#fff' : '#d8432f', () => { g.moveTo(ux, uy); g.arc(ux, uy, r, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6); });
      ellipse(g, w * 0.6, h * 0.91, w * 0.09, h * 0.022, '#2f7f9a');
    },
    grzyb(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#2f4a33', '#6f8f4e']));
      const r = rng(7);
      for (let i = 0; i < 9; i++) rect(g, w * (i / 9 + r() * 0.05), 0, w * (0.02 + r() * 0.03), h * 0.8, i % 2 ? '#3a3023' : '#4a3c2b');
      rect(g, 0, h * 0.72, w, h * 0.28, '#4d5f2a');
      for (let i = 0; i < 170; i++) ellipse(g, r() * w, h * (0.73 + r() * 0.27), w * 0.014, h * 0.007, ['#8a6a2c', '#6b7f35', '#a8792f', '#58702e'][i % 4], r() * 3);
      path(g, '#efe0c2', () => { g.moveTo(w * 0.42, h * 0.45); g.bezierCurveTo(w * 0.42, h * 0.65, w * 0.36, h * 0.72, w * 0.38, h * 0.84); g.quadraticCurveTo(w * 0.5, h * 0.93, w * 0.62, h * 0.84); g.bezierCurveTo(w * 0.64, h * 0.72, w * 0.58, h * 0.65, w * 0.58, h * 0.45); });
      path(g, '#7b431f', () => { g.moveTo(w * 0.24, h * 0.5); g.bezierCurveTo(w * 0.26, h * 0.14, w * 0.74, h * 0.14, w * 0.76, h * 0.5); g.quadraticCurveTo(w * 0.5, h * 0.6, w * 0.24, h * 0.5); });
      path(g, '#a8693a', () => { g.moveTo(w * 0.31, h * 0.4); g.quadraticCurveTo(w * 0.37, h * 0.25, w * 0.5, h * 0.235); g.quadraticCurveTo(w * 0.4, h * 0.3, w * 0.31, h * 0.4); });
    },
    klawiatura(g, w, h) {
      rect(g, 0, 0, w, h, '#2b2f36');
      const cols = 13, rows = 6, p = w / cols, q = h / rows;
      const keys = ['Esc 1 2 3 4 5 6 7 8 9 0 - =', '~ Q W E R T Y U I O P [ ]', '< A S D F G H J K L ; # @', '^ Z X C V B N M , . / ? !', 'Tab a s d f g h j k l Alt Fn Del', 'Ctrl Alt { } ( ) $ % & * + = Ent'].map(s => s.split(' '));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const hot = (r === 2 && c >= 1 && c <= 4) || (r === 0 && c === 0) || (r === 5 && c === 12);
        round(g, c * p + p * 0.06, r * q + q * 0.05, p * 0.88, q * 0.88, p * 0.1, '#14161a');
        round(g, c * p + p * 0.1, r * q + q * 0.05, p * 0.8, q * 0.78, p * 0.09, hot ? '#d9572b' : '#4a515c');
        text(g, keys[r][c], c * p + p * 0.5, r * q + q * 0.44, q * (keys[r][c].length > 1 ? 0.24 : 0.34), '#f3f3f0', { align: 'center', base: 'middle', weight: 600 });
      }
    },
    kwiat(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#7fb8de', '#d9ecd0', '#7da552']));
      const r = rng(3);
      for (let i = 0; i < 60; i++) circle(g, r() * w, h * (0.72 + r() * 0.28), h * 0.02, i % 3 ? '#5f8a3b' : '#8fb557');
      g.strokeStyle = '#4c7a2c'; g.lineWidth = h * 0.035; g.beginPath(); g.moveTo(w / 2, h * 0.5); g.quadraticCurveTo(w * 0.52, h * 0.8, w * 0.5, h); g.stroke();
      ellipse(g, w * 0.5 + h * 0.13, h * 0.86, h * 0.14, h * 0.05, '#568a33', -0.4);
      g.save(); g.translate(w / 2, h * 0.44);
      for (let i = 0; i < 32; i++) { g.save(); g.rotate(i * TAU / 32); ellipse(g, 0, -h * 0.26, h * 0.045, h * 0.12, i % 2 ? '#f2b21b' : '#ffd047'); g.restore(); }
      circle(g, 0, 0, h * 0.17, '#5a3315'); 
      for (let i = 0; i < 130; i++) { const a = i * 2.39996, d = h * 0.0138 * Math.sqrt(i); circle(g, Math.cos(a) * d, Math.sin(a) * d, h * 0.006, i % 2 ? '#8a5423' : '#3b1f0c'); }
      g.restore();
    },
    las(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#a9c9d8', '#eef0dc']));
      hills(g, w, h * 0.55, h * 0.08, '#8aa99c', 0.5, h);
      const tree = (x, y, s, c) => { rect(g, x - s * 0.05, y - s * 0.15, s * 0.1, s * 0.2, '#57402b'); for (let i = 0; i < 3; i++) poly(g, [[x - s * (0.34 - i * 0.07), y - s * (0.12 + i * 0.24)], [x, y - s * (0.55 + i * 0.24)], [x + s * (0.34 - i * 0.07), y - s * (0.12 + i * 0.24)]], c); };
      const r = rng(11);
      for (let i = 0; i < 16; i++) tree(w * (i / 15.5), h * (0.7 + r() * 0.04), h * (0.3 + r() * 0.1), '#5d8468');
      hills(g, w, h * 0.78, h * 0.03, '#6f8f4b', 2, h);
      for (let i = 0; i < 7; i++) tree(w * (0.04 + i * 0.155), h * (0.93 + r() * 0.05), h * (0.5 + r() * 0.16), i % 2 ? '#2f5c40' : '#3c6e4a');
      path(g, '#d7c193', () => { g.moveTo(w * 0.44, h); g.quadraticCurveTo(w * 0.56, h * 0.88, w * 0.48, h * 0.78); g.lineTo(w * 0.5, h * 0.78); g.quadraticCurveTo(w * 0.6, h * 0.88, w * 0.56, h); });
    },
    'las-linie'(g, w, h) { SCENES.las(g, w, h); rect(g, 196, 0, 4, h, '#000'); rect(g, 600, 0, 4, h, '#000'); },
    butelki(g, w, h) {                 /* obwiednia: x 128–768, y 112–392 (640 × 280) */
      rect(g, 0, 0, w, h, '#fff');
      ['#c22b4c', '#e08a2c', '#2d8a78', '#4b4fae', '#8a3f99'].forEach((c, i) => {
        const x = 128 + i * 136;
        round(g, x + 26, 112, 44, 130, 8, '#26262b'); rect(g, x + 34, 118, 6, 112, '#55555e');
        round(g, x, 232, 96, 160, 18, c); round(g, x + 12, 250, 12, 118, 6, 'rgba(255,255,255,.4)');
      });
    },
    znak(g, w, h) {
      const s = w / 300; g.save(); g.scale(s, s);
      poly(g, [[150, 14], [288, 262], [12, 262]], '#c8202f'); poly(g, [[150, 66], [244, 236], [56, 236]], '#ffd23f');
      round(g, 139, 112, 22, 70, 9, '#1d1d1d'); circle(g, 150, 205, 13, '#1d1d1d');
      g.restore();
    },
    jablko(g, w, h, p) { if (p.bg) rect(g, 0, 0, w, h, p.bg); apple(g, w, h); },
    napis(g, w, h, p) {
      if (p.bg) rect(g, 0, 0, w, h, p.bg);
      if (p.two) {
        text(g, 'DOBRA', w / 2, h * 0.36, h * 0.27, '#b3261e', { align: 'center', base: 'middle', weight: 800 });
        text(g, 'KAWA', w / 2, h * 0.66, h * 0.31, '#1f5f8b', { align: 'center', base: 'middle', weight: 800 });
      } else text(g, 'OGRODY', w / 2, h * 0.53, h * 0.62, '#2f7a45', { align: 'center', base: 'middle', weight: 800 });
    },
    stempel(g, w, h, p) {
      if (p.bg) rect(g, 0, 0, w, h, p.bg);
      const s = Math.min(w, h) / 400;
      g.save(); g.translate(w / 2, h / 2); g.rotate(-0.18); g.scale(s, s);
      const ink = a => `rgba(26,58,150,${a})`;
      g.strokeStyle = ink(0.85); g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 165, 0, TAU); g.stroke();
      g.strokeStyle = ink(0.45); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 146, 0, TAU); g.stroke();
      circle(g, 0, 0, 136, ink(0.12));
      text(g, 'PRZYJĘTO', 0, 0, 52, ink(0.9), { align: 'center', base: 'middle', weight: 800 });
      text(g, 'sekretariat', 0, 48, 25, ink(0.6), { align: 'center', base: 'middle', weight: 600 });
      text(g, '★', 0, -62, 46, ink(0.6), { align: 'center', base: 'middle' });
      g.restore();
    },
    ksztalty(g, w, h, p) {
      if (p.bg) rect(g, 0, 0, w, h, p.bg);
      cup(g, 150, 110, 1);
      if (p.only) return;
      circle(g, 440, 110, 74, '#2f7f9a'); circle(g, 440, 110, 40, '#bfe0e6');
      poly(g, [[150, 230], [240, 374], [60, 374]], '#4f9a37');
      round(g, 360, 238, 170, 130, 22, '#e0a02c');
    },
    kubek(g, w, h) { cup(g, w * 0.46, h * 0.48, w / 230); },
    auto(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#a7cde2', '#f3eedd'])); hills(g, w, h * 0.66, h * 0.07, '#9cb58d', 2, h);
      rect(g, 0, h * 0.72, w, h * 0.28, '#5a5e63'); for (let i = 0; i < 6; i++) rect(g, w * (0.02 + i * 0.18), h * 0.9, w * 0.09, h * 0.015, '#f1efe6');
      const u = w / 600; g.save(); g.translate(w * 0.5, h * 0.78); g.scale(u, u);
      path(g, '#d13b2a', () => { g.moveTo(-190, -8); g.lineTo(-184, -62); g.quadraticCurveTo(-130, -72, -92, -78); g.lineTo(-48, -128); g.lineTo(76, -128); g.quadraticCurveTo(112, -92, 128, -74); g.lineTo(180, -70); g.lineTo(190, -8); g.closePath(); });
      poly(g, [[-72, -80], [-38, -116], [8, -116], [8, -80]], '#cfe6ee'); poly(g, [[20, -80], [20, -116], [70, -116], [102, -80]], '#cfe6ee');
      circle(g, -176, -44, 9, '#fff1b0'); rect(g, 178, -56, 10, 20, '#7c1509');
      [-112, 112].forEach(x => { circle(g, x, -4, 36, '#1f2023'); circle(g, x, -4, 17, '#c9ccd0'); });
      g.restore();
      text(g, '←', w * 0.12, h * 0.25, h * 0.18, '#2b3a46', { align: 'center', base: 'middle' });
    },
    latarnia(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#48799f', '#e9c9a2', '#f2dcb8'])); cloud(g, w * 0.12, h * 0.2, w * 0.045); cloud(g, w * 0.66, h * 0.34, w * 0.035);
      rect(g, 0, h * 0.74, w, h * 0.26, '#2a6580');
      path(g, '#5b4b3c', () => { g.moveTo(w * 0.12, h); g.quadraticCurveTo(w * 0.3, h * 0.72, w * 0.52, h * 0.74); g.quadraticCurveTo(w * 0.86, h * 0.76, w, h); });
      const t = (k) => { const y = h * (0.26 + k * 0.5), d = w * (0.075 + k * 0.045); return [y, d]; };
      for (let i = 0; i < 5; i++) { const [y0, a] = t(i / 5), [y1, b] = t((i + 1) / 5); poly(g, [[w / 2 - a, y0], [w / 2 + a, y0], [w / 2 + b, y1], [w / 2 - b, y1]], i % 2 ? '#fbf6ec' : '#c8342b'); }
      rect(g, w * 0.4, h * 0.245, w * 0.2, h * 0.018, '#33302d'); rect(g, w * 0.45, h * 0.17, w * 0.1, h * 0.076, '#ffe07a'); poly(g, [[w * 0.42, h * 0.172], [w * 0.5, h * 0.105], [w * 0.58, h * 0.172]], '#33302d');
      poly(g, [[w * 0.55, h * 0.19], [w, h * 0.09], [w, h * 0.3], [w * 0.55, h * 0.225]], 'rgba(255,240,170,.42)');
    },
    'latarnia-bok'(g, w, h) { g.save(); g.translate(0, h); g.rotate(-Math.PI / 2); SCENES.latarnia(g, h, w); g.restore(); },
    strzalka(g, w, h) {
      const s = w / 300; g.save(); g.scale(s, s);
      poly(g, [[150, 26], [226, 122], [180, 122], [180, 262], [120, 262], [120, 122], [74, 122]], '#1f7a8c');
      poly(g, [[150, 26], [226, 122], [180, 122], [180, 262], [150, 262]], '#155a68');
      g.restore();
    },
    gory(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#3f6d9c', '#e6b89a', '#f6dcbd'])); circle(g, w * 0.7, h * 0.42, h * 0.09, '#fff1cf');
      const peak = (x, y, a, c, s) => { poly(g, [[x - a, h], [x, y], [x + a, h]], c); poly(g, [[x, y], [x - a * 0.2, y + (h - y) * 0.2], [x - a * 0.06, y + (h - y) * 0.16], [x + a * 0.05, y + (h - y) * 0.23], [x + a * 0.2, y + (h - y) * 0.2]], s); };
      peak(w * 0.86, h * 0.36, w * 0.34, '#7d8fae', '#e9edf3'); peak(w * 0.18, h * 0.3, w * 0.36, '#6d80a3', '#eef1f6'); peak(w * 0.5, h * 0.23, w * 0.36, '#4d6086', '#fff');
      hills(g, w, h * 0.88, h * 0.05, '#33513f', 1.4, h);
    },
    miasto(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#e98a5b', '#f7cf8d', '#fae9c4'])); circle(g, w * 0.3, h * 0.36, h * 0.1, '#fff4d2');
      const r = rng(21), c = ['#36506b', '#4d6a80', '#8a4b47', '#2c4358', '#6d5f7d'];
      for (let i = 0; i < 12; i++) rect(g, w * i / 12, h * (0.42 + r() * 0.2), w / 11, h, '#c9977a');
      for (let i = 0; i < 9; i++) {
        const bw = w / 9 * 0.94, x = w * i / 9 + 2, y = h * (0.38 + r() * 0.32);
        rect(g, x, y, bw, h, c[i % 5]);
        for (let yy = y + h * 0.04; yy < h * 0.9; yy += h * 0.065) for (let k = 0; k < 3; k++) rect(g, x + bw * (0.16 + k * 0.27), yy, bw * 0.15, h * 0.034, r() > 0.45 ? '#ffe08a' : 'rgba(0,0,0,.25)');
      }
      rect(g, 0, h * 0.93, w, h * 0.07, '#26323d');
    },
    grecja(g, w, h) {
      rect(g, 0, 0, w, h * 0.55, grad(g, 0, 0, 0, h * 0.55, ['#8fd0f0', '#eefaff'])); rect(g, 0, h * 0.42, w, h * 0.3, '#4db3d6'); hills(g, w, h * 0.42, h * 0.03, '#b9cfd6', 1, h * 0.43);
      const house = (x, y, a, b, dome) => { rect(g, x, y, a, b, '#fffdf8'); rect(g, x + a * 0.8, y, a * 0.2, b, '#dfe8ee'); if (dome) path(g, '#3f86c8', () => g.arc(x + a / 2, y, a * 0.34, Math.PI, 0)); round(g, x + a * 0.36, y + b * 0.36, a * 0.2, b * 0.4, a * 0.09, '#4a90c9'); };
      house(w * 0.02, h * 0.52, w * 0.24, h * 0.5, true); house(w * 0.62, h * 0.48, w * 0.24, h * 0.6, true); house(w * 0.26, h * 0.68, w * 0.2, h * 0.4); house(w * 0.82, h * 0.7, w * 0.2, h * 0.4); house(w * 0.45, h * 0.6, w * 0.18, h * 0.5);
      for (let i = 0; i < 26; i++) circle(g, w * (0.27 + (i % 7) * 0.012), h * (0.62 + (i % 5) * 0.022), h * 0.012, i % 2 ? '#e0559a' : '#f08bbb');
    },
    kot(g, w, h) {
      rect(g, 0, 0, w, h, '#e9c46a'); const s = w / 600; g.save(); g.scale(s, s); circle(g, 300, 650, 230, '#5b6b7a');
      poly(g, [[140, 260], [150, 80], [280, 180]], '#6d7d8c'); poly(g, [[460, 260], [450, 80], [320, 180]], '#6d7d8c'); poly(g, [[166, 220], [170, 120], [245, 180]], '#e8a5a0'); poly(g, [[434, 220], [430, 120], [355, 180]], '#e8a5a0');
      ellipse(g, 300, 320, 185, 165, '#6d7d8c'); ellipse(g, 300, 390, 90, 68, '#f1ede4');
      [225, 375].forEach(x => { ellipse(g, x, 290, 36, 40, '#f4f1c5'); ellipse(g, x, 292, 13, 32, '#1c1c1c'); });
      poly(g, [[280, 352], [320, 352], [300, 376]], '#d9707a'); g.strokeStyle = '#333'; g.lineWidth = 6; g.beginPath(); g.arc(280, 380, 20, 0, Math.PI); g.moveTo(340, 380); g.arc(320, 380, 20, 0, Math.PI); g.stroke();
      g.lineWidth = 4; g.beginPath(); [-1, 1].forEach(k => [0, 1, 2].forEach(i => { g.moveTo(300 + k * 90, 372 + i * 16); g.lineTo(300 + k * 205, 352 + i * 30); })); g.stroke(); g.restore();
    },
    balony(g, w, h, p) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#dfe9ee', '#f7f4ea'])); hills(g, w, h * 0.9, h * 0.04, '#a9b89a', 1, h);
      const one = (x, y, r, c, l) => { g.strokeStyle = '#777'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + r * 1.2); g.quadraticCurveTo(x + 14, y + r * 1.8, w / 2, h * 0.93); g.stroke(); ellipse(g, x, y, r, r * 1.18, c); poly(g, [[x, y + r * 1.13], [x - 9, y + r * 1.3], [x + 9, y + r * 1.3]], c); ellipse(g, x - r * 0.36, y - r * 0.42, r * 0.15, r * 0.3, l, 0.4); };
      one(w * 0.24, h * 0.42, h * 0.17, '#e8b325', '#f7dc8f'); one(w * 0.76, h * 0.4, h * 0.17, '#3b9a55', '#9dd3ab');
      one(w * 0.5, h * 0.33, h * 0.2, p.c || '#d3222b', p.l || '#ee9a9e');
    },
    krajobraz(g, w, h) {
      rect(g, 0, 0, w, h, grad(g, 0, 0, 0, h, ['#4f9ccd', '#d8edf0'])); cloud(g, w * 0.1, h * 0.2, h * 0.05); cloud(g, w * 0.4, h * 0.12, h * 0.035);
      hills(g, w, h * 0.66, h * 0.09, '#93b7a0', 0.4, h); hills(g, w, h * 0.78, h * 0.08, '#c8b04c', 2.2, h); hills(g, w, h * 0.9, h * 0.06, '#5f8f43', 3.7, h);
      rect(g, w * 0.2, h * 0.66, w * 0.08, h * 0.1, '#f3ead7'); poly(g, [[w * 0.185, h * 0.665], [w * 0.24, h * 0.58], [w * 0.295, h * 0.665]], '#a8432f');
    },
    balon(g, w, h) { balloon(g, w / 2, h * 0.36, h * 0.33, ['#d8432f', '#f2b21b', '#fbf3df']); },
    logo(g, w, h) { emblem(g, w, h); },
    'wybrzeze-data'(g, w, h) { SCENES.piasek(g, w, h); text(g, '12.07.2026', w * 0.05, h * 0.93, h * 0.06, '#f26a1b', { family: '"Courier New", monospace' }); },
    klub(g, w, h) {                    /* okrągłe godło na jasnym tle; napis dochodzi po łuku o promieniu 175 */
      const s = w / 500; rect(g, 0, 0, w, h, '#f7f2e6'); g.save(); g.scale(s, s);
      circle(g, 250, 270, 150, '#2f5c40'); g.save(); path(g, null, () => g.arc(250, 270, 138, 0, TAU)); g.clip();
      rect(g, 100, 120, 300, 300, '#cfe6ee'); circle(g, 320, 200, 24, '#f2b21b');
      poly(g, [[90, 400], [215, 180], [340, 400]], '#4d6086'); poly(g, [[215, 180], [184, 235], [206, 226], [222, 240], [246, 235]], '#fff');
      poly(g, [[210, 400], [315, 235], [420, 400]], '#6d80a3');
      rect(g, 100, 340, 300, 90, '#5c8a5a'); poly(g, [[195, 385], [250, 292], [305, 385]], '#d9572b'); poly(g, [[250, 315], [270, 385], [230, 385]], '#7c2a12');
      g.restore(); g.restore();
    },
    baltyk(g, w, h) { text(g, 'BAŁTYK', w / 2, h / 2, h * 0.5, '#17506b', { align: 'center', base: 'middle', weight: 800 }); },
    zaglowka(g, w, h) {
      const s = w / 120; g.save(); g.scale(s, s);
      poly(g, [[62, 8], [62, 82], [108, 82]], '#fff'); poly(g, [[55, 20], [55, 82], [16, 82]], '#f7cf8d');
      rect(g, 57, 6, 4, 84, '#5b3a1d'); poly(g, [[8, 88], [112, 88], [94, 110], [26, 110]], '#c8342b'); g.restore();
    },
    korona(g, w, h) {
      const s = w / 400; g.save(); g.translate(0, 6); g.scale(s, s);
      poly(g, [[80, 270], [60, 120], [140, 195], [200, 85], [260, 195], [340, 120], [320, 270]], '#f2b21b');
      [[60, 112], [200, 77], [340, 112]].forEach(([x, y]) => circle(g, x, y, 17, '#c8202f'));
      round(g, 78, 262, 244, 44, 10, '#d9952a'); [120, 200, 280].forEach((x, i) => circle(g, x, 284, 11, i % 2 ? '#1f7a8c' : '#c8202f')); g.restore();
    },
    klatka(g, w, h, p) {               /* klatki animowanego banera */
      const bg = ['#17506b', '#c8342b', '#f2b21b'][p.n - 1], ink = p.n === 3 ? '#22201d' : '#fff';
      rect(g, 0, 0, w, h, bg); const o = { align: 'center', base: 'middle', weight: 800 };
      text(g, ['Wyprzedaż', '−50%', 'Tylko dziś'][p.n - 1], w / 2, h * 0.5, h * (p.n === 2 ? 0.62 : 0.42), ink, o);
    },
    lisc(g, w, h) {
      const s = w / 512; g.save(); g.scale(s, s); round(g, 16, 16, 480, 480, 110, '#1f6f54');
      path(g, '#f2f7e9', () => { g.moveTo(126, 392); g.bezierCurveTo(80, 190, 230, 90, 410, 104); g.bezierCurveTo(420, 290, 320, 420, 126, 392); });
      g.strokeStyle = '#1f6f54'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(110, 420); g.quadraticCurveTo(200, 270, 330, 190); g.stroke(); g.restore();
    },
    dom(g, w, h) {
      const s = w / 256; g.save(); g.scale(s, s); poly(g, [[128, 26], [242, 130], [222, 152], [128, 66], [34, 152], [14, 130]], '#111');
      path(g, '#111', () => { g.moveTo(128, 88); g.lineTo(204, 156); g.lineTo(204, 230); g.lineTo(150, 230); g.lineTo(150, 168); g.lineTo(106, 168); g.lineTo(106, 230); g.lineTo(52, 230); g.lineTo(52, 156); g.closePath(); }); g.restore();
    },
  };

  /* ------------------------------------------------------------ operacje na pikselach */
  function pixels(c, fn) {
    const g = ctx2d(c), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) fn(d, i);
    g.putImageData(im, 0, 0); return c;
  }
  const luma = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  /** skalowanie w dół co najwyżej o połowę na raz – bez „ząbków” */
  function scale(c, w, h) {
    let s = c;
    while (s.width / 2 > w && s.height / 2 > h) { const t = make(s.width / 2, s.height / 2), k = ctx2d(t); k.imageSmoothingQuality = 'high'; k.drawImage(s, 0, 0, t.width, t.height); s = t; }
    const o = make(w, h), g = ctx2d(o); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, o.width, o.height); return o;
  }
  /** rozmycie Gaussa przybliżone trzema przebiegami średniej ruchomej */
  function blur(c, r) {
    const w = c.width, h = c.height, g = ctx2d(c), im = g.getImageData(0, 0, w, h);
    let a = im.data, b = new Uint8ClampedArray(a.length); const n = 2 * r + 1;
    const pass = (src, dst, len, lines, step, jump) => {
      for (let l = 0; l < lines; l++) for (let ch = 0; ch < 4; ch++) {
        const o = l * jump + ch, at = i => src[o + Math.min(len - 1, Math.max(0, i)) * step];
        let sum = 0; for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < len; i++) { dst[o + i * step] = sum / n; sum += at(i + r + 1) - at(i - r); }
      }
    };
    for (let k = 0; k < 3; k++) { pass(a, b, w, h, 4, w * 4); pass(b, a, h, w, w * 4, 4); }
    g.putImageData(im, 0, 0); return c;
  }
  function trim(c) {
    const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0, i = 3; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) if (d[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return OPS.crop(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  }
  const onto = (w, h, fn) => { const o = make(w, h); fn(ctx2d(o)); return o; };

  const OPS = {
    scale,
    crop: (c, x, y, w, h) => onto(w, h, g => g.drawImage(c, -x, -y)),
    canvas: (c, w, h, x, y, bg) => onto(w, h, g => { if (bg) rect(g, 0, 0, w, h, bg); g.drawImage(c, x, y); }),
    fill: (c, bg) => OPS.canvas(c, c.width, c.height, 0, 0, bg),
    flipH: c => onto(c.width, c.height, g => { g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0); }),
    rot90: c => onto(c.height, c.width, g => { g.translate(c.height, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0); }),
    rotate: (c, deg) => onto(c.width, c.height, g => { g.translate(c.width / 2, c.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(c, -c.width / 2, -c.height / 2); }),
    reflect: (c, alpha, bg) => onto(c.width, c.height * 2, g => { rect(g, 0, 0, c.width, c.height * 2, bg); g.drawImage(c, 0, 0); g.globalAlpha = alpha; g.translate(0, c.height * 2); g.scale(1, -1); g.drawImage(c, 0, 0); }),
    gray: c => pixels(c, (d, i) => { d[i] = d[i + 1] = d[i + 2] = luma(d, i); }),
    sepia: c => pixels(c, (d, i) => { const r = d[i], g = d[i + 1], b = d[i + 2]; d[i] = 0.393 * r + 0.769 * g + 0.189 * b; d[i + 1] = 0.349 * r + 0.686 * g + 0.168 * b; d[i + 2] = 0.272 * r + 0.534 * g + 0.131 * b; }),
    invert: c => pixels(c, (d, i) => { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }),
    /* jak suwaki GIMP-a: jasność i kontrast w zakresie -127…127 */
    bc(c, b, k) { const br = b / 254, s = Math.tan((k / 127 + 1) * Math.PI / 4); return pixels(c, (d, i) => { for (let j = i; j < i + 3; j++) { let v = d[j] / 255; v = br < 0 ? v * (1 + br) : v + (1 - v) * br; d[j] = ((v - 0.5) * s + 0.5) * 255; } }); },
    pixelize(c, n) { const s = scale(c, c.width / n, c.height / n); return onto(c.width, c.height, g => { g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, c.width, c.height); }); },
    /* przezroczystość 1-bitowa jak w GIF */
    hardAlpha: c => pixels(c, (d, i) => { d[i + 3] = d[i + 3] > 127 ? 255 : 0; }),
    /* powiększenie bez wygładzania – pokazuje pojedyncze piksele */
    nearest: (c, n) => onto(c.width * n, c.height * n, g => { g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, c.width * n, c.height * n); }),
    /* Różdżka w lewym górnym rogu + Delete: znikają tylko stykające się piksele */
    flood(c, tol) {
      const w = c.width, h = c.height, g = ctx2d(c), im = g.getImageData(0, 0, w, h), d = im.data;
      const ref = [d[0], d[1], d[2]], seen = new Uint8Array(w * h), todo = [0];
      while (todo.length) {
        const i = todo.pop(); if (seen[i]) continue; seen[i] = 1;
        if (ref.some((v, k) => Math.abs(d[i * 4 + k] - v) > tol)) continue;
        d[i * 4 + 3] = 0;
        const x = i % w; if (x) todo.push(i - 1); if (x < w - 1) todo.push(i + 1); if (i >= w) todo.push(i - w); if (i < w * (h - 1)) todo.push(i + w);
      }
      g.putImageData(im, 0, 0); return c;
    },
    grayPart: (c, x, y, w, h) => { const p = OPS.gray(OPS.crop(c, x, y, w, h)); ctx2d(c).drawImage(p, x, y); return c; },
    blur, trim,
    text: (c, s, x, y, size, color, align) => { text(ctx2d(c), s, x, y, size, color, { align: align || 'left', base: 'middle' }); return c; },
    /** napis po łuku: środek (cx, cy), promień linii pisma r, środek napisu na godzinie 12 */
    arcText(c, s, cx, cy, r, size, color) {
      const g = ctx2d(c); g.font = `800 ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const gap = size * 0.08, wd = [...s].map(ch => g.measureText(ch).width + gap); let a = -wd.reduce((x, y) => x + y, 0) / 2 / r;
      [...s].forEach((ch, i) => { a += wd[i] / 2 / r; g.save(); g.translate(cx, cy); g.rotate(a); g.fillText(ch, 0, -r); g.restore(); a += wd[i] / 2 / r; });
      return c;
    },
    /** Falowanie (kąt 0): kolumny przesunięte w pionie według sinusa */
    ripple: (c, amp, period) => onto(c.width, c.height, g => { for (let x = 0; x < c.width; x++) g.drawImage(c, x, 0, 1, c.height, x, -amp * Math.sin(TAU * x / period), 1, c.height); }),
    gradient(c, from, to) { rect(ctx2d(c), 0, 0, c.width, c.height, grad(ctx2d(c), 0, 0, c.width, 0, [from, to])); return c; },
    tint: (c, color) => onto(c.width, c.height, g => { g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; rect(g, 0, 0, c.width, c.height, color); }),
    /** obrys o grubości n wokół kształtu */
    outline(c, n, color) { const t = OPS.tint(c, color); return onto(c.width, c.height, g => { for (let i = 0; i < 48; i++) g.drawImage(t, Math.cos(i * TAU / 48) * n, Math.sin(i * TAU / 48) * n); g.drawImage(c, 0, 0); }); },
    shadow(c, dx, dy, r, alpha) { const t = pixels(blur(OPS.tint(c, '#000'), r), (d, i) => { d[i] = d[i + 1] = d[i + 2] = 0; }); return onto(c.width, c.height, g => { g.globalAlpha = alpha; g.drawImage(t, dx, dy); g.globalAlpha = 1; g.drawImage(c, 0, 0); }); },
    /** plik idx jako górna warstwa z maską: biała do x0, czarna od x1 */
    maskBlend(c, idx, x0, x1, files) {
      const l = build(files[idx], files), g = ctx2d(l); g.globalCompositeOperation = 'destination-in';
      const k = g.createLinearGradient(x0, 0, x1, 0); k.addColorStop(0, '#000'); k.addColorStop(1, 'transparent'); rect(g, 0, 0, l.width, l.height, k);
      ctx2d(c).drawImage(l, 0, 0); return c;
    },
    frame: (c, n, color) => OPS.canvas(c, c.width + 2 * n, c.height + 2 * n, n, n, color),
    /** warstwa: plik startowy o numerze idx, położenie, wymiary, krycie 0–1 */
    layer(c, idx, x, y, w, h, alpha, files) { const l = scale(build(files[idx], files), w, h), g = ctx2d(c); g.save(); g.globalAlpha = alpha; g.drawImage(l, x, y); g.restore(); return c; },
  };

  /** przepis -> canvas; from = numer pliku startowego, scene = rysunek od zera */
  function build(spec, files = []) {
    let c;
    if (spec.from != null) c = build(files[spec.from], files);
    else { c = make(spec.w, spec.h); const g = ctx2d(c); if (spec.scene) SCENES[spec.scene](g, spec.w, spec.h, spec.p || {}); }
    (spec.ops || []).forEach(([op, ...args]) => { c = op === 'layer' || op === 'maskBlend' ? OPS[op](c, ...args, files) : OPS[op](c, ...args); });
    return c;
  }

  const MIME = { jpg: 'image/jpeg', png: 'image/png' };
  const ext = name => name.split('.').pop().toLowerCase();
  function blob(file) { return new Promise((ok, no) => build(file).toBlob(b => (b ? ok(b) : no(new Error('toBlob'))), MIME[ext(file.name)], 0.95)); }

  return { build, blob, ext, SCENES, OPS };
})();
