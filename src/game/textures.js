import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * V2 寫實雨後雕刻石板大道 PBR 紋理（基色 + 濕潤粗糙度 + 深浮雕凹凸）
 * 對齊 BATTLEFIELD_REALISTIC_V2：深青灰石磚、積水鏡面反光、石縫青苔與路緣收邊
 */
export function createFlagstoneTextures() {
  const size = 512;
  const albedoCvs = makeCanvas(size, size);
  const actx = albedoCvs.getContext('2d');

  const roughCvs = makeCanvas(size, size);
  const rctx = roughCvs.getContext('2d');

  const bumpCvs = makeCanvas(size, size);
  const bctx = bumpCvs.getContext('2d');

  // 深色潮濕石縫底色
  actx.fillStyle = '#1e262e';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e5e5e5';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#141414';
  bctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);

    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const w = colW - 5;
      const h = rowH - 5;

      const hash = (r * 37 + (c + 3) * 71) & 31;
      const base = 86 + (hash % 22) - 11;
      const isWet = hash % 3 === 0;
      const isBorder = r === 0 || r === rows - 1;

      // 風化青灰石板（暖冷微變 + 濕石反光暗調）
      const grad = actx.createLinearGradient(x, y, x + w, y + h);
      if (isWet) {
        grad.addColorStop(0, `rgb(${base - 14}, ${base - 4}, ${base + 8})`);
        grad.addColorStop(1, `rgb(${base - 24}, ${base - 12}, ${base + 2})`);
      } else {
        grad.addColorStop(0, `rgb(${base + 12}, ${base + 13}, ${base + 11})`);
        grad.addColorStop(1, `rgb(${base - 6}, ${base - 4}, ${base - 3})`);
      }
      actx.fillStyle = grad;
      actx.fillRect(x + 2.5, y + 2.5, w, h);

      // 細微石材風化斑紋
      actx.fillStyle = hash % 2 === 0 ? 'rgba(255,248,232,0.06)' : 'rgba(10,16,22,0.12)';
      actx.fillRect(x + 6, y + 6 + (hash % 18), w * 0.45, 8);

      // 雕刻石磚倒角亮邊
      actx.strokeStyle = isWet ? 'rgba(180, 215, 232, 0.28)' : 'rgba(215, 222, 228, 0.22)';
      actx.lineWidth = 1.5;
      actx.strokeRect(x + 4, y + 4, w - 3, h - 3);

      // 路緣與石縫青苔、偶有落葉點綴
      if (isBorder || hash % 5 === 0) {
        actx.fillStyle = isBorder ? 'rgba(42, 74, 44, 0.62)' : 'rgba(46, 78, 48, 0.36)';
        actx.fillRect(x + 2.5, y + h - 8, w * (isBorder ? 0.92 : 0.48), 8);
      }

      // 濕石水窪低粗糙度（呈現自然日光倒影），乾石偏粗糙
      rctx.fillStyle = isWet ? '#262626' : '#b8b8b8';
      rctx.fillRect(x + 3, y + 3, w - 1, h - 1);

      // 高低凹凸浮雕
      bctx.fillStyle = isWet ? '#b8b8b8' : '#e4e4e4';
      bctx.fillRect(x + 3.5, y + 3.5, w - 2, h - 2);
      bctx.strokeStyle = '#757575';
      bctx.lineWidth = 2;
      bctx.strokeRect(x + 3.5, y + 3.5, w - 2, h - 2);
    }
  }

  const map = new THREE.CanvasTexture(albedoCvs);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCvs);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCvs);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap, bumpMap };
}

/**
 * V2 寫實幽深林地青苔草地紋理（含深淺林蔭、泥土苔蘚、石礫與細緻草葉）
 */
export function createGrassTexture() {
  const size = 512;
  const cvs = makeCanvas(size, size);
  const ctx = cvs.getContext('2d');

  // 沉穩森林青苔底色（讓亮色英雄、招式特效與石板大道跳脫出來）
  ctx.fillStyle = '#263a2c';
  ctx.fillRect(0, 0, size, size);

  // 多層林地苔蘚、腐葉泥土與暖陽斑駁層次
  for (let i = 0; i < 190; i++) {
    const x = (i * 89 + 17) % size;
    const y = (i * 151 + 31) % size;
    const rad = 22 + (i % 46);
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    if (i % 4 === 0) {
      g.addColorStop(0, 'rgba(66, 98, 56, 0.34)'); // 陽光嫩苔
    } else if (i % 4 === 1) {
      g.addColorStop(0, 'rgba(20, 36, 28, 0.42)'); // 林蔭深處
    } else if (i % 4 === 2) {
      g.addColorStop(0, 'rgba(72, 64, 46, 0.24)'); // 林地泥土
    } else {
      g.addColorStop(0, 'rgba(48, 76, 54, 0.30)');
    }
    g.addColorStop(1, 'rgba(38, 58, 44, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 細微草葉與小石礫筆觸
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 420; i++) {
    const x = (i * 47 + 13) % size;
    const y = (i * 97 + 29) % size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(110, 144, 82, 0.22)' : 'rgba(22, 34, 24, 0.26)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 5) - 2), y - 6 - (i % 5));
    ctx.stroke();
  }

  // 零星林間枯紅落葉點綴（呼應 V2 概念圖細節）
  for (let i = 0; i < 28; i++) {
    const x = (i * 137 + 41) % size;
    const y = (i * 211 + 19) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(138, 66, 48, 0.38)' : 'rgba(154, 118, 62, 0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, 3.2, 1.6, i, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = 8;
  return tex;
}

/**
 * 古城石牆 / 拱橋雕刻石磚 PBR 紋理
 */
export function createMasonryTexture() {
  const size = 256;
  const cvs = makeCanvas(size, size);
  const ctx = cvs.getContext('2d');
  const bump = makeCanvas(size, size);
  const bctx = bump.getContext('2d');

  ctx.fillStyle = '#2b333c';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);

  const rows = 6;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const x = c * 64 + off;
      const y = r * rh;
      const v = 86 + ((r * 19 + c * 29) & 19) - 9;
      ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 7})`;
      ctx.fillRect(x + 2, y + 2, 60, rh - 4);
      if ((r + c) % 3 === 0) {
        ctx.fillStyle = 'rgba(42, 68, 46, 0.32)';
        ctx.fillRect(x + 2, y + rh - 8, 42, 6);
      }
      bctx.fillStyle = '#dcdcdc';
      bctx.fillRect(x + 2, y + 2, 60, rh - 4);
    }
  }

  const map = new THREE.CanvasTexture(cvs);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * V2 寫實幽翠山溪河水紋理（深青藍底 + 自然流水泡沫與焦散波紋）
 */
export function createWaterTexture() {
  const size = 512;
  const cvs = makeCanvas(size, size);
  const ctx = cvs.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#0f2d38');
  grad.addColorStop(0.25, '#194957');
  grad.addColorStop(0.5, '#22616f');
  grad.addColorStop(0.75, '#194957');
  grad.addColorStop(1, '#0f2d38');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 水底礫石暗影層
  for (let i = 0; i < 65; i++) {
    const x = (i * 83) % size;
    const y = (i * 149) % size;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 26 + (i % 24));
    g.addColorStop(0, i % 2 === 0 ? 'rgba(9, 25, 32, 0.38)' : 'rgba(62, 138, 146, 0.22)');
    g.addColorStop(1, 'rgba(15, 45, 56, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  // 自然細緻流水波光與岸邊水沫
  for (let i = 0; i < 36; i++) {
    const y = (i / 36) * size;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(182, 232, 238, 0.30)' : 'rgba(128, 198, 208, 0.18)';
    ctx.lineWidth = i % 4 === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.28, y + 14, size * 0.68, y - 14, size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 14);
  tex.anisotropy = 8;
  return tex;
}

/**
 * 防禦塔／主堡地面雕刻石雕金環陣紋理
 */
export function createTowerPlazaTexture(team) {
  const size = 512;
  const cvs = makeCanvas(size, size);
  const ctx = cvs.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const bg = ctx.createRadialGradient(cx, cy, 36, cx, cy, 242);
  bg.addColorStop(0, 'rgba(28, 36, 46, 0.96)');
  bg.addColorStop(0.75, 'rgba(46, 54, 64, 0.84)');
  bg.addColorStop(1, 'rgba(46, 54, 64, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 244, 0, Math.PI * 2);
  ctx.fill();

  const accent = team === 'blue' ? '#5fc5ff' : '#e9625b';
  [105, 165, 218].forEach((r, idx) => {
    ctx.strokeStyle = idx === 1 ? accent : '#c9aa72';
    ctx.lineWidth = idx === 1 ? 4 : 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(201, 170, 114, 0.68)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 105, cy + Math.sin(a) * 105);
    ctx.lineTo(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 柔和徑向光暈貼圖（用於選擇性發光：晶石、燈籠、瀑布水霧、技能閃光）
 */
export function createSoftGlowTexture() {
  const size = 128;
  const cvs = makeCanvas(size, size);
  const ctx = cvs.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.48)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
