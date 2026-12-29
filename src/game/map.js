/**
 * 《星界裂隙：萬象之戰》史詩級三路 MOBA 地圖配置（4400 x 4400，近 3 倍戰場面積）
 * - 三路完整外塔 / 內塔 / 高地塔（雙方各 9 座防禦塔 + 1 座主堡 = 20 座建築）
 * - 四大野區象限（雙紅藍 Buff + 野區守衛）+ 雙史詩河道龍坑（星界巨龍 + 虛空霸主）
 * - 16 處戰術隱身草叢（邊路草叢、河道三角草、中路側翼草、龍坑入口草）
 */
export const MAP_SIZE = 4400;

export const BASES = {
  blue: { x: 360, y: MAP_SIZE - 360, fountainRadius: 210, nexusX: 590, nexusY: MAP_SIZE - 590 },
  red: { x: MAP_SIZE - 360, y: 360, fountainRadius: 210, nexusX: MAP_SIZE - 590, nexusY: 590 },
};

// 三路兵線路徑點 (從藍方高地往紅方高地)
export const LANE_WAYPOINTS = {
  top: [
    { x: 540, y: MAP_SIZE - 780 },
    { x: 380, y: 2900 },
    { x: 380, y: 1650 },
    { x: 380, y: 420 },
    { x: 1650, y: 380 },
    { x: 2900, y: 380 },
    { x: MAP_SIZE - 780, y: 540 },
  ],
  mid: [
    { x: 740, y: MAP_SIZE - 740 },
    { x: 1420, y: MAP_SIZE - 1420 },
    { x: MAP_SIZE / 2, y: MAP_SIZE / 2 },
    { x: MAP_SIZE - 1420, y: 1420 },
    { x: MAP_SIZE - 740, y: 740 },
  ],
  bot: [
    { x: 780, y: MAP_SIZE - 540 },
    { x: 1650, y: MAP_SIZE - 380 },
    { x: 2900, y: MAP_SIZE - 380 },
    { x: MAP_SIZE - 420, y: MAP_SIZE - 380 },
    { x: MAP_SIZE - 380, y: 2750 },
    { x: MAP_SIZE - 380, y: 1500 },
    { x: MAP_SIZE - 540, y: 780 },
  ],
};

// 雙史詩河道龍坑座標（東南星界巨龍坑 + 西北虛空霸主坑）
export const JUNGLE_PITS = [
  { id: 'dragon', name: '星界巨龍 (大龍)', x: 2920, y: 2920, r: 230, isDragon: true, color: 0x5fc5ff },
  { id: 'baron', name: '虛空霸主 (暗影龍)', x: 1480, y: 1480, r: 230, isDragon: true, color: 0xa855f7 },
];

// 四大野區 6 組野怪營地
export const JUNGLE_CAMPS = [
  { id: 'buff-b1', name: '藍域守護者', x: 1180, y: 2150 },
  { id: 'buff-b2', name: '赤炎魔像', x: 2250, y: 3240 },
  { id: 'camp-b3', name: '林地石衛', x: 1420, y: 3320 },
  { id: 'buff-r1', name: '藍域守護者', x: 3220, y: 2250 },
  { id: 'buff-r2', name: '赤炎魔像', x: 2150, y: 1160 },
  { id: 'camp-r3', name: '林地石衛', x: 2980, y: 1080 },
];

// 16 處戰術隱身草叢
export const BUSHES = [
  // 中路河道兩側側翼草叢
  { x: 1820, y: 2180, r: 78 },
  { x: 2580, y: 2220, r: 78 },
  { x: 2180, y: 1820, r: 74 },
  { x: 2220, y: 2580, r: 74 },
  // 上路邊草與河道三角草
  { x: 560, y: 1880, r: 72 },
  { x: 560, y: 1150, r: 72 },
  { x: 1150, y: 560, r: 72 },
  { x: 1880, y: 560, r: 72 },
  // 下路邊草與河道三角草
  { x: 3840, y: 2520, r: 72 },
  { x: 3840, y: 3250, r: 72 },
  { x: 3250, y: 3840, r: 72 },
  { x: 2520, y: 3840, r: 72 },
  // 龍坑與野區入口伏擊草
  { x: 1680, y: 1260, r: 68 },
  { x: 2720, y: 3140, r: 68 },
  { x: 1320, y: 2780, r: 68 },
  { x: 3080, y: 1620, r: 68 },
];

export function createInitialStructures() {
  const structures = [];
  const addTower = (id, team, lane, x, y, hp = 2400) => {
    structures.push({
      id,
      type: 'tower',
      team,
      lane,
      x,
      y,
      radius: 44,
      hp,
      maxHp: hp,
      atk: 155,
      range: 330,
      atkCd: 1.12,
      cdTimer: 0,
      alive: true,
    });
  };

  // 藍方 9 座防禦塔（外塔 / 內塔 / 高地塔）
  addTower('b-top-1', 'blue', 'top', 390, 1520, 2200);
  addTower('b-top-2', 'blue', 'top', 390, 2550, 2500);
  addTower('b-top-3', 'blue', 'top', 450, 3360, 2800);

  addTower('b-mid-1', 'blue', 'mid', 1640, 2760, 2200);
  addTower('b-mid-2', 'blue', 'mid', 1240, 3160, 2500);
  addTower('b-mid-3', 'blue', 'mid', 920, 3480, 2800);

  addTower('b-bot-1', 'blue', 'bot', 2880, 4010, 2200);
  addTower('b-bot-2', 'blue', 'bot', 1850, 4010, 2500);
  addTower('b-bot-3', 'blue', 'bot', 1040, 3950, 2800);

  // 紅方 9 座防禦塔（外塔 / 內塔 / 高地塔）
  addTower('r-top-1', 'red', 'top', 1520, 390, 2200);
  addTower('r-top-2', 'red', 'top', 2550, 390, 2500);
  addTower('r-top-3', 'red', 'top', 3360, 450, 2800);

  addTower('r-mid-1', 'red', 'mid', 2760, 1640, 2200);
  addTower('r-mid-2', 'red', 'mid', 3160, 1240, 2500);
  addTower('r-mid-3', 'red', 'mid', 3480, 920, 2800);

  addTower('r-bot-1', 'red', 'bot', 4010, 2880, 2200);
  addTower('r-bot-2', 'red', 'bot', 4010, 1850, 2500);
  addTower('r-bot-3', 'red', 'bot', 3950, 1040, 2800);

  // 雙方星界主堡 (Nexus)
  structures.push({
    id: 'b-nexus',
    type: 'nexus',
    team: 'blue',
    lane: 'mid',
    x: BASES.blue.nexusX,
    y: BASES.blue.nexusY,
    radius: 68,
    hp: 5200,
    maxHp: 5200,
    atk: 185,
    range: 360,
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
    radius: 68,
    hp: 5200,
    maxHp: 5200,
    atk: 185,
    range: 360,
    atkCd: 1.0,
    cdTimer: 0,
    alive: true,
  });

  return structures;
}

export function drawMap(ctx, camX, camY, viewW, viewH, time) {
  ctx.fillStyle = '#0d1624';
  ctx.fillRect(camX, camY, viewW, viewH);
}
