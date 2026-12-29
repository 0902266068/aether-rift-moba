import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HEROES } from '../data/heroes.js';
import { MAP_SIZE, BASES, LANE_WAYPOINTS, BUSHES, JUNGLE_PITS, JUNGLE_CAMPS, createInitialStructures } from './map.js';
import { audio } from './audio.js';
import { createFlagstoneTextures, createGrassTexture, createWaterTexture } from './textures.js';
import {
  getRuneCircleTexture,
  createGlslSlashMesh,
  createEnergyDomeMesh,
  createDualBeamGroup,
  createGlowingSwordMesh,
  createSparkSprite,
} from './vfx3d.js';
import {
  buildRealisticHeroModel,
  buildArmoredMinionModel,
  buildOrnateTowerModel,
  buildMonsterModel,
  buildMidLaneScenery,
  buildStealthBushes,
  createGlowSprite,
} from './models3d.js';

const S = 0.1; // 2600 邏輯單位 -> 260 三維世界單位

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class MobaEngine3D {
  constructor(webglCanvas, overlayCanvas, minimapCanvas, callbacks) {
    this.canvas = webglCanvas;
    this.overlay = overlayCanvas;
    this.octx = overlayCanvas.getContext('2d');
    this.minimap = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.cb = callbacks;

    this.running = false;
    this.rafId = null;
    this.lastTs = 0;
    this.input = { dx: 0, dy: 0 };
    this.floatingTexts = [];
    this.vfx3d = [];

    this.initThree();
  }

  initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101e2b);
    this.scene.fog = new THREE.FogExp2(0x101e2b, 0.0017);

    // 真實 PBR 環境光貼圖 (IBL)：讓金屬護甲、細金星儀、濕潤石板與長劍呈現寫實自然反射
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.62;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 1, 780);
    this.shakeTime = 0;
    this.shakeAmp = 0;

    // V2 電影級寫實光影：斜陽暖金主光 + 清冷山林霧青天光（立體陰影與團戰高對比辨識度）
    const hemi = new THREE.HemisphereLight(0x9bd2e6, 0x1e2e24, 0.92);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffe6bf, 2.05);
    sun.position.set(260, 210, 190);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0005;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 720;
    const d = 240;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.sunLight = sun;
    this.scene.add(sun);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);

    this.fps = 60;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.maxVfx = 140;
    this.useBloom = true;

    // 選擇性 HDR 輝光後製管線（UnrealBloomPass）：讓技能法陣、劍氣、雷射與大招呈現電影級輝光，同時維持地形銳利
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.42, // strength：恰到好處的技能光暈不泛白
        0.38, // radius
        0.78  // threshold：僅針對高亮度技能特效與晶石發光
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
      this.useBloom = false;
    }

    this.build3DMap();
    this.buildAimIndicators();
  }

  setQuality(level) {
    if (level === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.useBloom = false;
      this.maxVfx = 60;
    } else if (level === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.useBloom = true;
      this.maxVfx = 110;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.useBloom = true;
      this.maxVfx = 160;
    }
  }

  build3DMap() {
    const size = MAP_SIZE * S;
    const grassTex = createGrassTexture();
    grassTex.repeat.set(26, 26);
    const flagstone = createFlagstoneTextures();
    this.waterTex = createWaterTexture();
    this.waterTex.repeat.set(2.4, 24);

    // 自然林地草地主地面
    const groundGeo = new THREE.PlaneGeometry(size, size);
    const groundMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92, metalness: 0.04 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(size / 2, 0, size / 2);
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // 幽翠深山溪流河道（高反射濕潤水面 + 柔和波光）
    const riverGeo = new THREE.PlaneGeometry(24, size * 1.15);
    const riverMat = new THREE.MeshStandardMaterial({
      map: this.waterTex,
      color: 0x2c7c8d,
      emissive: 0x0b323e,
      emissiveIntensity: 0.4,
      roughness: 0.14,
      metalness: 0.58,
      transparent: true,
      opacity: 0.94,
    });
    const river = new THREE.Mesh(riverGeo, riverMat);
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = Math.PI / 4;
    river.position.set(size / 2, 0.08, size / 2);
    this.worldGroup.add(river);

    // 三路雕刻濕石板大道 + 兩側低矮石雕路緣收邊
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.85, metalness: 0.12 });
    for (const wps of Object.values(LANE_WAYPOINTS)) {
      for (let i = 0; i < wps.length - 1; i++) {
        const a = wps[i];
        const b = wps[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y) * S;
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const segMap = flagstone.map.clone();
        segMap.needsUpdate = true;
        segMap.repeat.set(Math.max(1, len / 12), 1.6);
        const segRough = flagstone.roughnessMap.clone();
        segRough.needsUpdate = true;
        segRough.repeat.set(Math.max(1, len / 12), 1.6);

        const segBump = flagstone.bumpMap.clone();
        segBump.needsUpdate = true;
        segBump.repeat.set(Math.max(1, len / 12), 1.6);

        const segGroup = new THREE.Group();
        segGroup.position.set(((a.x + b.x) / 2) * S, 0, ((a.y + b.y) / 2) * S);
        segGroup.rotation.y = -ang;

        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(len, 0.32, 15.5),
          new THREE.MeshStandardMaterial({
            map: segMap,
            roughnessMap: segRough,
            bumpMap: segBump,
            bumpScale: 0.26,
            roughness: 0.68,
            metalness: 0.16,
          })
        );
        seg.position.y = 0.12;
        seg.receiveShadow = true;
        segGroup.add(seg);

        // 雙側雕刻路緣石
        for (const side of [-8.05, 8.05]) {
          const curb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.46, 0.72), curbMat);
          curb.position.set(0, 0.19, side);
          curb.receiveShadow = true;
          segGroup.add(curb);
        }
        this.worldGroup.add(segGroup);
      }
    }

    // 雙方溫泉發光陣
    for (const [team, b] of Object.entries(BASES)) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(b.fountainRadius * S * 0.75, b.fountainRadius * S, 32),
        new THREE.MeshBasicMaterial({ color: team === 'blue' ? 0x5fc5ff : 0xe9625b, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(b.x * S, 0.35, b.y * S);
      this.worldGroup.add(ring);
    }

    // 真實 3D GLB 隱身草叢群（徹底取代幾何多面體草球）
    buildStealthBushes(this.worldGroup, BUSHES, S);

    // 史詩 440x440 戰場地標：主城聖殿、雙龍坑競技台、石拱橋、瀑布遺跡、真實 3D 古松與苔岩
    this.scenery = buildMidLaneScenery(this.worldGroup, MAP_SIZE, S, BASES, JUNGLE_PITS);
  }

  buildAimIndicators() {
    // 方向箭頭指示器 (projectile / beam / dash)
    this.aimArrowGroup = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    shaft.rotation.x = -Math.PI / 2;
    shaft.position.z = 0.5;
    this.aimArrowShaft = shaft;
    this.aimArrowGroup.add(shaft);
    this.aimArrowGroup.visible = false;
    this.scene.add(this.aimArrowGroup);

    // 範圍圓圈指示器 (aoe / nova)
    this.aimCircle = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 36),
      new THREE.MeshBasicMaterial({ color: 0xf5c451, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    this.aimCircle.rotation.x = -Math.PI / 2;
    this.aimCircle.visible = false;
    this.scene.add(this.aimCircle);
  }

  setAimPreview(skillIdx, dirX, dirY, ratio, active) {
    if (!active || !this.player || !this.player.alive) {
      this.aimArrowGroup.visible = false;
      this.aimCircle.visible = false;
      return;
    }
    const sk = this.player.hero.skills[skillIdx];
    if (!sk) return;

    const px = this.player.x * S;
    const pz = this.player.y * S;
    const ang = Math.atan2(dirY, dirX);

    if (sk.type === 'aoe') {
      this.aimArrowGroup.visible = false;
      this.aimCircle.visible = true;
      const distR = (sk.range || 360) * S * clamp(ratio, 0.15, 1);
      const rad = (sk.radius || 120) * S;
      this.aimCircle.scale.set(rad, rad, 1);
      this.aimCircle.position.set(px + Math.cos(ang) * distR, 0.35, pz + Math.sin(ang) * distR);
    } else if (sk.type === 'nova' || sk.type === 'buff') {
      this.aimArrowGroup.visible = false;
      this.aimCircle.visible = true;
      const rad = (sk.radius || 150) * S;
      this.aimCircle.scale.set(rad, rad, 1);
      this.aimCircle.position.set(px, 0.35, pz);
    } else {
      this.aimCircle.visible = false;
      this.aimArrowGroup.visible = true;
      const len = (sk.range || 350) * S;
      this.aimArrowShaft.scale.set(1, len, 1);
      this.aimArrowShaft.position.set(0, 0, len / 2);
      this.aimArrowGroup.position.set(px, 0.35, pz);
      this.aimArrowGroup.rotation.y = -ang + Math.PI / 2;
    }
  }

  // ==================== 3D MODEL BUILDERS ====================
  createHeroMesh(hero, team) {
    const model = buildRealisticHeroModel(hero, team);
    this.dynamicGroup.add(model.group);
    return model;
  }

  createStructureMesh(s) {
    const model = buildOrnateTowerModel(s);
    this.dynamicGroup.add(model.group);
    return model;
  }

  createMonsterMesh(isDragon) {
    const model = buildMonsterModel(isDragon);
    this.dynamicGroup.add(model.group);
    return model;
  }

  // ==================== STATE & START ====================
  clearDynamic() {
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }
    this.vfx3d = [];
    this.floatingTexts = [];
  }

  resetState(playerHeroId, mode = '3v3') {
    this.clearDynamic();
    this.mode = mode;
    this.time = 0;
    this.matchOver = false;
    this.scores = { blue: 0, red: 0 };
    this.waveTimer = 2.0;

    this.structures = createInitialStructures();
    for (const s of this.structures) {
      s.mesh = this.createStructureMesh(s);
    }

    // 雙史詩河道龍坑 Boss + 四大野區 6 組野怪營地
    this.monsters = [
      ...JUNGLE_PITS.map((pit) => this.createMonsterUnit(pit.id, pit.name, pit.x, pit.y, true)),
      ...JUNGLE_CAMPS.map((camp) => this.createMonsterUnit(camp.id, camp.name, camp.x, camp.y, false)),
    ];

    this.minions = [];
    this.projectiles = [];
    this.heroes = [];

    const teamSize = mode === '5v5' ? 5 : 3;
    const lanes = teamSize === 5 ? ['mid', 'top', 'bot', 'top', 'bot'] : ['mid', 'top', 'bot'];

    const playerHeroData = HEROES.find((h) => h.id === playerHeroId) || HEROES[0];
    const rivalId = playerHeroData.id === 'lingchen' ? 'zero' : 'lingchen';
    const rivalHeroData = HEROES.find((h) => h.id === rivalId);
    const pool = HEROES.filter((h) => h.id !== playerHeroData.id && h.id !== rivalHeroData.id).sort(() => Math.random() - 0.5);

    this.player = this.createHeroUnit(playerHeroData, 'blue', true, 'mid', 0);
    this.heroes.push(this.player);

    for (let i = 1; i < teamSize; i++) {
      this.heroes.push(this.createHeroUnit(pool.pop(), 'blue', false, lanes[i], i));
    }
    // 確保敵方中路優先派出零號（或凌辰）進行第一里程碑核心對線
    this.heroes.push(this.createHeroUnit(rivalHeroData, 'red', false, 'mid', 0));
    for (let i = 1; i < teamSize; i++) {
      this.heroes.push(this.createHeroUnit(pool.pop(), 'red', false, lanes[i], i));
    }
  }

  createMonsterUnit(id, name, x, y, isDragon) {
    const mesh = this.createMonsterMesh(isDragon);
    mesh.group.position.set(x * S, 0, y * S);
    return {
      id,
      name,
      type: 'monster',
      isDragon,
      team: 'neutral',
      x,
      y,
      homeX: x,
      homeY: y,
      radius: isDragon ? 48 : 26,
      hp: isDragon ? 2600 : 850,
      maxHp: isDragon ? 2600 : 850,
      shield: 0,
      atk: isDragon ? 95 : 42,
      range: isDragon ? 180 : 95,
      atkCd: 1.2,
      atkTimer: 0,
      alive: true,
      respawnTimer: 0,
      mesh,
    };
  }

  createHeroUnit(heroData, team, isPlayer, lane, slot) {
    const base = BASES[team];
    const ang = slot * 0.85 - 0.8;
    const x = base.x + Math.cos(ang) * 75;
    const y = base.y + Math.sin(ang) * 75;
    const mesh = this.createHeroMesh(heroData, team);
    mesh.group.position.set(x * S, 0, y * S);

    return {
      id: `${team}-${heroData.id}`,
      type: 'hero',
      hero: heroData,
      team,
      isPlayer,
      lane,
      x,
      y,
      radius: 24,
      angle: team === 'blue' ? -Math.PI / 4 : (Math.PI * 3) / 4,
      baseHp: heroData.hp,
      baseAtk: heroData.atk,
      baseSpeed: heroData.speed,
      hp: heroData.hp,
      maxHp: heroData.hp,
      displayHp: heroData.hp,
      shield: 0,
      atk: heroData.atk,
      speed: heroData.speed,
      skillPower: 1.0,
      cdr: 0,
      lifesteal: 0,
      dragonBuffTimer: 0,
      range: heroData.range,
      atkCd: heroData.atkCd,
      atkTimer: 0,
      swingAnim: 0,
      castAnim: 0,
      deathAnim: 0,
      walkPhase: 0,
      skillCds: [0, 0, 0],
      items: [],
      alive: true,
      respawnTimer: 0,
      slowTimer: 0,
      stunTimer: 0,
      level: 1,
      xp: 0,
      gold: 500, // 開局 500 金幣可直接買鞋或初裝
      kills: 0,
      deaths: 0,
      assists: 0,
      wpIndex: team === 'blue' ? 0 : LANE_WAYPOINTS[lane].length - 1,
      mesh,
    };
  }

  recalcHeroStats(h) {
    let bonusHp = (h.level - 1) * 115;
    let bonusAtk = (h.level - 1) * 9;
    let bonusSpeed = 0;
    let skillPower = 1 + (h.level - 1) * 0.08;
    let cdr = 0;
    let lifesteal = 0;

    for (const item of h.items) {
      if (item.stats.hp) bonusHp += item.stats.hp;
      if (item.stats.atk) bonusAtk += item.stats.atk;
      if (item.stats.speed) bonusSpeed += item.stats.speed;
      if (item.stats.skillPower) skillPower += item.stats.skillPower;
      if (item.stats.cdr) cdr += item.stats.cdr;
      if (item.stats.lifesteal) lifesteal += item.stats.lifesteal;
    }

    const dragonMult = h.dragonBuffTimer > 0 ? 1.25 : 1.0;
    const oldMax = h.maxHp;
    h.maxHp = Math.round(h.baseHp + bonusHp);
    if (h.maxHp > oldMax) h.hp += h.maxHp - oldMax;
    h.hp = Math.min(h.hp, h.maxHp);
    h.atk = Math.round((h.baseAtk + bonusAtk) * dragonMult);
    h.speed = Math.round((h.baseSpeed + bonusSpeed) * (h.dragonBuffTimer > 0 ? 1.15 : 1));
    h.skillPower = skillPower * dragonMult;
    h.cdr = Math.min(0.4, cdr);
    h.lifesteal = lifesteal;
  }

  buyItem(item) {
    const p = this.player;
    if (!p || p.items.length >= 6 || p.gold < item.cost) return false;
    p.gold -= item.cost;
    p.items.push(item);
    this.recalcHeroStats(p);
    audio.playBuy();
    this.spawnRing3D(p.x, p.y, 75, 0xf5c451, 0.55);
    this.spawnText(p.x, p.y, `購入 ${item.name}`, '#f5c451');
    return true;
  }

  sellItem(idx) {
    const p = this.player;
    if (!p || idx < 0 || idx >= p.items.length) return false;
    const [removed] = p.items.splice(idx, 1);
    const refund = Math.round(removed.cost * 0.7);
    p.gold += refund;
    this.recalcHeroStats(p);
    audio.playBuy();
    this.spawnText(p.x, p.y, `出售 +${refund}G`, '#f5c451');
    return true;
  }

  resize(w, h) {
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
    if (this.bloomPass) this.bloomPass.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.overlay.width = w;
    this.overlay.height = h;
  }

  start(playerHeroId, mode) {
    this.resetState(playerHeroId, mode);
    this.running = true;
    this.lastTs = performance.now();
    audio.startBgm();

    const loop = (ts) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    audio.stopBgm();
    if (this.rafId) cancelAnimationFrame(this.rafId);
  }

  setMoveInput(dx, dy) {
    this.input.dx = dx;
    this.input.dy = dy;
  }

  triggerPlayerAttack() {
    if (!this.player.alive || this.matchOver) return;
    this.performBasicAttack(this.player);
  }

  triggerPlayerSkill(idx, aimDir = null) {
    if (!this.player.alive || this.matchOver) return;
    this.player.recallTimer = 0;
    this.castSkill(this.player, idx, aimDir);
  }

  triggerPlayerRecall() {
    const p = this.player;
    if (!p || !p.alive || this.matchOver) return;
    if (p.recallTimer > 0) return;
    p.recallTimer = 3.5;
    audio.playRecall();
    this.spawnRing3D(p.x, p.y, 105, 0x5fc5ff, 1.2);
    this.spawnPillar3D(p.x, p.y, 0x5fc5ff, 3.2, 2.2);
    this.spawnText(p.x, p.y, '星界回城引導中...', '#5fc5ff');
  }

  triggerPlayerHeal() {
    const p = this.player;
    if (!p || !p.alive || this.matchOver) return;
    if ((p.healCd || 0) > 0) return;
    p.healCd = 20.0;
    const amt = Math.round(p.maxHp * 0.22);
    p.hp = Math.min(p.maxHp, p.hp + amt);
    p.speedBoostTimer = 1.6;
    audio.playSkill('buff');
    this.spawnRing3D(p.x, p.y, 110, 0x34d399, 0.6);
    this.spawnText(p.x, p.y, `+${amt} 治癒`, '#34d399');
  }

  // ==================== 3D VFX HELPERS (含粒子上限保護) ====================
  trimVfxBudget() {
    while (this.vfx3d.length > this.maxVfx) {
      const oldest = this.vfx3d.shift();
      this.dynamicGroup.remove(oldest.mesh);
    }
  }

  spawnParticleBurst3D(x, y, colorHex, count = 16, speed = 14) {
    const n = Math.min(count, 24);
    for (let i = 0; i < n; i++) {
      this.trimVfxBudget();
      const sp = createSparkSprite(i % 3 === 0 ? 0xffffff : colorHex, 1.1 + Math.random() * 1.4);
      sp.position.set(x * S, 1.8 + Math.random() * 1.5, y * S);
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.85);
      this.dynamicGroup.add(sp);
      this.vfx3d.push({
        type: 'spark',
        mesh: sp,
        vx: Math.cos(ang) * spd,
        vy: 6 + Math.random() * 11,
        vz: Math.sin(ang) * spd,
        life: 0.36 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  spawnRuneCircle3D(x, y, radius, colorHex, duration = 1.0) {
    this.trimVfxBudget();
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * S * 2.1, radius * S * 2.1),
      new THREE.MeshBasicMaterial({
        map: getRuneCircleTexture(),
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x * S, 0.44, y * S);
    this.dynamicGroup.add(mesh);
    this.vfx3d.push({ type: 'rune', mesh, life: duration, maxLife: duration });
  }

  spawnEnergyDome3D(x, y, radius, colorHex, duration = 0.55) {
    this.trimVfxBudget();
    const mesh = createEnergyDomeMesh(radius * S, colorHex);
    mesh.position.set(x * S, 0.2, y * S);
    this.dynamicGroup.add(mesh);
    this.vfx3d.push({ type: 'shader', mesh, scaleGrow: 0.22, life: duration, maxLife: duration });
  }

  spawnRing3D(x, y, maxR, colorHex, duration = 0.48) {
    this.trimVfxBudget();
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 1.0, 36),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x * S, 0.42, y * S);
    this.dynamicGroup.add(mesh);
    this.vfx3d.push({ type: 'ring', mesh, maxR: maxR * S, life: duration, maxLife: duration });
    if (maxR >= 120) {
      this.spawnEnergyDome3D(x, y, maxR * 0.72, colorHex, duration * 0.9);
      this.spawnParticleBurst3D(x, y, colorHex, 14, 16);
    }
  }

  spawnSlashArc3D(x, y, angle, radius, colorHex, duration = 0.28) {
    this.trimVfxBudget();
    const mesh = createGlslSlashMesh(radius * S, colorHex);
    mesh.rotation.z = angle;
    mesh.position.set(x * S, 2.1, y * S);
    this.dynamicGroup.add(mesh);
    this.vfx3d.push({ type: 'shader', mesh, scaleGrow: 0.45, life: duration, maxLife: duration });
  }

  spawnSwordRain3D(cx, cy, radius, colorHex, count = 12) {
    this.spawnRuneCircle3D(cx, cy, radius, colorHex, 1.15);
    this.spawnRing3D(cx, cy, radius, colorHex, 0.85);
    this.triggerShake(1.1, 0.24);
    const n = Math.min(count, 12);
    for (let i = 0; i < n; i++) {
      this.trimVfxBudget();
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.35;
      const distR = Math.random() * radius * 0.82;
      const sx = (cx + Math.cos(ang) * distR) * S;
      const sz = (cy + Math.sin(ang) * distR) * S;
      const sword = createGlowingSwordMesh(colorHex);
      sword.position.set(sx, 20 + Math.random() * 10, sz);
      this.dynamicGroup.add(sword);
      this.vfx3d.push({
        type: 'falling_sword',
        mesh: sword,
        vy: -42 - Math.random() * 12,
        impactDone: false,
        colorHex,
        life: 0.82,
        maxLife: 0.82,
      });
    }
  }

  spawnBeam3D(x1, y1, x2, y2, colorHex, width = 20, duration = 0.34) {
    this.trimVfxBudget();
    const len = Math.max(1, Math.hypot(x2 - x1, y2 - y1) * S);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const group = createDualBeamGroup(len, width * S, colorHex);
    group.position.set(((x1 + x2) / 2) * S, 2.3, ((y1 + y2) / 2) * S);
    group.rotation.z = Math.PI / 2;
    group.rotation.y = -ang;
    this.dynamicGroup.add(group);
    this.vfx3d.push({ type: 'group_fade', mesh: group, life: duration, maxLife: duration });
    this.spawnParticleBurst3D(x2, y2, colorHex, 10, 11);
  }

  spawnPillar3D(x, y, colorHex, duration = 0.85, radius = 2.0) {
    this.trimVfxBudget();
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.7, radius, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.position.set(x * S, 9, y * S);
    this.dynamicGroup.add(mesh);
    this.vfx3d.push({ type: 'beam', mesh, life: duration, maxLife: duration });
  }

  spawnHitSparks3D(x, y, colorHex = 0xffe082) {
    this.trimVfxBudget();
    const sp = createGlowSprite(colorHex, 5.2, 0.9);
    sp.position.set(x * S, 2.6, y * S);
    this.dynamicGroup.add(sp);
    this.vfx3d.push({ type: 'beam', mesh: sp, life: 0.18, maxLife: 0.18 });
  }

  triggerShake(amp = 0.9, duration = 0.22) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  spawnText(x, y, text, color = '#ffffff') {
    this.floatingTexts.push({ x, y, text, color, offsetY: 0, life: 0.9, maxLife: 0.9 });
  }

  // ==================== UPDATE ====================
  update(dt) {
    if (this.matchOver) {
      this.updateVfx3D(dt);
      return;
    }

    this.time += dt;
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) {
      this.spawnMinionWave();
      this.waveTimer = 18.0;
    }

    for (const h of this.heroes) this.updateHero(h, dt);
    this.updateMinions(dt);
    this.updateMonsters(dt);
    this.updateStructures(dt);
    this.updateProjectiles(dt);
    this.updateVfx3D(dt);

    // 水面流動、遺跡晶石浮動與 FPS 統計
    if (this.waterTex) this.waterTex.offset.y -= dt * 0.25;
    if (this.scenery?.shrineOrb) {
      this.scenery.shrineOrb.rotation.y += dt * 1.2;
      this.scenery.shrineOrb.position.y = 12.6 + Math.sin(this.time * 2.2) * 0.45;
    }
    if (this.scenery?.fountainRings) {
      for (const r of this.scenery.fountainRings) r.rotation.z += dt * 0.9;
    }
    this.fpsFrames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    // 鏡頭平滑跟隨玩家（配合 4400x4400 史詩大地圖的開闊戰術視角 + 終極技/擊殺震動反饋）
    const targetCamX = this.player.x * S;
    const targetCamZ = this.player.y * S + 48;
    this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 8);
    this.camera.position.y = 58;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * Math.min(1, dt * 8);
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const s = this.shakeAmp * (this.shakeTime / 0.25);
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.camera.position.x, 1.8, this.camera.position.z - 48);

    this.cb.onHudUpdate?.({
      time: this.time,
      scores: this.scores,
      player: this.player,
      fps: this.fps,
    });
  }

  updateHero(h, dt) {
    if (h.mesh.mixer) h.mesh.mixer.update(dt);

    if (!h.alive) {
      if (h.mesh.animCtrl) {
        h.mesh.animCtrl.playState('death');
      } else {
        h.deathAnim = Math.min(1, h.deathAnim + dt * 2.4);
        h.mesh.body.rotation.x = -h.deathAnim * (Math.PI / 2);
        h.mesh.body.position.y = -h.deathAnim * 0.8;
        if (h.deathAnim >= 1) h.mesh.group.visible = false;
      }
      h.respawnTimer -= dt;
      if (h.respawnTimer <= 0) {
        const base = BASES[h.team];
        h.x = base.x + (Math.random() - 0.5) * 60;
        h.y = base.y + (Math.random() - 0.5) * 60;
        h.hp = h.maxHp;
        h.shield = 0;
        h.alive = true;
        h.deathAnim = 0;
        h.mesh.body.rotation.x = 0;
        h.mesh.group.visible = true;
        h.mesh.animCtrl?.playState('idle', true);
        h.wpIndex = h.team === 'blue' ? 0 : LANE_WAYPOINTS[h.lane].length - 1;
        this.spawnRing3D(h.x, h.y, 70, 0x5fc5ff, 0.5);
      }
      return;
    }

    h.mesh.group.visible = true;
    // 平滑追蹤白條扣血殘影（商用 MOBA 打擊回饋）
    if (h.displayHp === undefined || h.displayHp < h.hp) h.displayHp = h.hp;
    else h.displayHp = Math.max(h.hp, h.displayHp - h.maxHp * 0.55 * dt);
    h.atkTimer = Math.max(0, h.atkTimer - dt);
    h.swingAnim = Math.max(0, h.swingAnim - dt * 4.5);
    h.castAnim = Math.max(0, h.castAnim - dt * 3.0);
    for (let i = 0; i < 3; i++) h.skillCds[i] = Math.max(0, h.skillCds[i] - dt);
    h.healCd = Math.max(0, (h.healCd || 0) - dt);
    h.speedBoostTimer = Math.max(0, (h.speedBoostTimer || 0) - dt);
    h.slowTimer = Math.max(0, h.slowTimer - dt);
    h.stunTimer = Math.max(0, h.stunTimer - dt);

    // 處理星界回城引導（移動或受擊會自動中斷）
    if (h.recallTimer > 0) {
      if (h.isPlayer && Math.hypot(this.input.dx, this.input.dy) > 0.12) {
        h.recallTimer = 0;
        this.spawnText(h.x, h.y, '移動打斷回城', '#9db0c4');
      } else {
        h.recallTimer -= dt;
        if (h.recallTimer <= 0) {
          h.recallTimer = 0;
          const home = BASES[h.team];
          h.x = home.x;
          h.y = home.y;
          h.hp = h.maxHp;
          this.spawnRing3D(h.x, h.y, 100, 0x5fc5ff, 0.7);
          this.spawnText(h.x, h.y, '已返回溫泉！', '#5fc5ff');
        }
      }
    }

    if (h.dragonBuffTimer > 0) {
      h.dragonBuffTimer -= dt;
      if (h.dragonBuffTimer <= 0) this.recalcHeroStats(h);
    }

    // 溫泉回血
    const myBase = BASES[h.team];
    if (dist(h, myBase) < myBase.fountainRadius) {
      h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.2 * dt);
    }

    let moved = false;
    if (h.stunTimer <= 0) {
      const boostMult = (h.speedBoostTimer || 0) > 0 ? 1.25 : 1;
      const effSpeed = h.speed * (h.slowTimer > 0 ? 0.55 : 1) * boostMult;
      if (h.isPlayer) {
        const mag = Math.hypot(this.input.dx, this.input.dy);
        if (mag > 0.08) {
          const nx = this.input.dx / Math.max(1, mag);
          const ny = this.input.dy / Math.max(1, mag);
          h.x = clamp(h.x + nx * effSpeed * dt, 30, MAP_SIZE - 30);
          h.y = clamp(h.y + ny * effSpeed * dt, 30, MAP_SIZE - 30);
          h.angle = Math.atan2(ny, nx);
          moved = true;
        }
      } else {
        moved = this.updateAiHero(h, effSpeed, dt);
      }
    }

    // 更新 3D 真人比例模型位置與骨骼動畫（優先使用 GLB AnimationMixer，否則程式骨架）
    h.mesh.group.position.set(h.x * S, 0, h.y * S);
    h.mesh.group.rotation.y = -h.angle + Math.PI / 2;
    if (h.mesh.animCtrl) {
      if (h.castAnim > 0.35) h.mesh.animCtrl.playState('cast');
      else if (h.swingAnim > 0.35) h.mesh.animCtrl.playState('attack');
      else if (moved) h.mesh.animCtrl.playState('run');
      else h.mesh.animCtrl.playState('idle');
    } else {
      if (moved) {
        h.walkPhase += dt * 11;
        const swing = Math.sin(h.walkPhase) * 0.55;
        h.mesh.legL.rotation.x = swing;
        h.mesh.legR.rotation.x = -swing;
        h.mesh.armL.rotation.x = -swing * 0.6;
        h.mesh.cape.rotation.x = 0.25 + Math.abs(swing) * 0.35;
        h.mesh.body.position.y = Math.abs(Math.sin(h.walkPhase)) * 0.22;
      } else {
        h.mesh.legL.rotation.x *= 0.82;
        h.mesh.legR.rotation.x *= 0.82;
        h.mesh.armL.rotation.x *= 0.82;
        h.mesh.cape.rotation.x = 0.14 + Math.sin(this.time * 2.5) * 0.04;
        h.mesh.body.position.y = Math.sin(this.time * 3) * 0.06;
      }
      if (h.castAnim > 0) {
        const lift = Math.sin(h.castAnim * Math.PI);
        h.mesh.armR.rotation.x = -2.2 * lift;
        h.mesh.armL.rotation.x = -1.6 * lift;
      } else {
        h.mesh.weaponPivot.rotation.x = h.swingAnim > 0 ? -Math.sin(h.swingAnim * Math.PI) * 1.45 : 0;
      }
    }
  }

  updateAiHero(h, effSpeed, dt) {
    const myBase = BASES[h.team];
    if (h.hp < h.maxHp * 0.28) {
      const ang = Math.atan2(myBase.y - h.y, myBase.x - h.x);
      h.x = clamp(h.x + Math.cos(ang) * effSpeed * dt, 30, MAP_SIZE - 30);
      h.y = clamp(h.y + Math.sin(ang) * effSpeed * dt, 30, MAP_SIZE - 30);
      h.angle = ang;
      return true;
    }

    const target = this.findNearestEnemy(h, 460);
    if (target) {
      const d = dist(h, target);
      h.angle = Math.atan2(target.y - h.y, target.x - h.x);
      for (let i = 2; i >= 0; i--) {
        const sk = h.hero.skills[i];
        const skRange = sk.range > 0 ? sk.range : sk.radius;
        if (h.skillCds[i] <= 0 && (sk.type === 'buff' ? h.hp < h.maxHp * 0.75 : d <= skRange + 30)) {
          this.castSkill(h, i);
          break;
        }
      }
      if (d <= h.range + target.radius) {
        this.performBasicAttack(h, target);
        return false;
      }
      h.x = clamp(h.x + Math.cos(h.angle) * effSpeed * dt, 30, MAP_SIZE - 30);
      h.y = clamp(h.y + Math.sin(h.angle) * effSpeed * dt, 30, MAP_SIZE - 30);
      return true;
    }

    const wps = LANE_WAYPOINTS[h.lane];
    const wp = wps[h.wpIndex];
    if (wp) {
      if (dist(h, wp) < 65) {
        if (h.team === 'blue' && h.wpIndex < wps.length - 1) h.wpIndex++;
        else if (h.team === 'red' && h.wpIndex > 0) h.wpIndex--;
      } else {
        const ang = Math.atan2(wp.y - h.y, wp.x - h.x);
        h.x = clamp(h.x + Math.cos(ang) * effSpeed * dt, 30, MAP_SIZE - 30);
        h.y = clamp(h.y + Math.sin(ang) * effSpeed * dt, 30, MAP_SIZE - 30);
        h.angle = ang;
        return true;
      }
    }
    return false;
  }

  // ==================== COMBAT & SKILLS ====================
  findNearestEnemy(unit, maxRange, preferHero = true) {
    let best = null;
    let bestScore = Infinity;
    const consider = (e, bonus = 0) => {
      if (!e.alive || e.team === unit.team) return;
      const d = dist(unit, e);
      if (d <= maxRange + e.radius) {
        const score = d - bonus;
        if (score < bestScore) {
          bestScore = score;
          best = e;
        }
      }
    };
    for (const h of this.heroes) consider(h, preferHero ? 90 : 0);
    for (const m of this.minions) consider(m, 0);
    for (const mon of this.monsters) consider(mon, unit.isPlayer ? 20 : -80);
    for (const s of this.structures) consider(s, -30);
    return best;
  }

  performBasicAttack(attacker, explicitTarget = null) {
    if (attacker.atkTimer > 0) return;
    const target = explicitTarget || this.findNearestEnemy(attacker, attacker.range + 50);
    if (!target) return;

    attacker.atkTimer = attacker.atkCd;
    if (attacker.type === 'hero') attacker.swingAnim = 1;
    attacker.angle = Math.atan2(target.y - attacker.y, target.x - attacker.x);
    if (attacker.isPlayer) audio.playAttack();

    if (attacker.range > 160) {
      this.spawnProjectile(attacker, attacker.angle, 700, 10, attacker.atk, attacker.hero ? attacker.hero.accent : '#fde68a', 0.72, false);
    } else {
      this.spawnSlashArc3D(attacker.x, attacker.y, attacker.angle, attacker.range * 0.9, attacker.hero ? new THREE.Color(attacker.hero.accent).getHex() : 0xffffff, 0.2);
      this.spawnRing3D(target.x, target.y, 35, attacker.hero ? attacker.hero.accent : 0xffffff, 0.22);
      this.applyDamage(attacker, target, attacker.atk);
    }
  }

  castSkill(caster, idx, aimDir = null) {
    const sk = caster.hero.skills[idx];
    if (!sk || caster.skillCds[idx] > 0) return;

    caster.skillCds[idx] = sk.cd * (1 - caster.cdr);
    caster.swingAnim = 1;
    caster.castAnim = 1;
    if (caster.isPlayer) audio.playSkill(sk.type);

    const target = this.findNearestEnemy(caster, Math.max(sk.range || 0, sk.radius || 0) + 120);
    if (aimDir) {
      caster.angle = Math.atan2(aimDir.dy, aimDir.dx);
    } else if (target) {
      caster.angle = Math.atan2(target.y - caster.y, target.x - caster.x);
    }

    const scaleDmg = Math.round((sk.dmg || 0) * caster.skillPower);
    const colHex = new THREE.Color(sk.color).getHex();
    // 技能起手法環反饋
    this.spawnRing3D(caster.x, caster.y, 44, colHex, 0.26);

    if (sk.type === 'projectile') {
      this.spawnSlashArc3D(caster.x, caster.y, caster.angle, 85, colHex, 0.26);
      this.spawnProjectile(caster, caster.angle, sk.speed || 700, sk.radius || 22, scaleDmg, sk.color, (sk.range || 450) / (sk.speed || 700), true, sk.slow, sk.stun, true);
    } else if (sk.type === 'aoe') {
      let tx, ty;
      if (aimDir) {
        const d = (sk.range || 360) * clamp(aimDir.ratio || 0.7, 0.2, 1);
        tx = caster.x + Math.cos(caster.angle) * d;
        ty = caster.y + Math.sin(caster.angle) * d;
      } else {
        tx = target ? target.x : caster.x + Math.cos(caster.angle) * (sk.range * 0.7);
        ty = target ? target.y : caster.y + Math.sin(caster.angle) * (sk.range * 0.7);
      }
      if (caster.hero.id === 'lingchen' && idx === 2) {
        // 萬劍歸宗專屬 3D 飛劍劍雨法陣
        this.spawnSwordRain3D(tx, ty, sk.radius, colHex, 12);
      } else {
        this.spawnRing3D(tx, ty, sk.radius, colHex, 0.65);
        this.spawnSwordRain3D(tx, ty, sk.radius * 0.75, colHex, 6);
      }
      this.damageInRadius(caster, tx, ty, sk.radius, scaleDmg, sk.slow, sk.stun);
    } else if (sk.type === 'nova') {
      this.spawnRing3D(caster.x, caster.y, sk.radius, colHex, 0.55);
      this.spawnSlashArc3D(caster.x, caster.y, caster.angle, sk.radius, colHex, 0.35);
      if (scaleDmg > 0) this.damageInRadius(caster, caster.x, caster.y, sk.radius, scaleDmg, sk.slow, sk.stun);
      if (sk.heal) this.healTeamInRadius(caster, sk.radius, sk.heal);
      if (sk.shield) caster.shield += sk.shield;
    } else if (sk.type === 'dash' || sk.type === 'blink_strike') {
      const sx = caster.x;
      const sy = caster.y;
      let dx = caster.x + Math.cos(caster.angle) * sk.range;
      let dy = caster.y + Math.sin(caster.angle) * sk.range;
      if (!aimDir && sk.type === 'blink_strike' && target && dist(caster, target) <= sk.range + 60) {
        dx = target.x - Math.cos(caster.angle) * 28;
        dy = target.y - Math.sin(caster.angle) * 28;
      }
      caster.x = clamp(dx, 30, MAP_SIZE - 30);
      caster.y = clamp(dy, 30, MAP_SIZE - 30);
      this.spawnBeam3D(sx, sy, caster.x, caster.y, colHex, 20, 0.32);
      this.spawnSlashArc3D(caster.x, caster.y, caster.angle, sk.radius * 1.15, colHex, 0.32);
      this.spawnRing3D(caster.x, caster.y, sk.radius, colHex, 0.38);
      this.damageInRadius(caster, caster.x, caster.y, sk.radius, scaleDmg, sk.slow, sk.stun);
    } else if (sk.type === 'beam') {
      const ex = caster.x + Math.cos(caster.angle) * sk.range;
      const ey = caster.y + Math.sin(caster.angle) * sk.range;
      this.spawnBeam3D(caster.x, caster.y, ex, ey, colHex, sk.radius, 0.42);
      this.spawnRing3D(ex, ey, sk.radius * 1.6, colHex, 0.35);
      this.damageAlongLine(caster, caster.x, caster.y, ex, ey, sk.radius, scaleDmg, sk.slow, sk.stun);
    } else if (sk.type === 'buff') {
      this.spawnRing3D(caster.x, caster.y, sk.radius || 130, colHex, 0.55);
      if (sk.heal) this.healTeamInRadius(caster, sk.radius || 140, sk.heal);
      if (sk.shield) {
        caster.shield += sk.shield;
        this.spawnText(caster.x, caster.y, `+${sk.shield} 護盾`, '#93c5fd');
      }
    }
  }

  spawnProjectile(owner, angle, speed, radius, dmg, color, life, pierce, slow = 0, stun = 0, isCrescent = false) {
    let mesh;
    if (isCrescent) {
      // 月牙劍氣 / 能量刃波 3D 網格
      const grp = new THREE.Group();
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(1.4, radius * S * 0.9), 0.28, 8, 18, Math.PI * 0.9),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      arc.rotation.x = Math.PI / 2;
      arc.rotation.z = -Math.PI * 0.45;
      const glow = createGlowSprite(new THREE.Color(color).getHex(), 5.5, 0.65);
      grp.add(arc, glow);
      grp.rotation.y = -angle + Math.PI / 2;
      mesh = grp;
    } else {
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.65, radius * S * 0.5), 10, 10),
        new THREE.MeshBasicMaterial({ color })
      );
    }
    mesh.position.set(owner.x * S, 2.2, owner.y * S);
    this.dynamicGroup.add(mesh);

    this.projectiles.push({
      owner,
      team: owner.team,
      x: owner.x,
      y: owner.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      dmg,
      life,
      pierce,
      hitSet: new Set(),
      slow,
      stun,
      mesh,
    });
  }

  healTeamInRadius(caster, radius, amount) {
    for (const h of this.heroes) {
      if (h.alive && h.team === caster.team && dist(caster, h) <= radius) {
        h.hp = Math.min(h.maxHp, h.hp + amount);
        this.spawnText(h.x, h.y, `+${amount}`, '#4ade80');
      }
    }
  }

  damageInRadius(attacker, cx, cy, radius, dmg, slow = 0, stun = 0) {
    const check = (u) => {
      if (!u.alive || u.team === attacker.team) return;
      if (Math.hypot(u.x - cx, u.y - cy) <= radius + u.radius) {
        this.applyDamage(attacker, u, dmg);
        if (slow && u.type === 'hero') u.slowTimer = Math.max(u.slowTimer, slow);
        if (stun && u.type === 'hero') u.stunTimer = Math.max(u.stunTimer, stun);
      }
    };
    this.heroes.forEach(check);
    this.minions.forEach(check);
    this.monsters.forEach(check);
    this.structures.forEach(check);
  }

  damageAlongLine(attacker, x1, y1, x2, y2, width, dmg, slow = 0, stun = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const check = (u) => {
      if (!u.alive || u.team === attacker.team) return;
      const t = clamp(((u.x - x1) * dx + (u.y - y1) * dy) / lenSq, 0, 1);
      if (Math.hypot(u.x - (x1 + t * dx), u.y - (y1 + t * dy)) <= width + u.radius) {
        this.applyDamage(attacker, u, dmg);
        if (slow && u.type === 'hero') u.slowTimer = Math.max(u.slowTimer, slow);
        if (stun && u.type === 'hero') u.stunTimer = Math.max(u.stunTimer, stun);
      }
    };
    this.heroes.forEach(check);
    this.minions.forEach(check);
    this.monsters.forEach(check);
    this.structures.forEach(check);
  }

  applyDamage(attacker, target, rawDmg) {
    if (!target.alive) return;
    let dmg = Math.max(1, Math.round(rawDmg));

    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, dmg);
      target.shield -= absorbed;
      dmg -= absorbed;
    }

    target.hp -= dmg;
    if (attacker.type === 'hero' && attacker.lifesteal > 0) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(dmg * attacker.lifesteal));
    }

    if (attacker.isPlayer || target.isPlayer) {
      this.spawnText(target.x, target.y, `-${dmg}`, target.isPlayer ? '#f87171' : '#fde047');
      this.spawnHitSparks3D(target.x, target.y, target.isPlayer ? 0xf87171 : 0xffe082);
      if (attacker.isPlayer) audio.playHit();
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      this.handleDeath(attacker, target);
    }
  }

  handleDeath(killer, victim) {
    this.spawnRing3D(victim.x, victim.y, 70, victim.team === 'blue' ? 0x60a5fa : 0xf87171, 0.5);

    if (victim.type === 'hero') {
      victim.deaths++;
      victim.respawnTimer = 6 + victim.level * 0.7;
      this.scores[victim.team === 'blue' ? 'red' : 'blue']++;
      if (killer.type === 'hero') {
        killer.kills++;
        this.grantReward(killer, 260, 170);
        if (killer.isPlayer) {
          audio.playKill();
          this.triggerShake(1.6, 0.28);
        }
        this.cb.onKillBanner?.(`${killer.hero.name} 擊殺了 ${victim.hero.name}！`);
      }
    } else if (victim.type === 'minion') {
      this.dynamicGroup.remove(victim.mesh);
      if (killer.type === 'hero') this.grantReward(killer, 45, 50);
    } else if (victim.type === 'monster') {
      victim.mesh.group.visible = false;
      victim.respawnTimer = victim.isDragon ? 45 : 28;
      if (killer.type === 'hero') {
        if (victim.isDragon) {
          audio.playKill();
          this.cb.onKillBanner?.(`🐉 ${killer.hero.name} 擊殺了星界巨龍！全隊獲得龍魂強化！`);
          for (const h of this.heroes) {
            if (h.team === killer.team) {
              h.dragonBuffTimer = 45;
              this.recalcHeroStats(h);
              this.grantReward(h, 350, 260);
            }
          }
        } else {
          this.grantReward(killer, 140, 130);
          this.spawnText(killer.x, killer.y, '+140 金幣 (野怪)', '#fbbf24');
        }
      }
    } else if (victim.type === 'tower') {
      this.dynamicGroup.remove(victim.mesh.group);
      if (killer.type === 'hero') this.grantReward(killer, 320, 220);
      this.cb.onKillBanner?.(`${victim.team === 'blue' ? '藍方' : '紅方'}防禦塔已被摧毀！`);
    } else if (victim.type === 'nexus') {
      this.dynamicGroup.remove(victim.mesh.group);
      this.matchOver = true;
      audio.playKill();
      this.cb.onMatchEnd?.(victim.team === 'red', this.player, this.scores, this.time);
    }
  }

  grantReward(hero, gold, xp) {
    hero.gold += gold;
    hero.xp += xp;
    const needed = hero.level * 140;
    if (hero.xp >= needed && hero.level < 15) {
      hero.xp -= needed;
      hero.level++;
      this.recalcHeroStats(hero);
      if (hero.isPlayer) audio.playLevelUp();
      this.spawnRing3D(hero.x, hero.y, 95, 0xf5c451, 0.65);
      this.spawnPillar3D(hero.x, hero.y, 0xf5c451, 0.9, 2.2);
      this.spawnText(hero.x, hero.y, `LEVEL UP! Lv.${hero.level}`, '#f5c451');
    }
  }

  // ==================== MINIONS, MONSTERS, TOWERS ====================
  spawnMinionWave() {
    for (const lane of ['top', 'mid', 'bot']) {
      for (const team of ['blue', 'red']) {
        const wps = LANE_WAYPOINTS[lane];
        const start = team === 'blue' ? wps[0] : wps[wps.length - 1];
        for (let i = 0; i < 3; i++) {
          const isRanged = i === 2;
          const x = start.x + (Math.random() - 0.5) * 44;
          const y = start.y + (Math.random() - 0.5) * 44;
          const mesh = buildArmoredMinionModel(team);
          mesh.position.set(x * S, 0, y * S);
          this.dynamicGroup.add(mesh);

          this.minions.push({
            type: 'minion',
            team,
            lane,
            x,
            y,
            radius: 14,
            hp: isRanged ? 220 : 320,
            maxHp: isRanged ? 220 : 320,
            shield: 0,
            atk: isRanged ? 24 : 18,
            range: isRanged ? 185 : 55,
            speed: 155,
            atkCd: 1.0,
            atkTimer: 0,
            wpIndex: team === 'blue' ? 1 : wps.length - 2,
            alive: true,
            mesh,
          });
        }
      }
    }
  }

  updateMinions(dt) {
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      if (!m.alive) {
        this.minions.splice(i, 1);
        continue;
      }
      m.atkTimer = Math.max(0, m.atkTimer - dt);
      const target = this.findNearestEnemy(m, 230, false);
      if (target) {
        const d = dist(m, target);
        if (d <= m.range + target.radius) {
          this.performBasicAttack(m, target);
        } else {
          const ang = Math.atan2(target.y - m.y, target.x - m.x);
          m.x += Math.cos(ang) * m.speed * dt;
          m.y += Math.sin(ang) * m.speed * dt;
        }
      } else {
        const wps = LANE_WAYPOINTS[m.lane];
        const wp = wps[m.wpIndex];
        if (wp) {
          if (dist(m, wp) < 40) {
            if (m.team === 'blue' && m.wpIndex < wps.length - 1) m.wpIndex++;
            else if (m.team === 'red' && m.wpIndex > 0) m.wpIndex--;
          } else {
            const ang = Math.atan2(wp.y - m.y, wp.x - m.x);
            m.x += Math.cos(ang) * m.speed * dt;
            m.y += Math.sin(ang) * m.speed * dt;
          }
        }
      }
      if (m.mesh.userData?.mixer) m.mesh.userData.mixer.update(dt);
      const angMoved = Math.atan2(m.y - (m.prevY ?? m.y), m.x - (m.prevX ?? m.x));
      if (Math.hypot(m.x - (m.prevX ?? m.x), m.y - (m.prevY ?? m.y)) > 0.2) {
        m.mesh.rotation.y = -angMoved + Math.PI / 2;
        if (m.mesh.userData?.animCtrl) {
          m.mesh.userData.animCtrl.playState('run');
        } else if (m.mesh.userData?.legL) {
          const sw = Math.sin(this.time * 12 + i) * 0.45;
          m.mesh.userData.legL.rotation.x = sw;
          m.mesh.userData.legR.rotation.x = -sw;
        }
      } else if (m.mesh.userData?.animCtrl) {
        m.mesh.userData.animCtrl.playState(m.atkTimer > 0.5 ? 'attack' : 'idle');
      }
      m.prevX = m.x;
      m.prevY = m.y;
      m.mesh.position.set(m.x * S, 0, m.y * S);
    }
  }

  updateMonsters(dt) {
    for (const mon of this.monsters) {
      if (!mon.alive) {
        mon.respawnTimer -= dt;
        if (mon.respawnTimer <= 0) {
          mon.alive = true;
          mon.hp = mon.maxHp;
          mon.mesh.group.visible = true;
        }
        continue;
      }
      if (mon.mesh.mixer) {
        mon.mesh.mixer.update(dt);
      } else {
        mon.mesh.body.rotation.y += dt * (mon.isDragon ? 0.9 : 1.4);
      }
      mon.atkTimer = Math.max(0, mon.atkTimer - dt);

      // 若被攻擊或附近有英雄靠近則反擊
      if (mon.hp < mon.maxHp) {
        const nearHero = this.heroes.find((h) => h.alive && dist(mon, h) <= mon.range + 40);
        if (nearHero && mon.atkTimer <= 0) {
          mon.atkTimer = mon.atkCd;
          mon.mesh.animCtrl?.playState('attack', true);
          this.spawnBeam3D(mon.x, mon.y, nearHero.x, nearHero.y, mon.isDragon ? 0xa855f7 : 0xf59e0b, 10, 0.22);
          this.applyDamage(mon, nearHero, mon.atk);
        }
      }
    }
  }

  updateStructures(dt) {
    for (const s of this.structures) {
      if (!s.alive) continue;
      s.mesh.crystal.rotation.y += dt * 1.4;
      s.cdTimer = Math.max(0, s.cdTimer - dt);
      if (s.cdTimer <= 0) {
        const target = this.findNearestEnemy(s, s.range, false);
        if (target) {
          s.cdTimer = s.atkCd;
          this.spawnBeam3D(s.x, s.y, target.x, target.y, s.team === 'blue' ? 0x60a5fa : 0xf87171, 12, 0.24);
          this.applyDamage(s, target, s.atk);
        }
      }
    }
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.mesh.position.set(p.x * S, 2.2, p.y * S);

      if (p.life <= 0) {
        this.dynamicGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      let hit = false;
      const targets = [...this.heroes, ...this.minions, ...this.monsters, ...this.structures];
      for (const u of targets) {
        if (!u.alive || u.team === p.team) continue;
        if (p.hitSet && p.hitSet.has(u)) continue;
        if (Math.hypot(u.x - p.x, u.y - p.y) <= p.radius + u.radius) {
          this.applyDamage(p.owner, u, p.dmg);
          if (p.slow && u.type === 'hero') u.slowTimer = Math.max(u.slowTimer, p.slow);
          if (p.stun && u.type === 'hero') u.stunTimer = Math.max(u.stunTimer, p.stun);
          if (p.pierce) p.hitSet.add(u);
          else {
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        this.dynamicGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateVfx3D(dt) {
    for (let i = this.vfx3d.length - 1; i >= 0; i--) {
      const v = this.vfx3d[i];
      v.life -= dt;
      const t = 1 - Math.max(0, v.life / v.maxLife);
      if (v.type === 'ring') {
        const s = 0.5 + v.maxR * t;
        v.mesh.scale.set(s, s, 1);
        v.mesh.material.opacity = 1 - t;
      } else if (v.type === 'shader') {
        if (v.mesh.material?.uniforms?.uProgress) v.mesh.material.uniforms.uProgress.value = t;
        if (v.scaleGrow) v.mesh.scale.setScalar(1 + t * v.scaleGrow);
      } else if (v.type === 'rune') {
        v.mesh.rotation.z += dt * 1.4;
        v.mesh.material.opacity = t < 0.2 ? t / 0.2 : (1 - t) / 0.8;
      } else if (v.type === 'spark') {
        v.mesh.position.x += v.vx * dt;
        v.mesh.position.y = Math.max(0.2, v.mesh.position.y + v.vy * dt);
        v.mesh.position.z += v.vz * dt;
        v.vy -= 26 * dt;
        v.mesh.material.opacity = 1 - t;
      } else if (v.type === 'group_fade') {
        v.mesh.traverse((o) => {
          if (o.material) o.material.opacity = (1 - t) * 0.9;
        });
      } else if (v.type === 'beam' || v.type === 'slash') {
        v.mesh.material.opacity = 1 - t;
        if (v.type === 'slash') v.mesh.scale.setScalar(1 + t * 0.35);
      } else if (v.type === 'falling_sword') {
        v.mesh.position.y = Math.max(1.8, v.mesh.position.y + v.vy * dt);
        if (!v.impactDone && v.mesh.position.y <= 2.0) {
          v.impactDone = true;
          this.spawnHitSparks3D(v.mesh.position.x / S, v.mesh.position.z / S, v.colorHex || 0x38bdf8);
        }
        const fade = v.life < 0.25 ? v.life / 0.25 : 0.95;
        v.mesh.traverse((o) => {
          if (o.material) o.material.opacity = fade;
        });
      }
      if (v.life <= 0) {
        this.dynamicGroup.remove(v.mesh);
        this.vfx3d.splice(i, 1);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.offsetY += 42 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  // ==================== RENDER ====================
  projectToScreen(x, y, height = 5.5) {
    const v = new THREE.Vector3(x * S, height, y * S);
    v.project(this.camera);
    if (v.z > 1) return null;
    return {
      sx: (v.x * 0.5 + 0.5) * this.overlay.width,
      sy: (-v.y * 0.5 + 0.5) * this.overlay.height,
    };
  }

  render() {
    if (this.useBloom && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.renderOverlay();
    this.renderMinimap();
  }

  renderOverlay() {
    const ctx = this.octx;
    ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);

    // 商用 MOBA 精緻分段血條繪製器（漸層光澤 + 扣血白條殘影 + 護盾 + 250HP 刻度 + 金屬外框）
    const drawCommercialBar = (sx, sy, w, h, hp, maxHp, displayHp, cTop, cBot, shield = 0, tickStep = 250, goldBorder = false) => {
      const x = Math.round(sx - w / 2);
      const y = Math.round(sy);
      const ratio = clamp(hp / Math.max(1, maxHp), 0, 1);
      const trailRatio = clamp((displayHp ?? hp) / Math.max(1, maxHp), ratio, 1);
      const shRatio = clamp(shield / Math.max(1, maxHp), 0, 1);

      // 深色底槽與陰影
      ctx.fillStyle = 'rgba(5, 10, 18, 0.88)';
      ctx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);

      // 扣血延遲白金殘影條
      if (trailRatio > ratio + 0.005) {
        ctx.fillStyle = '#fff5d6';
        ctx.fillRect(x, y, w * trailRatio, h);
      }

      // 主血條垂直漸層＋頂部高光
      if (ratio > 0) {
        const grad = ctx.createLinearGradient(x, y, x, y + h);
        grad.addColorStop(0, cTop);
        grad.addColorStop(1, cBot);
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w * ratio, h);

        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x, y, w * ratio, Math.max(1.5, h * 0.28));
      }

      // 護盾亮白藍條
      if (shRatio > 0) {
        const shW = Math.min(w, w * shRatio);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
        ctx.fillRect(x + Math.min(w - shW, w * ratio), y, shW, h);
      }

      // 250 HP 細刻度 / 1000 HP 粗刻度（經典傳說對決／英雄聯盟血量辨識標準）
      if (tickStep > 0 && maxHp > tickStep) {
        for (let v = tickStep; v < maxHp; v += tickStep) {
          const tx = x + (v / maxHp) * w;
          const isMajor = v % (tickStep * 4) === 0;
          ctx.fillStyle = isMajor ? 'rgba(5, 10, 18, 0.85)' : 'rgba(5, 10, 18, 0.48)';
          ctx.fillRect(tx, y, isMajor ? 1.6 : 1, isMajor ? h : h * 0.68);
        }
      }

      // 金屬描邊外框
      ctx.strokeStyle = goldBorder ? 'rgba(201, 170, 114, 0.92)' : 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = goldBorder ? 1.4 : 1;
      ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    };

    // 1. 小兵纖細血條（方便尾兵補刀）
    for (const m of this.minions) {
      if (!m.alive) continue;
      const p = this.projectToScreen(m.x, m.y, 4.1);
      if (!p) continue;
      drawCommercialBar(
        p.sx, p.sy, 30, 3.5, m.hp, m.maxHp, m.hp,
        m.team === 'blue' ? '#60a5fa' : '#f87171',
        m.team === 'blue' ? '#2563eb' : '#b91c1c',
        0, 0, false
      );
    }

    // 2. 防禦塔／主堡裝甲血條
    for (const s of this.structures) {
      if (!s.alive) continue;
      const p = this.projectToScreen(s.x, s.y, s.type === 'nexus' ? 13.5 : 12);
      if (!p) continue;
      const isN = s.type === 'nexus';
      drawCommercialBar(
        p.sx, p.sy, isN ? 96 : 68, isN ? 8 : 6.5, s.hp, s.maxHp, s.hp,
        s.team === 'blue' ? '#7dd3fc' : '#fca5a5',
        s.team === 'blue' ? '#0284c7' : '#dc2626',
        0, 500, true
      );
    }

    // 3. 野怪／星界巨龍／虛空霸主史詩血條
    for (const mon of this.monsters) {
      if (!mon.alive) continue;
      const p = this.projectToScreen(mon.x, mon.y, mon.isDragon ? 11.5 : 6.4);
      if (!p) continue;
      if (mon.isDragon) {
        const isBaron = mon.id === 'baron';
        drawCommercialBar(
          p.sx, p.sy, 118, 10, mon.hp, mon.maxHp, mon.hp,
          isBaron ? '#e879f9' : '#67e8f9',
          isBaron ? '#7e22ce' : '#0284c7',
          0, 500, true
        );
        ctx.font = '800 12px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 3;
        ctx.strokeText(mon.name, p.sx, p.sy - 6);
        ctx.fillStyle = isBaron ? '#f0abfc' : '#7dd3fc';
        ctx.fillText(mon.name, p.sx, p.sy - 6);
      } else {
        drawCommercialBar(p.sx, p.sy, 52, 5.5, mon.hp, mon.maxHp, mon.hp, '#fcd34d', '#d97706', 0, 250, false);
      }
    }

    // 4. 英雄商用級分段血條 + 能量副條 + 細金等級徽章
    for (const h of this.heroes) {
      if (!h.alive) continue;
      const p = this.projectToScreen(h.x, h.y, 7.2);
      if (!p) continue;
      const bx = p.sx + 9;
      const by = p.sy;
      const bw = 82;
      const bh = 9.5;

      const cTop = h.isPlayer ? '#86efac' : h.team === 'blue' ? '#7dd3fc' : '#fca5a5';
      const cBot = h.isPlayer ? '#16a34a' : h.team === 'blue' ? '#0284c7' : '#dc2626';
      drawCommercialBar(bx, by, bw, bh, h.hp, h.maxHp, h.displayHp, cTop, cBot, h.shield, 250, true);

      // 血條下方細能量／經驗副條
      const xpRatio = clamp(h.xp / Math.max(1, h.level * 140), 0, 1);
      ctx.fillStyle = 'rgba(5, 10, 18, 0.85)';
      ctx.fillRect(bx - bw / 2 - 1, by + bh + 1.5, bw + 2, 3.2);
      ctx.fillStyle = h.dragonBuffTimer > 0 ? '#f5c451' : '#38bdf8';
      ctx.fillRect(bx - bw / 2, by + bh + 2, bw * (h.isPlayer ? xpRatio : 0.72), 2.2);

      // 左側立體細金等級徽章
      const lx = bx - bw / 2 - 11;
      const ly = by + bh / 2 + 1;
      const lg = ctx.createRadialGradient(lx - 2, ly - 3, 1, lx, ly, 11);
      lg.addColorStop(0, '#27445d');
      lg.addColorStop(1, '#09111e');
      ctx.fillStyle = lg;
      ctx.strokeStyle = h.isPlayer ? '#f5c451' : '#c9aa72';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(lx, ly, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 10.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff7e0';
      ctx.fillText(String(h.level), lx, ly + 3.8);

      // 英雄名稱（黑邊描字確保任何背景都清晰）
      ctx.font = '800 11.5px "Microsoft JhengHei", sans-serif';
      ctx.strokeStyle = 'rgba(4, 8, 16, 0.92)';
      ctx.lineWidth = 3;
      ctx.strokeText(h.hero.name, bx, by - 5.5);
      ctx.fillStyle = h.isPlayer ? '#fff7e0' : h.team === 'blue' ? '#bae6fd' : '#fecaca';
      ctx.fillText(h.hero.name, bx, by - 5.5);
    }

    // 浮動傷害/提示文字
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const p = this.projectToScreen(ft.x, ft.y, 7);
      if (!p) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '900 15px sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, p.sx, p.sy - ft.offsetY);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, p.sx, p.sy - ft.offsetY);
      ctx.restore();
    }
  }

  renderMinimap() {
    const m = this.mctx;
    const mw = this.minimap.width;
    const mh = this.minimap.height;
    const sc = mw / MAP_SIZE;

    m.fillStyle = '#09111f';
    m.fillRect(0, 0, mw, mh);

    m.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    m.lineWidth = 4;
    for (const lane of Object.values(LANE_WAYPOINTS)) {
      m.beginPath();
      lane.forEach((pt, idx) => (idx === 0 ? m.moveTo(pt.x * sc, pt.y * sc) : m.lineTo(pt.x * sc, pt.y * sc)));
      m.stroke();
    }

    for (const mon of this.monsters) {
      if (!mon.alive) continue;
      m.fillStyle = mon.isDragon ? '#c084fc' : '#f59e0b';
      m.beginPath();
      m.arc(mon.x * sc, mon.y * sc, mon.isDragon ? 4.5 : 2.8, 0, Math.PI * 2);
      m.fill();
    }

    for (const s of this.structures) {
      if (!s.alive) continue;
      m.fillStyle = s.team === 'blue' ? '#60a5fa' : '#f87171';
      const sz = s.type === 'nexus' ? 6 : 4;
      m.fillRect(s.x * sc - sz / 2, s.y * sc - sz / 2, sz, sz);
    }

    for (const h of this.heroes) {
      if (!h.alive) continue;
      m.fillStyle = h.isPlayer ? '#fde047' : h.team === 'blue' ? '#38bdf8' : '#fb7185';
      m.beginPath();
      m.arc(h.x * sc, h.y * sc, h.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
      m.fill();
    }
  }
}
