import { FACTIONS } from '../data/heroes.js';

const portraitCache = new Map();

/**
 * 繪製原創角色立繪：若 assets/portraits/{hero.id}.png 存在，優先以高解析原創 3D 繪製立繪覆蓋渲染，
 * 同時立即提供程式立繪作為即時回退，確保無白畫面延遲。
 */
export function drawHeroPortrait(ctx, hero, w, h) {
  drawProceduralPortrait(ctx, hero, w, h);

  const url = `assets/portraits/${hero.id}.png`;
  let entry = portraitCache.get(hero.id);
  if (!entry) {
    const img = new Image();
    entry = { img, state: 'loading', callbacks: [] };
    portraitCache.set(hero.id, entry);
    img.onload = () => {
      entry.state = 'ok';
      entry.callbacks.forEach((cb) => cb());
      entry.callbacks = [];
    };
    img.onerror = () => {
      entry.state = 'err';
      entry.callbacks = [];
    };
    img.src = url;
  }

  const drawImg = () => {
    const fac = FACTIONS[hero.faction];
    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(entry.img, 0, 0, w, h);
    ctx.strokeStyle = '#c9aa72';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(1.25, 1.25, w - 2.5, h - 2.5);
    ctx.fillStyle = fac.color;
    ctx.fillRect(0, h - 3, w, 3);
    ctx.restore();
  };

  if (entry.state === 'ok') {
    drawImg();
  } else if (entry.state === 'loading') {
    entry.callbacks.push(drawImg);
  }
}

function drawProceduralPortrait(ctx, hero, w, h) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  const fac = FACTIONS[hero.faction];

  // 背景星光漸層
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 8, w * 0.5, h * 0.5, w * 0.85);
  bg.addColorStop(0, hero.color);
  bg.addColorStop(0.55, '#131c31');
  bg.addColorStop(1, '#060a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 陣營背景光環 / 紋飾
  ctx.save();
  ctx.translate(w * 0.5, h * 0.44);
  ctx.strokeStyle = hero.accent;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.38, 0, Math.PI * 2);
  ctx.stroke();

  if (hero.faction === 'xianxia') {
    // 仙氣八卦/雲紋圓環
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.44, 0, Math.PI * 2);
    ctx.stroke();
  } else if (hero.faction === 'cyberpunk') {
    // 霓虹掃描網格
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.45, i * 12);
      ctx.lineTo(w * 0.45, i * 12);
      ctx.stroke();
    }
  } else if (hero.faction === 'fantasy') {
    // 奧術六芒星
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + (k * Math.PI) / 3 - Math.PI / 2;
        const px = Math.cos(a) * w * 0.42;
        const py = Math.sin(a) * w * 0.42;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    // 機甲六角裝甲框
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * w * 0.43;
      const py = Math.sin(a) * w * 0.43;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // 肩甲 / 披風 / 軀幹剪影
  ctx.save();
  ctx.translate(w * 0.5, h * 0.56);

  // 披風或推進翼
  ctx.fillStyle = hero.color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, h * 0.45);
  ctx.quadraticCurveTo(-w * 0.38, 0, -w * 0.18, -h * 0.08);
  ctx.lineTo(w * 0.18, -h * 0.08);
  ctx.quadraticCurveTo(w * 0.38, 0, w * 0.34, h * 0.45);
  ctx.closePath();
  ctx.fill();

  // 胸甲高光
  const armorGrad = ctx.createLinearGradient(0, -h * 0.1, 0, h * 0.42);
  armorGrad.addColorStop(0, hero.accent);
  armorGrad.addColorStop(0.5, '#1e293b');
  armorGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = armorGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.24, h * 0.45);
  ctx.lineTo(-w * 0.2, h * 0.04);
  ctx.lineTo(0, -h * 0.04);
  ctx.lineTo(w * 0.2, h * 0.04);
  ctx.lineTo(w * 0.24, h * 0.45);
  ctx.closePath();
  ctx.fill();

  // 胸口核心寶石 / 反應爐
  ctx.fillStyle = hero.accent;
  ctx.shadowColor = hero.accent;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, h * 0.14, w * 0.065, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 頭部與陣營專屬頭飾
  const headY = -h * 0.14;
  const headR = w * 0.175;

  if (hero.faction === 'mecha') {
    // 機甲稜角頭盔
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(0, headY - headR * 1.15);
    ctx.lineTo(headR, headY - headR * 0.3);
    ctx.lineTo(headR * 0.85, headY + headR * 0.85);
    ctx.lineTo(0, headY + headR * 1.1);
    ctx.lineTo(-headR * 0.85, headY + headR * 0.85);
    ctx.lineTo(-headR, headY - headR * 0.3);
    ctx.closePath();
    ctx.fill();
    // V 型天線
    ctx.strokeStyle = '#f5c451';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-headR * 1.1, headY - headR * 1.25);
    ctx.lineTo(0, headY - headR * 0.55);
    ctx.lineTo(headR * 1.1, headY - headR * 1.25);
    ctx.stroke();
    // 發光護目鏡
    ctx.fillStyle = hero.color;
    ctx.fillRect(-headR * 0.65, headY - 3, headR * 1.3, 8);
  } else {
    // 髮型 / 頭罩
    ctx.fillStyle = hero.faction === 'xianxia' ? '#0f172a' : hero.color;
    ctx.beginPath();
    ctx.arc(0, headY - 2, headR * 1.16, 0, Math.PI * 2);
    ctx.fill();

    // 臉龐
    ctx.fillStyle = '#fde2cc';
    ctx.beginPath();
    ctx.arc(0, headY + 2, headR * 0.86, 0, Math.PI * 2);
    ctx.fill();

    // 瀏海
    ctx.fillStyle = hero.faction === 'xianxia' ? '#1e293b' : hero.color;
    ctx.beginPath();
    ctx.arc(0, headY - 4, headR * 0.92, Math.PI, Math.PI * 2);
    ctx.fill();

    if (hero.faction === 'cyberpunk') {
      // 賽博霓虹護目鏡
      ctx.fillStyle = hero.accent;
      ctx.shadowColor = hero.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(-headR * 0.72, headY - 2, headR * 1.44, 7);
      ctx.shadowBlur = 0;
    } else {
      // 雙眼高光
      ctx.fillStyle = hero.color;
      ctx.beginPath();
      ctx.arc(-headR * 0.32, headY + 2, 3.2, 0, Math.PI * 2);
      ctx.arc(headR * 0.32, headY + 2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hero.faction === 'fantasy') {
      // 奧術皇冠/法帽尖角
      ctx.fillStyle = '#f5c451';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.6, headY - headR * 0.85);
      ctx.lineTo(0, headY - headR * 1.55);
      ctx.lineTo(headR * 0.6, headY - headR * 0.85);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // 底部陣營光邊
  ctx.strokeStyle = fac.color;
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
  ctx.restore();
}
