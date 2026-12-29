import { HEROES, FACTIONS, getHeroById } from './data/heroes.js';
import { ITEMS } from './data/items.js';
import { MobaEngine3D } from './game/engine3d.js';
import { LobbyHeroPreview3D } from './game/lobbyPreview3d.js';
import { drawHeroPortrait } from './game/portraits.js';
import { audio } from './game/audio.js';
import { UI_ICONS, getSkillIconSvg, getItemCategoryIconSvg, getItemIconSvg, getItemTier } from './game/icons.js';

let selectedHeroId = HEROES[0].id;
let selectedFaction = 'all';
let selectedMode = '3v3';
let selectedShopCat = 'all';

const lobbyScreen = document.getElementById('lobby-screen');
const gameScreen = document.getElementById('game-screen');
const heroGrid = document.getElementById('hero-grid');
const previewCanvas = document.getElementById('hero-preview-canvas');
const pctx = previewCanvas.getContext('2d');
const preview3dCanvas = document.getElementById('hero-preview-3d');

const gameCanvas = document.getElementById('game-canvas');
const overlayCanvas = document.getElementById('overlay-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');

const killBanner = document.getElementById('kill-banner');
const respawnOverlay = document.getElementById('respawn-overlay');
const respawnTimerEl = document.getElementById('respawn-timer');
const resultOverlay = document.getElementById('result-overlay');
const shopModal = document.getElementById('shop-modal');
const cancelZone = document.getElementById('skill-cancel-zone');

let bannerTimeout = null;
let lobbyPreview3d = null;
try {
  lobbyPreview3d = new LobbyHeroPreview3D(preview3dCanvas);
} catch (err) {
  console.warn('Lobby 3D preview init failed:', err);
}

// 注入靜態原創 SVG 圖示
document.getElementById('icon-coin').innerHTML = UI_ICONS.coin;
document.getElementById('icon-shop').innerHTML = UI_ICONS.shop;
document.getElementById('icon-atk').innerHTML = UI_ICONS.attackSword;

const audioBtn = document.getElementById('btn-audio');
audioBtn.innerHTML = UI_ICONS.soundOn;
audioBtn.addEventListener('click', () => {
  const on = audio.toggle();
  audioBtn.innerHTML = on ? UI_ICONS.soundOn : UI_ICONS.soundOff;
});

// 首次點擊大廳即自動播放 ACE-Step 史詩大廳配樂
window.addEventListener('pointerdown', () => {
  if (!engine.running && audio.enabled) audio.startBgm('lobby');
}, { once: true });

// ==================== LOBBY RENDERING ====================
function renderHeroGrid() {
  heroGrid.innerHTML = '';
  const list = selectedFaction === 'all' ? HEROES : HEROES.filter((h) => h.faction === selectedFaction);

  for (const h of list) {
    const card = document.createElement('div');
    card.className = `hero-card${h.id === selectedHeroId ? ' selected' : ''}`;

    const cvs = document.createElement('canvas');
    cvs.width = 76;
    cvs.height = 76;
    cvs.style.borderRadius = '6px';
    drawHeroPortrait(cvs.getContext('2d'), h, 76, 76);

    const nameEl = document.createElement('div');
    nameEl.className = 'hero-card-name';
    nameEl.textContent = h.name;

    const metaEl = document.createElement('div');
    metaEl.className = 'hero-card-meta';
    metaEl.textContent = `${FACTIONS[h.faction].name} · ${h.role}`;

    card.append(cvs, nameEl, metaEl);
    card.addEventListener('click', () => {
      selectedHeroId = h.id;
      renderHeroGrid();
      renderHeroDetail();
    });
    heroGrid.appendChild(card);
  }
}

function renderHeroDetail() {
  const h = getHeroById(selectedHeroId);
  const fac = FACTIONS[h.faction];

  document.getElementById('detail-faction').textContent = fac.name;
  document.getElementById('detail-role').textContent = h.role;
  document.getElementById('detail-name').textContent = h.name;
  document.getElementById('detail-title').textContent = h.title;

  drawHeroPortrait(pctx, h, previewCanvas.width, previewCanvas.height);
  lobbyPreview3d?.setHero(h);

  const statsEl = document.getElementById('detail-stats');
  const stats = [
    { label: '生命', val: h.hp, max: 1700 },
    { label: '攻擊', val: h.atk, max: 95 },
    { label: '移速', val: h.speed, max: 265 },
    { label: '射程', val: h.range, max: 340 },
  ];
  statsEl.innerHTML = stats
    .map(
      (s) => `
      <div class="stat-item">
        <div class="stat-label"><span>${s.label}</span><b>${s.val}</b></div>
        <div class="stat-track"><div class="stat-fill" style="width:${Math.min(100, (s.val / s.max) * 100)}%"></div></div>
      </div>`
    )
    .join('');

  const skillsEl = document.getElementById('detail-skills');
  const keys = ['技能 1 (1)', '技能 2 (2)', '終極技 (3)'];
  skillsEl.innerHTML = h.skills
    .map(
      (sk, idx) => `
      <div class="skill-preview-item ${idx === 2 ? 'ult' : ''}">
        <div class="skill-preview-icon">${getSkillIconSvg(h.id, idx, sk.type)}</div>
        <div>
          <div class="skill-preview-head">
            <span>${keys[idx]} · ${sk.name}</span>
            <span class="skill-preview-cd">CD ${sk.cd}s</span>
          </div>
          <div class="skill-preview-desc">${sk.desc}</div>
        </div>
      </div>`
    )
    .join('');
}

document.querySelectorAll('.faction-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.faction-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedFaction = btn.dataset.faction;
    renderHeroGrid();
  });
});

document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMode = btn.dataset.mode;
  });
});

// ==================== 3D ENGINE & HUD ====================
const engine = new MobaEngine3D(gameCanvas, overlayCanvas, minimapCanvas, {
  onHudUpdate({ time, scores, player, fps }) {
    const mins = String(Math.floor(time / 60)).padStart(2, '0');
    const secs = String(Math.floor(time % 60)).padStart(2, '0');
    document.getElementById('match-timer').textContent = `${mins}:${secs}`;
    document.getElementById('score-blue').textContent = scores.blue;
    document.getElementById('score-red').textContent = scores.red;
    document.getElementById('hud-kda').textContent = `${player.kills} / ${player.deaths} / ${player.assists}`;
    document.getElementById('hud-gold').textContent = player.gold;
    document.getElementById('shop-gold-badge').textContent = player.gold;
    document.getElementById('hud-lvl').textContent = player.level;
    if (fps) document.getElementById('hud-fps').textContent = `${fps} FPS`;

    // 底部中央商用英雄狀態面板即時更新（精準血量數值 + 延遲白條 + 經驗條 + 實時屬性）
    const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100));
    const trailPct = Math.max(hpPct, Math.min(100, ((player.displayHp ?? player.hp) / Math.max(1, player.maxHp)) * 100));
    const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, player.level * 140)) * 100));
    const hpFill = document.getElementById('phud-hp-fill');
    if (hpFill) {
      hpFill.style.width = `${hpPct}%`;
      document.getElementById('phud-hp-trail').style.width = `${trailPct}%`;
      document.getElementById('phud-hp-text').textContent = `${Math.ceil(player.hp)} / ${player.maxHp}${player.shield > 0 ? ` (+${Math.round(player.shield)})` : ''}`;
      document.getElementById('phud-xp-fill').style.width = `${xpPct}%`;
      document.getElementById('phud-lvl').textContent = player.level;
      document.getElementById('phud-stats').textContent = `⚔${player.atk} · ⚡${player.speed} · ⏱${Math.round(player.cdr * 100)}%${player.dragonBuffTimer > 0 ? ' · 龍魂' : ''}`;
    }

    // 一鍵快購浮動推薦裝備檢測
    updateQuickBuy(player);

    // 扇形冷卻遮罩 + 倒數
    for (let i = 0; i < 3; i++) {
      const mask = document.getElementById(`cd-s${i + 1}`);
      const cd = player.skillCds[i];
      const maxCd = Math.max(0.1, player.hero.skills[i].cd * (1 - player.cdr));
      if (cd > 0.05) {
        const deg = Math.round((cd / maxCd) * 360);
        mask.classList.add('active');
        mask.style.background = `conic-gradient(rgba(11, 20, 35, 0.86) ${deg}deg, rgba(11, 20, 35, 0.28) ${deg}deg)`;
        mask.textContent = cd.toFixed(1);
      } else {
        mask.classList.remove('active');
      }
    }

    // 戰術治癒冷卻 & 回城進度條更新
    const cdHealEl = document.getElementById('cd-heal');
    if (cdHealEl) {
      const hcd = player.healCd || 0;
      if (hcd > 0.05) {
        const deg = Math.round((hcd / 20.0) * 360);
        cdHealEl.classList.add('active');
        cdHealEl.style.background = `conic-gradient(rgba(11, 20, 35, 0.86) ${deg}deg, rgba(11, 20, 35, 0.28) ${deg}deg)`;
        cdHealEl.textContent = hcd.toFixed(0);
      } else {
        cdHealEl.classList.remove('active');
      }
    }
    const recallBar = document.getElementById('recall-bar');
    if (recallBar) {
      if ((player.recallTimer || 0) > 0) {
        recallBar.classList.remove('hidden');
        document.getElementById('recall-sec').textContent = `${player.recallTimer.toFixed(1)}s`;
        document.getElementById('recall-fill').style.width = `${Math.min(100, ((3.5 - player.recallTimer) / 3.5) * 100)}%`;
      } else {
        recallBar.classList.add('hidden');
      }
    }

    if (!player.alive) {
      respawnOverlay.classList.remove('hidden');
      respawnTimerEl.textContent = Math.ceil(player.respawnTimer);
    } else {
      respawnOverlay.classList.add('hidden');
    }
  },
  onKillBanner(text) {
    killBanner.textContent = text;
    killBanner.classList.remove('hidden');
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => killBanner.classList.add('hidden'), 3000);
  },
  onMatchEnd(win, player, scores, time) {
    resultOverlay.classList.remove('hidden');
    const titleEl = document.getElementById('result-title');
    titleEl.textContent = win ? 'VICTORY' : 'DEFEAT';
    titleEl.style.color = win ? '#c9aa72' : '#e9625b';
    document.getElementById('result-subtitle').textContent = win ? '敵方星界主堡已摧毀！' : '我方星界主堡已被攻破';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    document.getElementById('result-stats').innerHTML = `
      <div>使用英雄：<b>${player.hero.name} (${player.hero.title})</b></div>
      <div>個人戰績：<b>${player.kills} 殺 / ${player.deaths} 死</b> · Lv.${player.level}</div>
      <div>團隊比分：藍方 ${scores.blue} : ${scores.red} 紅方 · 時長 ${mins}分${secs}秒</div>
    `;
  },
});

// 暴露給開發測試與自動化截圖驗收
window.__AETHER_ENGINE__ = engine;

const quickBuyBtn = document.getElementById('quick-buy-btn');
let currentQuickBuyItem = null;
let lastQuickBuyId = null;

function pickRecommendedItem(player) {
  if (!player || player.items.length >= 6) return null;
  const ownedIds = new Set(player.items.map((i) => i.id));
  const isMage = player.hero.role === '法師' || player.hero.role === '輔助';
  const isTank = player.hero.role === '坦克';
  const order = isMage
    ? ['boots_aether', 'orb_arcana', 'staff_void', 'crown_cosmos', 'armor_cyber', 'relic_dragon']
    : isTank
      ? ['boots_wind', 'armor_jade', 'armor_cyber', 'armor_titan', 'blade_fang', 'relic_dragon']
      : ['boots_wind', 'blade_fang', 'blade_vamp', 'blade_infinity', 'armor_titan', 'relic_dragon'];

  for (const id of order) {
    if (ownedIds.has(id)) continue;
    const item = ITEMS.find((it) => it.id === id);
    if (item && player.gold >= item.cost) return item;
  }
  return ITEMS.find((it) => !ownedIds.has(it.id) && player.gold >= it.cost) || null;
}

function updateQuickBuy(player) {
  if (!quickBuyBtn) return;
  const rec = pickRecommendedItem(player);
  currentQuickBuyItem = rec;
  if (!rec) {
    if (lastQuickBuyId !== null) {
      quickBuyBtn.classList.add('hidden');
      lastQuickBuyId = null;
    }
    return;
  }
  if (lastQuickBuyId !== rec.id) {
    lastQuickBuyId = rec.id;
    document.getElementById('quick-buy-icon').innerHTML = getItemIconSvg(rec);
    document.getElementById('quick-buy-name').textContent = rec.name;
    document.getElementById('quick-buy-cost').textContent = `${rec.cost} 金幣 · 點擊快購`;
    quickBuyBtn.classList.remove('hidden');
  }
}

quickBuyBtn?.addEventListener('click', () => {
  if (currentQuickBuyItem && engine.buyItem(currentQuickBuyItem)) {
    lastQuickBuyId = null;
    renderHudItems();
    updateQuickBuy(engine.player);
    if (!shopModal.classList.contains('hidden')) renderShop();
  }
});

function formatStatPills(stats) {
  const pills = [];
  if (stats.atk) pills.push(`+${stats.atk} 攻擊`);
  if (stats.hp) pills.push(`+${stats.hp} 生命`);
  if (stats.speed) pills.push(`+${stats.speed} 移速`);
  if (stats.skillPower) pills.push(`+${Math.round(stats.skillPower * 100)}% 技傷`);
  if (stats.cdr) pills.push(`+${Math.round(stats.cdr * 100)}% 冷卻`);
  if (stats.lifesteal) pills.push(`+${Math.round(stats.lifesteal * 100)}% 吸血`);
  return pills.map((t) => `<span class="stat-pill">${t}</span>`).join('');
}

function renderHudItems() {
  const wrap = document.getElementById('hud-items');
  const items = engine.player ? engine.player.items : [];
  wrap.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const slot = document.createElement('div');
    if (items[i]) {
      const tier = getItemTier(items[i].cost);
      slot.className = `hud-item-slot filled ${tier}`;
      slot.innerHTML = getItemIconSvg(items[i]);
      slot.title = `${items[i].name}：${items[i].desc}`;
    } else {
      slot.className = 'hud-item-slot';
    }
    wrap.appendChild(slot);
  }
}

// ==================== EQUIPMENT SHOP ====================
function renderShop() {
  const p = engine.player;
  if (!p) return;
  document.getElementById('shop-wallet-gold').textContent = p.gold;
  const grid = document.getElementById('shop-grid');
  grid.innerHTML = '';

  const tierNames = { rare: '精良', epic: '史詩', legendary: '傳說' };
  const list = selectedShopCat === 'all' ? ITEMS : ITEMS.filter((it) => it.category === selectedShopCat);
  for (const item of list) {
    const canBuy = p.gold >= item.cost && p.items.length < 6;
    const tier = getItemTier(item.cost);
    const card = document.createElement('div');
    card.className = `shop-item ${tier}${canBuy ? ' affordable' : ''}`;
    card.innerHTML = `
      <div class="shop-item-top">
        <div class="shop-item-icon">${getItemIconSvg(item)}</div>
        <div class="shop-item-meta">
          <div class="shop-item-name">
            <span>${item.name}</span>
            <span class="tier-tag ${tier}">${tierNames[tier]}</span>
          </div>
          <div class="shop-item-cost">${item.cost} 金幣</div>
          <div class="shop-stat-pills">${formatStatPills(item.stats)}</div>
        </div>
      </div>
      <div class="shop-item-desc">${item.desc}</div>
      <button class="shop-buy-btn" ${canBuy ? '' : 'disabled'}>${p.items.length >= 6 ? '裝備欄已滿' : canBuy ? '立即購買' : '金幣不足'}</button>
    `;
    card.querySelector('button').addEventListener('click', () => {
      if (engine.buyItem(item)) {
        lastQuickBuyId = null;
        renderHudItems();
        renderShop();
      }
    });
    grid.appendChild(card);
  }

  // 底部 6 格已裝備欄（點擊可 70% 出售）與即時屬性總覽
  const ownedWrap = document.getElementById('shop-owned-slots');
  if (ownedWrap) {
    ownedWrap.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const slot = document.createElement('div');
      if (p.items[i]) {
        slot.className = 'shop-owned-slot filled';
        slot.innerHTML = getItemIconSvg(p.items[i]);
        slot.title = `點擊出售 ${p.items[i].name} (+${Math.round(p.items[i].cost * 0.7)} 金幣)`;
        slot.addEventListener('click', () => {
          if (engine.sellItem(i)) {
            lastQuickBuyId = null;
            renderHudItems();
            renderShop();
          }
        });
      } else {
        slot.className = 'shop-owned-slot';
      }
      ownedWrap.appendChild(slot);
    }
  }
  const statsWrap = document.getElementById('shop-live-stats');
  if (statsWrap) {
    statsWrap.innerHTML = `
      <span>❤ 生命 ${p.maxHp}</span>
      <span>⚔ 攻擊 ${p.atk}</span>
      <span>⚡ 移速 ${p.speed}</span>
      <span>✨ 技傷 ${Math.round(p.skillPower * 100)}%</span>
      <span>⏱ 冷卻 ${Math.round(p.cdr * 100)}%</span>
      <span>🩸 吸血 ${Math.round(p.lifesteal * 100)}%</span>
    `;
  }
}

document.querySelectorAll('.shop-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.shop-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedShopCat = btn.dataset.cat;
    renderShop();
  });
});

function toggleShop(forceOpen = null) {
  const isHidden = shopModal.classList.contains('hidden');
  const open = forceOpen !== null ? forceOpen : isHidden;
  if (open) {
    renderShop();
    shopModal.classList.remove('hidden');
  } else {
    shopModal.classList.add('hidden');
  }
}

document.getElementById('btn-open-shop').addEventListener('click', () => toggleShop(true));
document.getElementById('btn-close-shop').addEventListener('click', () => toggleShop(false));
document.getElementById('quality-select').addEventListener('change', (e) => engine.setQuality(e.target.value));

function resizeCanvas() {
  engine.resize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resizeCanvas);

function startMatch() {
  const hero = getHeroById(selectedHeroId);
  for (let i = 0; i < 3; i++) {
    document.getElementById(`name-s${i + 1}`).textContent = hero.skills[i].name;
    document.getElementById(`icon-s${i + 1}`).innerHTML = getSkillIconSvg(hero.id, i, hero.skills[i].type);
  }
  // 初始化底部中央商用英雄狀態欄頭像與名稱
  const phudCvs = document.getElementById('phud-portrait');
  if (phudCvs) drawHeroPortrait(phudCvs.getContext('2d'), hero, 48, 48);
  const phudName = document.getElementById('phud-name');
  if (phudName) phudName.textContent = hero.name;
  lastQuickBuyId = null;

  lobbyPreview3d?.setActive(false);
  lobbyScreen.classList.remove('active');
  gameScreen.classList.add('active');
  resultOverlay.classList.add('hidden');
  respawnOverlay.classList.add('hidden');
  shopModal.classList.add('hidden');

  resizeCanvas();
  engine.start(selectedHeroId, selectedMode);
  renderHudItems();
}

function exitToLobby() {
  engine.stop();
  gameScreen.classList.remove('active');
  lobbyScreen.classList.add('active');
  lobbyPreview3d?.setActive(true);
}

document.getElementById('btn-start-match').addEventListener('click', startMatch);
document.getElementById('btn-exit-match').addEventListener('click', exitToLobby);
document.getElementById('btn-back-lobby').addEventListener('click', exitToLobby);

// ==================== TOUCH JOYSTICK ====================
const joyZone = document.getElementById('joystick-zone');
const joyBase = document.getElementById('joystick-base');
const joyKnob = document.getElementById('joystick-knob');
let joyPointerId = null;

function updateJoystick(clientX, clientY) {
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxDist = rect.width / 2 - 18;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const d = Math.hypot(dx, dy);
  if (d > maxDist) {
    dx = (dx / d) * maxDist;
    dy = (dy / d) * maxDist;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  engine.setMoveInput(dx / maxDist, dy / maxDist);
}

joyZone.addEventListener('pointerdown', (e) => {
  joyPointerId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});
joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyPointerId) updateJoystick(e.clientX, e.clientY);
});
const resetJoystick = (e) => {
  if (e.pointerId !== joyPointerId) return;
  joyPointerId = null;
  joyKnob.style.transform = 'translate(0, 0)';
  engine.setMoveInput(0, 0);
};
joyZone.addEventListener('pointerup', resetJoystick);
joyZone.addEventListener('pointercancel', resetJoystick);

// ==================== DRAG-TO-AIM SKILL WHEEL ====================
document.getElementById('btn-atk').addEventListener('pointerdown', () => engine.triggerPlayerAttack());
document.getElementById('btn-recall')?.addEventListener('click', () => engine.triggerPlayerRecall());
document.getElementById('btn-heal')?.addEventListener('click', () => engine.triggerPlayerHeal());

document.querySelectorAll('.skill-btn').forEach((btn) => {
  const skillIdx = Number(btn.dataset.skill);
  let activePointer = null;
  let startX = 0;
  let startY = 0;
  let dragged = false;
  let lastDir = null;

  btn.addEventListener('pointerdown', (e) => {
    activePointer = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    dragged = false;
    lastDir = null;
    btn.setPointerCapture(e.pointerId);
    cancelZone.classList.remove('hidden');
  });

  btn.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activePointer) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const d = Math.hypot(dx, dy);
    if (d > 14) {
      dragged = true;
      const ratio = Math.min(1, d / 80);
      lastDir = { dx: dx / d, dy: dy / d, ratio };
      engine.setAimPreview(skillIdx, lastDir.dx, lastDir.dy, ratio, true);
    }
  });

  const finishSkill = (e) => {
    if (e.pointerId !== activePointer) return;
    activePointer = null;
    cancelZone.classList.add('hidden');
    engine.setAimPreview(skillIdx, 0, 0, 0, false);

    const cr = cancelZone.getBoundingClientRect();
    const inCancel = e.clientX >= cr.left - 16 && e.clientX <= cr.right + 16 && e.clientY >= cr.top - 16 && e.clientY <= cr.bottom + 16;
    if (!inCancel) {
      engine.triggerPlayerSkill(skillIdx, dragged ? lastDir : null);
    }
  };

  btn.addEventListener('pointerup', finishSkill);
  btn.addEventListener('pointercancel', finishSkill);
});

// ==================== KEYBOARD CONTROLS ====================
const keysDown = new Set();
function syncKeyboardMove() {
  if (joyPointerId !== null) return;
  let dx = 0;
  let dy = 0;
  if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) dy -= 1;
  if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) dy += 1;
  if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) dx -= 1;
  if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) dx += 1;
  engine.setMoveInput(dx, dy);
}

window.addEventListener('keydown', (e) => {
  if (!engine.running) return;
  keysDown.add(e.code);
  syncKeyboardMove();
  if (e.code === 'Space' || e.code === 'KeyJ') {
    e.preventDefault();
    engine.triggerPlayerAttack();
  } else if (e.code === 'Digit1') engine.triggerPlayerSkill(0);
  else if (e.code === 'Digit2') engine.triggerPlayerSkill(1);
  else if (e.code === 'Digit3') engine.triggerPlayerSkill(2);
  else if (e.code === 'KeyR') engine.triggerPlayerRecall();
  else if (e.code === 'KeyF') engine.triggerPlayerHeal();
  else if (e.code === 'KeyB') toggleShop();
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
  syncKeyboardMove();
});

renderHeroGrid();
renderHeroDetail();
