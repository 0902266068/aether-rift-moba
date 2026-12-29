export const MAP_SIZE = 2600;

export const BASES = {
  blue: { x: 260, y: MAP_SIZE - 260, fountainRadius: 170, nexusX: 390, nexusY: MAP_SIZE - 390 },
  red: { x: MAP_SIZE - 260, y: 260, fountainRadius: 170, nexusX: MAP_SIZE - 390, nexusY: 390 },
};

// 三路兵線路徑點 (從藍方往紅方)
export const LANE_WAYPOINTS = {
  top: [
    { x: 380, y: MAP_SIZE - 450 },
    { x: 280, y: 1400 },
    { x: 280, y: 340 },
    { x: 1300, y: 280 },
    { x: MAP_SIZE - 420, y: 380 },
  ],
  mid: [
    { x: 460, y: MAP_SIZE - 460 },
    { x: 960, y: MAP_SIZE - 960 },
    { x: MAP_SIZE / 2, y: MAP_SIZE / 2 },
    { x: MAP_SIZE - 960, y: 960 },
    { x: MAP_SIZE - 460, y: 460 },
  ],
  bot: [
    { x: 450, y: MAP_SIZE - 380 },
    { x: 1300, y: MAP_SIZE - 280 },
    { x: MAP_SIZE - 340, y: MAP_SIZE - 280 },
    { x: MAP_SIZE - 280, y: 1200 },
    { x: MAP_SIZE - 380, y: 450 },
  ],
};

// 原創草叢 (隱蔽區域)
export const BUSHES = [
  { x: 920, y: 1240, r: 62 },
  { x: 1680, y: 1360, r: 62 },
  { x: 1240, y: 920, r: 58 },
  { x: 1360, y: 1680, r: 58 },
  { x: 420, y: 1120, r: 56 },
  { x: 2180, y: 1480, r: 56 },
  { x: 1120, y: 2180, r: 56 },
  { x: 1480, y: 420, r: 56 },
];

export function createInitialStructures() {
  const structures = [];
  const addTower = (id, team, lane, x, y, hp = 2200) => {
    structures.push({
      id,
      type: 'tower',
      team,
      lane,
      x,
      y,
      radius: 42,
      hp,
      maxHp: hp,
      atk: 145,
      range: 310,
      atkCd: 1.15,
      cdTimer: 0,
      alive: true,
    });
  };

  // 藍方防禦塔
  addTower('b-top-1', 'blue', 'top', 290, 960);
  addTower('b-top-2', 'blue', 'top', 290, 1740);
  addTower('b-mid-1', 'blue', 'mid', 980, 1620);
  addTower('b-mid-2', 'blue', 'mid', 670, 1930);
  addTower('b-bot-1', 'blue', 'bot', 1640, 2310);
  addTower('b-bot-2', 'blue', 'bot', 860, 2310);

  // 紅方防禦塔
  addTower('r-top-1', 'red', 'top', 960, 290);
  addTower('r-top-2', 'red', 'top', 1740, 290);
  addTower('r-mid-1', 'red', 'mid', 1620, 980);
  addTower('r-mid-2', 'red', 'mid', 1930, 670);
  addTower('r-bot-1', 'red', 'bot', 2310, 1640);
  addTower('r-bot-2', 'red', 'bot', 2310, 860);

  // 雙方主堡 (Nexus)
  structures.push({
    id: 'b-nexus',
    type: 'nexus',
    team: 'blue',
    lane: 'mid',
    x: BASES.blue.nexusX,
    y: BASES.blue.nexusY,
    radius: 62,
    hp: 4500,
    maxHp: 4500,
    atk: 170,
    range: 330,
    atkCd: 1.0,
    cdTimer: 0,
    alive: true,
  });

  structures.push({
    id: 'r-nexus',
    type: 'nexus',
    team: 'red',
    lane: 'mid',
    x: BASES.red.nexusX,
    y: BASES.red.nexusY,
    radius: 62,
    hp: 4500,
    maxHp: 4500,
    atk: 170,
    range: 330,
    atkCd: 1.0,
    cdTimer: 0,
    alive: true,
  });

  return structures;
}

export function drawMap(ctx, camX, camY, viewW, viewH, time) {
  // 深空星界戰場底色
  ctx.fillStyle = '#0d1624';
  ctx.fillRect(camX, camY, viewW, viewH);

  // 細微網格紋理
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
  ctx.lineWidth = 1;
  const grid = 100;
  const startX = Math.floor(camX / grid) * grid;
  const startY = Math.floor(camY / grid) * grid;
  ctx.beginPath();
  for (let x = startX; x <= camX + viewW; x += grid) {
    ctx.moveTo(x, camY);
    ctx.lineTo(x, camY + viewH);
  }
  for (let y = startY; y <= camY + viewH; y += grid) {
    ctx.moveTo(camX, y);
    ctx.lineTo(camX + viewW, y);
  }
  ctx.stroke();

  // 星界裂隙河道 (對角線)
  ctx.save();
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.22)';
  ctx.lineWidth = 140;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(320, 320);
  ctx.lineTo(MAP_SIZE - 320, MAP_SIZE - 320);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 60;
  ctx.setLineDash([36, 28]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath();
  ctx.moveTo(320, 320);
  ctx.lineTo(MAP_SIZE - 320, MAP_SIZE - 320);
  ctx.stroke();
  ctx.restore();

  // 三條兵線星光大道
  ctx.save();
  ctx.strokeStyle = '#1b2940';
  ctx.lineWidth = 150;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const lane of Object.values(LANE_WAYPOINTS)) {
    ctx.beginPath();
    lane.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
  }
  // 道路中央星紋線
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.14)';
  ctx.lineWidth = 4;
  for (const lane of Object.values(LANE_WAYPOINTS)) {
    ctx.beginPath();
    lane.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();
  }
  ctx.restore();

  // 中央星界符文陣
  ctx.save();
  ctx.translate(MAP_SIZE / 2, MAP_SIZE / 2);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 85, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 雙方溫泉 (Fountain)
  for (const [team, b] of Object.entries(BASES)) {
    const grad = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.fountainRadius);
    if (team === 'blue') {
      grad.addColorStop(0, 'rgba(59, 130, 246, 0.45)');
      grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
    } else {
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.45)');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.fountainRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 草叢
  for (const bush of BUSHES) {
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.beginPath();
    ctx.arc(bush.x, bush.y, bush.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 地圖邊界
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.35)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, MAP_SIZE - 8, MAP_SIZE - 8);
}
