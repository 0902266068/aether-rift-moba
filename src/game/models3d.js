import * as THREE from 'three';
import { createMasonryTexture, createTowerPlazaTexture, createSoftGlowTexture } from './textures.js';
import { gltfPipeline } from './gltfLoader.js';

let cachedGlowTex = null;
function getGlowTex() {
  if (!cachedGlowTex) cachedGlowTex = createSoftGlowTexture();
  return cachedGlowTex;
}

export function createGlowSprite(colorHex, scale = 6, opacity = 0.7) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowTex(),
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}

/**
 * 真人比例分件 3D 英雄模型（支援 idle / run / attack / cast / death 完整狀態動畫，以及 glTF/GLB 自動替換）
 */
export function buildRealisticHeroModel(hero, team) {
  const root = new THREE.Group();

  // 細緻腳下陣營選取環（己藍 #5FC5FF / 敵紅 #E9625B）
  const teamCol = team === 'blue' ? 0x5fc5ff : 0xe9625b;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.05, 2.32, 36),
    new THREE.MeshBasicMaterial({ color: teamCol, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.16;
  root.add(ring);

  // 柔和接觸陰影
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.05, 24),
    new THREE.MeshBasicMaterial({ color: 0x050a12, transparent: true, opacity: 0.42 })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.11;
  root.add(shadowDisc);

  const rig = new THREE.Group();
  root.add(rig);

  const isLingchen = hero.id === 'lingchen';
  const isZero = hero.id === 'zero';

  // 四陣營寫實材質色系（禁止塑膠色塊）
  let armorColor = new THREE.Color(hero.color).getHex();
  let clothColor = 0x1e293b;
  let trimColor = 0xc9aa72;

  if (isLingchen) {
    armorColor = 0x172b47; // 深海軍藍護甲
    clothColor = 0xe9f1f7; // 銀白分層仙衣
    trimColor = 0xc9aa72;  // 細金滾邊
  } else if (isZero) {
    armorColor = 0x1d232c; // 黑石墨機甲外套
    clothColor = 0x12161d;
    trimColor = 0xe9625b;  // 紅色細光條
  } else if (hero.faction === 'xianxia') {
    clothColor = 0xe4eef4;
    trimColor = 0x89d6d8;
  } else if (hero.faction === 'cyberpunk') {
    armorColor = 0x202733;
    clothColor = 0x131922;
    trimColor = new THREE.Color(hero.color).getHex();
  } else if (hero.faction === 'fantasy') {
    clothColor = 0x2a1f3d;
    trimColor = 0xc9aa72;
  } else if (hero.faction === 'mecha') {
    armorColor = 0x4b5563;
    clothColor = 0x1f2937;
    trimColor = 0xe09f3e;
  }

  const armorMat = new THREE.MeshStandardMaterial({
    color: armorColor,
    roughness: hero.faction === 'mecha' || isZero ? 0.32 : 0.44,
    metalness: hero.faction === 'mecha' ? 0.78 : 0.46,
  });
  const clothMat = new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.76, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    emissive: isZero || hero.faction === 'cyberpunk' ? trimColor : 0x000000,
    emissiveIntensity: isZero || hero.faction === 'cyberpunk' ? 0.85 : 0,
    roughness: 0.28,
    metalness: 0.76,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe7c6a9, roughness: 0.62 });

  // 雙腿（真人比例：大腿 + 護脛戰靴）
  const makeLeg = (xOff) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 2.35, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.92, 6, 10), clothMat);
    thigh.position.y = -0.58;
    thigh.castShadow = true;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), trimMat);
    knee.position.set(0, -1.08, 0.14);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 1.18, 10), armorMat);
    boot.position.y = -1.68;
    boot.castShadow = true;
    pivot.add(thigh, knee, boot);
    return pivot;
  };
  const legL = makeLeg(-0.4);
  const legR = makeLeg(0.4);
  rig.add(legL, legR);

  // 軀幹 + 腰甲 + 細金胸飾
  const torso = new THREE.Group();
  torso.position.y = 2.42;
  rig.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.54, 1.92, 12), armorMat);
  chest.position.y = 1.0;
  chest.castShadow = true;
  torso.add(chest);

  // 胸甲紋飾條
  const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 1.24), trimMat);
  chestTrim.position.set(0, 1.45, 0.06);
  torso.add(chestTrim);

  // 腰帶與前垂布襬
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.26, 12), trimMat);
  belt.position.y = 0.18;
  const frontTabard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.25, 0.12), clothMat);
  frontTabard.position.set(0, -0.45, 0.44);
  frontTabard.rotation.x = -0.1;
  torso.add(belt, frontTabard);

  // 分層披風／仙衣後襬／零號赤紅圍巾飄帶
  const cape = new THREE.Group();
  cape.position.set(0, 1.75, -0.52);
  torso.add(cape);

  if (isZero) {
    // 零號標誌性赤紅長圍巾（對應概念圖）
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xa62626, roughness: 0.65 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.16, 8, 16), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.12, 0.45);
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.35, 0.09), scarfMat);
    tail1.position.set(-0.18, -1.05, -0.35);
    tail1.rotation.set(0.45, 0, -0.12);
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.65, 0.08), scarfMat);
    tail2.position.set(0.24, -1.18, -0.45);
    tail2.rotation.set(0.55, 0, 0.18);
    cape.add(collar, tail1, tail2);
  } else {
    // 凌辰與其餘英雄三片分層仙衣／披風
    const centerPanel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.45, 0.1), clothMat);
    centerPanel.position.set(0, -1.18, -0.12);
    centerPanel.castShadow = true;
    const trimEdge = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.18, 0.12), trimMat);
    trimEdge.position.set(0, -2.35, -0.12);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.1, 0.09), isLingchen ? armorMat : clothMat);
    sideL.position.set(-0.68, -1.0, -0.04);
    sideL.rotation.z = -0.12;
    const sideR = sideL.clone();
    sideR.position.x = 0.68;
    sideR.rotation.z = 0.12;
    cape.add(centerPanel, trimEdge, sideL, sideR);
  }

  // 雙層肩甲
  const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 8), isLingchen ? clothMat : armorMat);
  pauldronL.scale.set(1.15, 0.72, 1.05);
  pauldronL.position.set(-0.92, 1.82, 0);
  const pauldronRimL = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 6, 14), trimMat);
  pauldronRimL.rotation.x = Math.PI / 2;
  pauldronRimL.position.set(-0.92, 1.72, 0);
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.92;
  const pauldronRimR = pauldronRimL.clone();
  pauldronRimR.position.x = 0.92;
  torso.add(pauldronL, pauldronRimL, pauldronR, pauldronRimR);

  // 頭部
  const headGroup = new THREE.Group();
  headGroup.position.y = 2.48;
  torso.add(headGroup);

  if (hero.faction === 'mecha') {
    const helm = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 1), armorMat);
    helm.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.2, 0.44), new THREE.MeshBasicMaterial({ color: trimColor }));
    visor.position.set(0, 0.04, 0.4);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), trimMat);
    fin.position.set(0, 0.54, 0.22);
    headGroup.add(helm, visor, fin);
  } else {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const hairColor = isLingchen ? 0x10141c : isZero ? 0xd8dee9 : 0x202736;
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.68 });
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hair.position.y = 0.05;
    headGroup.add(hair);

    if (isLingchen) {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.34, 8), trimMat);
      crown.position.set(0, 0.58, -0.06);
      const ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.55, 8), hairMat);
      ponytail.position.set(0, 0.05, -0.62);
      ponytail.rotation.x = 0.48;
      headGroup.add(crown, ponytail);
    } else if (isZero || hero.faction === 'cyberpunk') {
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.45), armorMat);
      mask.position.set(0, -0.14, 0.32);
      const neonVisor = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.11, 0.46), new THREE.MeshBasicMaterial({ color: 0xe9625b }));
      neonVisor.position.set(0, 0.07, 0.34);
      headGroup.add(mask, neonVisor);
    }
  }

  // 雙臂（上臂 + 護腕手部）
  const makeArm = (xOff) => {
    const piv = new THREE.Group();
    piv.position.set(xOff, 1.72, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.55, 6, 8), clothMat);
    upper.position.y = -0.34;
    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.62, 8), armorMat);
    gauntlet.position.y = -0.84;
    piv.add(upper, gauntlet);
    return piv;
  };
  const armL = makeArm(-0.98);
  const armR = makeArm(0.98);
  torso.add(armL, armR);

  // 精細武器 + 微弱發光刀鋒
  const bladeCol = isLingchen ? 0xdff2ff : isZero ? 0xf3f4f6 : trimColor;
  const bladeGlow = isLingchen ? 0x5fc5ff : isZero ? 0xe9625b : new THREE.Color(hero.color).getHex();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: bladeCol,
    emissive: bladeGlow,
    emissiveIntensity: 0.48,
    metalness: 0.88,
    roughness: 0.16,
  });

  if (isZero || hero.weapon === 'dualblade') {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 3.0), bladeMat);
    b1.position.set(0, -1.06, 1.35);
    const edge1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 2.9), new THREE.MeshBasicMaterial({ color: 0xe9625b }));
    edge1.position.set(0, -0.96, 1.35);
    armR.add(b1, edge1);

    const b2 = b1.clone();
    b2.scale.set(1, 1, 0.82);
    b2.position.z = 1.05;
    armL.add(b2);
  } else if (hero.weapon === 'shield') {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 1.55), armorMat);
    sh.position.set(-0.24, -0.82, 0.52);
    const shRim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 2.26, 0.14), trimMat);
    shRim.position.set(-0.24, -0.82, 1.25);
    armL.add(sh, shRim);
    const mace = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.5, 8), bladeMat);
    mace.rotation.x = Math.PI / 2;
    mace.position.set(0, -0.98, 1.0);
    armR.add(mace);
  } else if (hero.weapon === 'staff' || hero.weapon === 'orb') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.9, 8), trimMat);
    rod.rotation.x = Math.PI / 3;
    rod.position.set(0, -0.7, 1.25);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), bladeMat);
    gem.position.set(0, 0.25, 2.85);
    armR.add(rod, gem);
  } else {
    // 凌辰銀青長劍（護手 + 劍脊 + 細長劍身）
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 8), trimMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, -1.04, 0.12);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.22), trimMat);
    guard.position.set(0, -1.04, 0.5);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 3.55), bladeMat);
    blade.position.set(0, -1.04, 2.32);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 4), bladeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, -1.04, 4.35);
    armR.add(hilt, guard, blade, tip);
  }

  const handle = {
    group: root,
    body: rig,
    torso,
    legL,
    legR,
    armL,
    armR,
    cape,
    weaponPivot: armR,
    mixer: null,
    actions: null,
  };

  // 若 assets/models/manifest.json 有配置 glTF/GLB，非同步熱替換程式模型並啟用骨骼動畫（全 20 英雄自動配對真實 3D GLB）
  gltfPipeline.tryLoadHeroModel(hero, 5.6).then((loaded) => {
    if (!loaded) return;
    rig.visible = false;
    root.add(loaded.scene);
    handle.mixer = loaded.mixer;
    handle.actions = loaded.actions;
    handle.animCtrl = loaded;
    handle.gltfRoot = loaded.scene;
    handle.isGltf = true;
    loaded.playState('idle', true);
  });

  return handle;
}

/**
 * 3D 武裝步兵小兵（自動載入真實 GLB + 骨骼動畫）
 */
export function buildArmoredMinionModel(team) {
  const group = new THREE.Group();
  const col = team === 'blue' ? 0x265d9c : 0xa3312e;
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.46, metalness: 0.48 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.34, metalness: 0.78 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc9aa72, roughness: 0.35, metalness: 0.75 });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.3, 16),
    new THREE.MeshBasicMaterial({ color: 0x050a12, transparent: true, opacity: 0.38 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.08;
  group.add(shadow);

  const fallback = new THREE.Group();
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 6), metal);
  legL.position.set(-0.24, 0.48, 0);
  const legR = legL.clone();
  legR.position.x = 0.24;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.35, 8), mat);
  body.position.y = 1.42;
  body.castShadow = true;
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), metal);
  helm.position.y = 2.32;
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.92), mat);
  shield.position.set(-0.62, 1.42, 0.35);
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 6), metal);
  spear.rotation.x = Math.PI / 2.35;
  spear.position.set(0.58, 1.55, 0.85);
  fallback.add(legL, legR, body, helm, shield, spear);
  group.add(fallback);

  group.userData = { legL, legR, fallback, mixer: null, animCtrl: null, isGltf: false };

  gltfPipeline.tryLoadModel('minions', `minion_${team}`, 3.5).then((loaded) => {
    if (!loaded) return;
    fallback.visible = false;
    group.add(loaded.scene);
    group.userData.mixer = loaded.mixer;
    group.userData.animCtrl = loaded;
    group.userData.isGltf = true;
    loaded.playState('run', true);
  });

  return group;
}

/**
 * 3D 古城金環水晶防禦塔 / 主堡（自動載入真實 GLB + 保留地面石雕陣與選擇性晶石光暈）
 */
export function buildOrnateTowerModel(s) {
  const group = new THREE.Group();
  const isNexus = s.type === 'nexus';
  const teamCol = s.team === 'blue' ? 0x5fc5ff : 0xe9625b;
  const masonry = createMasonryTexture();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: masonry.map,
    bumpMap: masonry.bumpMap,
    bumpScale: 0.18,
    color: 0x626c78,
    roughness: 0.78,
    metalness: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9aa72, roughness: 0.3, metalness: 0.82 });

  // 地面石雕金環廣場
  const plazaSize = isNexus ? 26 : 19;
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(plazaSize, plazaSize),
    new THREE.MeshBasicMaterial({ map: createTowerPlazaTexture(s.team), transparent: true, depthWrite: false })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.29;
  group.add(plaza);

  const fallback = new THREE.Group();
  const plinth1 = new THREE.Mesh(new THREE.CylinderGeometry(isNexus ? 6.4 : 4.2, isNexus ? 7.2 : 4.8, 1.0, 12), stoneMat);
  plinth1.position.y = 0.5;
  const pillarH = isNexus ? 4.4 : 6.4;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(isNexus ? 3.8 : 2.1, isNexus ? 4.8 : 3.1, pillarH, 8), stoneMat);
  pillar.position.y = 2.0 + pillarH / 2;
  pillar.castShadow = true;
  const crystalGroup = new THREE.Group();
  crystalGroup.position.y = 4.6 + pillarH;
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(isNexus ? 2.8 : 1.8, 0),
    new THREE.MeshStandardMaterial({ color: teamCol, emissive: teamCol, emissiveIntensity: 1.05, roughness: 0.1 })
  );
  crystal.scale.set(0.82, 1.5, 0.82);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(isNexus ? 4.0 : 2.6, 0.13, 8, 32), goldMat);
  ringA.rotation.set(Math.PI / 3, 0.2, 0);
  crystalGroup.add(crystal, ringA);
  fallback.add(plinth1, pillar, crystalGroup);
  group.add(fallback);

  // 頂部選擇性晶石柔和光暈（GLB 載入後同樣保留點綴感）
  const halo = createGlowSprite(teamCol, isNexus ? 15 : 10, 0.52);
  halo.position.y = isNexus ? 13.5 : 11.2;
  group.add(halo);

  group.position.set(s.x * 0.1, 0, s.y * 0.1);
  const handle = { group, crystal: crystalGroup, isGltf: false };

  const key = `${isNexus ? 'nexus' : 'tower'}_${s.team}`;
  const targetH = isNexus ? 15.5 : 13.0;
  gltfPipeline.tryLoadModel('structures', key, targetH).then((loaded) => {
    if (!loaded) return;
    fallback.visible = false;
    group.add(loaded.scene);
    handle.isGltf = true;
  });

  return handle;
}

/**
 * 3D 野區魔像 & 星界巨龍（自動載入真實 GLB + 骨骼動畫）
 */
export function buildMonsterModel(isDragon) {
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(isDragon ? 5.2 : 2.8, 24),
    new THREE.MeshBasicMaterial({ color: 0x050a12, transparent: true, opacity: 0.42 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.12;
  group.add(shadow);

  const fallback = new THREE.Group();
  const scale = isDragon ? 2.2 : 1.15;
  const col = isDragon ? 0x8b5cf6 : 0xc9aa72;
  const body = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.0 * scale, 0),
    new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.4 })
  );
  body.position.y = 2.6 * scale;
  body.castShadow = true;
  fallback.add(body);
  group.add(fallback);

  if (isDragon) {
    const aura = createGlowSprite(0x5fc5ff, 14, 0.42);
    aura.position.y = 6.5;
    group.add(aura);
  }

  const handle = { group, body, mixer: null, animCtrl: null, isGltf: false };
  const key = isDragon ? 'monster_dragon' : 'monster_golem';
  gltfPipeline.tryLoadModel('monsters', key, isDragon ? 11.5 : 6.8).then((loaded) => {
    if (!loaded) return;
    fallback.visible = false;
    group.add(loaded.scene);
    handle.mixer = loaded.mixer;
    handle.animCtrl = loaded;
    handle.isGltf = true;
    loaded.playState('idle', true);
  });

  return handle;
}

/**
 * 中路垂直切片（Vertical Slice）古城寫實地標建築群：
 * 石拱橋、多層瀑布與古拱門晶石遺跡、古城牆與戰旗、飛簷閣樓、岩塊與 Instanced 分層林木
 * （完全不影響碰撞、走線與視野）
 */
export function buildMidLaneScenery(worldGroup, mapSize, scale, bases = null, junglePits = []) {
  const masonry = createMasonryTexture();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: masonry.map,
    bumpMap: masonry.bumpMap,
    bumpScale: 0.2,
    color: 0x626c76,
    roughness: 0.8,
    metalness: 0.12,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x223042, roughness: 0.55, metalness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9aa72, roughness: 0.35, metalness: 0.78 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });

  const cx = (mapSize / 2) * scale;
  const cz = (mapSize / 2) * scale;

  // 1. 中央河道雕刻石拱橋（寬幅橋面 + 細金護欄 + 4 座暖光石燈籠）
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(cx, 0, cz);
  bridgeGroup.rotation.y = Math.PI / 4;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(26, 0.55, 16.5), stoneMat);
  deck.position.y = 0.26;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  for (const side of [-8.35, 8.35]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(25, 1.65, 1.05), stoneMat);
    rail.position.set(0, 1.08, side);
    rail.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(25.4, 0.26, 1.25), goldMat);
    cap.position.set(0, 1.98, side);
    bridgeGroup.add(rail, cap);

    for (const lx of [-11.2, 0, 11.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.35, lx === 0 ? 2.5 : 3.7, 1.35), stoneMat);
      post.position.set(lx, lx === 0 ? 1.25 : 1.85, side);
      post.castShadow = true;
      bridgeGroup.add(post);

      if (lx !== 0) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.7), lampMat);
        lamp.position.set(lx, 4.05, side);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.7, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(lx, 4.7, side);
        const glow = createGlowSprite(0xffd27d, 5.0, 0.62);
        glow.position.set(lx, 4.05, side);
        bridgeGroup.add(lamp, roof, glow);
      }
    }
  }
  worldGroup.add(bridgeGroup);

  // 1B. 藍紅雙方星界主城聖殿高地廣場 + 溫泉聖碑
  const fountainRings = [];
  if (bases) {
    for (const [team, b] of Object.entries(bases)) {
      const teamCol = team === 'blue' ? 0x5fc5ff : 0xe9625b;
      const bx = b.nexusX * scale;
      const bz = b.nexusY * scale;

      // 八角高地主城石雕地台
      const sanctum = new THREE.Mesh(
        new THREE.CylinderGeometry(52, 55, 0.42, 8),
        new THREE.MeshStandardMaterial({ map: masonry.map, color: team === 'blue' ? 0x3b4d5e : 0x523b42, roughness: 0.76, metalness: 0.16 })
      );
      sanctum.position.set(bx, 0.1, bz);
      sanctum.receiveShadow = true;
      worldGroup.add(sanctum);

      // 主城高地外圍細金法陣環
      const baseRing = new THREE.Mesh(
        new THREE.RingGeometry(48, 50.5, 48),
        new THREE.MeshBasicMaterial({ color: teamCol, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
      );
      baseRing.rotation.x = -Math.PI / 2;
      baseRing.position.set(bx, 0.34, bz);
      worldGroup.add(baseRing);

      // 溫泉回血聖碑 + 懸浮旋轉星儀環
      const fx = b.x * scale;
      const fz = b.y * scale;
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.6, 11, 6), stoneMat);
      obelisk.position.set(fx, 5.5, fz);
      obelisk.castShadow = true;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(2.4, 0),
        new THREE.MeshStandardMaterial({ color: teamCol, emissive: teamCol, emissiveIntensity: 1.25, roughness: 0.1 })
      );
      orb.position.set(fx, 13.0, fz);
      const astrolabe = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.2, 8, 32), goldMat);
      astrolabe.position.set(fx, 13.0, fz);
      astrolabe.rotation.x = Math.PI / 3;
      const fHalo = createGlowSprite(teamCol, 16, 0.65);
      fHalo.position.set(fx, 13.0, fz);
      worldGroup.add(obelisk, orb, astrolabe, fHalo);
      fountainRings.push(astrolabe);
    }
  }

  // 1C. 雙史詩河道龍坑競技石台（星界巨龍坑 + 虛空霸主坑）
  for (const pit of junglePits) {
    const px = pit.x * scale;
    const pz = pit.y * scale;
    const pr = pit.r * scale;
    const pitFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(pr, pr + 2, 0.32, 24),
      new THREE.MeshStandardMaterial({ map: masonry.map, color: 0x35424e, roughness: 0.82, metalness: 0.12 })
    );
    pitFloor.position.set(px, 0.12, pz);
    pitFloor.receiveShadow = true;
    const pitRing = new THREE.Mesh(
      new THREE.RingGeometry(pr * 0.72, pr * 0.82, 36),
      new THREE.MeshBasicMaterial({ color: pit.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    pitRing.rotation.x = -Math.PI / 2;
    pitRing.position.set(px, 0.31, pz);
    worldGroup.add(pitFloor, pitRing);
  }

  // 2. 中路西北側寫實岩壁瀑布 + 古城圓拱晶石神龕（以真實 env_rock.glb 堆疊自然山壁，告別平直方塊）
  const cliffGroup = new THREE.Group();
  cliffGroup.position.set(cx - 28, 0, cz - 28);
  cliffGroup.rotation.y = Math.PI / 4;

  const mossRockMat = new THREE.MeshStandardMaterial({
    map: masonry.map,
    bumpMap: masonry.bumpMap,
    bumpScale: 0.25,
    color: 0x4b5950,
    roughness: 0.88,
  });
  const cliffFallback = new THREE.Group();
  const cliffBase = new THREE.Mesh(new THREE.BoxGeometry(18, 5.6, 10), mossRockMat);
  cliffBase.position.set(0, 2.8, -6);
  cliffBase.receiveShadow = true;
  cliffFallback.add(cliffBase);
  cliffGroup.add(cliffFallback);

  // 石砌圓拱遺跡 + 懸浮藍晶石
  const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 1.05, 8, 22, Math.PI), stoneMat);
  arch.position.set(-2, 10.6, -6.2);
  const shrineOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.6, 0),
    new THREE.MeshStandardMaterial({ color: 0x5fc5ff, emissive: 0x5fc5ff, emissiveIntensity: 1.0 })
  );
  shrineOrb.position.set(-2, 12.6, -5.8);
  const shrineHalo = createGlowSprite(0x5fc5ff, 8, 0.62);
  shrineHalo.position.copy(shrineOrb.position);
  cliffGroup.add(arch, shrineOrb, shrineHalo);

  // 雙層流瀑水簾 + 水霧光暈
  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0xbef2fa,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const fall1 = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 7.6), waterfallMat);
  fall1.position.set(1.5, 3.8, -0.3);
  fall1.rotation.x = -0.18;
  const fall2 = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.5), waterfallMat);
  fall2.position.set(-4.0, 6.5, -2.5);
  fall2.rotation.x = -0.2;
  const mist = createGlowSprite(0xcffafe, 13, 0.45);
  mist.position.set(1.5, 1.2, 1.8);
  cliffGroup.add(fall1, fall2, mist);
  worldGroup.add(cliffGroup);

  // 3. 藍方中路外側古城牆與青金戰旗
  const wallGroup = new THREE.Group();
  wallGroup.position.set(cx - 26, 0, cz + 14);
  wallGroup.rotation.y = Math.PI / 4;
  const wallBody = new THREE.Mesh(new THREE.BoxGeometry(24, 4.6, 1.6), stoneMat);
  wallBody.position.y = 2.3;
  wallBody.castShadow = true;
  const wallRoof = new THREE.Mesh(new THREE.BoxGeometry(25, 0.7, 2.5), roofMat);
  wallRoof.position.y = 4.9;
  const bannerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7.5, 6), goldMat);
  bannerPole.position.set(12.8, 3.75, 0.8);
  const bannerCloth = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x18364a, side: THREE.DoubleSide })
  );
  bannerCloth.position.set(12.8, 4.6, 1.25);
  wallGroup.add(wallBody, wallRoof, bannerPole, bannerCloth);
  worldGroup.add(wallGroup);

  // 4. 紅方中路外側古閣樓（飛簷屋頂 + 暖色燈窗）
  const pavGroup = new THREE.Group();
  pavGroup.position.set(cx + 22, 0, cz - 38);
  pavGroup.rotation.y = Math.PI / 4;
  const pavBase = new THREE.Mesh(new THREE.BoxGeometry(15, 5.2, 9), stoneMat);
  pavBase.position.y = 2.6;
  pavBase.castShadow = true;
  const pavRoof1 = new THREE.Mesh(new THREE.ConeGeometry(11.5, 3.6, 4), roofMat);
  pavRoof1.rotation.y = Math.PI / 4;
  pavRoof1.position.y = 6.9;
  const pavWin = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.4, 9.2), lampMat);
  pavWin.position.y = 3.2;
  pavGroup.add(pavBase, pavRoof1, pavWin);
  worldGroup.add(pavGroup);

  // 5. 史詩 440x440 大地圖真實 3D GLB 林木與河岸／龍坑苔岩群（全部避開三路大道與野怪點）
  const treePositions = [
    // 左上與右小野區森林
    [82, 165], [96, 138], [68, 125], [128, 92], [162, 74], [198, 86],
    [135, 198], [165, 182], [95, 250], [78, 286], [116, 296], [148, 245],
    // 左下與右下野區森林
    [172, 355], [212, 368], [248, 352], [286, 365], [335, 345], [358, 315],
    [352, 265], [362, 215], [322, 182], [278, 198], [255, 256], [295, 242],
    // 右上與中路兩側林地
    [258, 82], [298, 96], [342, 118], [362, 152], [202, 158], [242, 128],
    [186, 272], [244, 308], [112, 348], [336, 148],
    // 地圖外圍邊界林帶
    [18, 185], [18, 260], [185, 18], [265, 18], [422, 180], [422, 260], [180, 422], [265, 422],
  ];

  // 河岸、瀑布神龕與雙龍坑外圍寫實花崗岩巨石點位 [x, z, heightScale, yaw]（嚴格避開三條兵線！）
  const rockPlacements = [
    // 西北瀑布岩壁群
    [cx - 32, cz - 32, 10.5, 0.4],
    [cx - 40, cz - 28, 8.8, 1.7],
    [cx - 27, cz - 42, 9.0, 2.5],
    // 河道沿岸天然礁石（避開中路石橋 |d| < 22）
    [cx - 24, cz - 18, 4.8, 0.8],
    [cx - 18, cz - 28, 5.0, 2.1],
    [cx + 20, cz + 28, 5.4, 1.1],
    [cx + 28, cz + 20, 5.0, 3.0],
    [cx + 42, cz + 46, 6.4, 0.5],
    [cx - 52, cz - 48, 6.8, 1.9],
    // 東南星界巨龍坑弧形岩壁 (292, 292)
    [314, 286, 7.6, 0.6],
    [312, 308, 8.2, 1.5],
    [292, 316, 7.8, 2.4],
    [274, 308, 6.4, 3.1],
    // 西北虛空霸主坑弧形岩壁 (148, 148)
    [126, 154, 7.6, 0.9],
    [128, 132, 8.2, 1.8],
    [148, 124, 7.8, 2.7],
    [166, 132, 6.4, 0.2],
    // 四大野區石崖地標
    [98, 212, 6.2, 1.2],
    [342, 228, 6.2, 2.3],
    [224, 344, 6.0, 0.7],
    [216, 96, 6.0, 2.9],
  ];

  const treeFallbackGroup = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.42, 0.72, 4.6, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.92 });
  const crownGeo = new THREE.DodecahedronGeometry(3.0, 1);
  const crownMat1 = new THREE.MeshStandardMaterial({ color: 0x264b32, roughness: 0.88 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns1 = new THREE.InstancedMesh(crownGeo, crownMat1, treePositions.length);
  const dummy = new THREE.Object3D();
  treePositions.forEach(([tx, tz], i) => {
    const sc = 0.88 + (i % 3) * 0.22;
    dummy.position.set(tx, 2.3 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 5.2 * sc, tz);
    dummy.scale.set(sc * 1.2, sc * 0.85, sc * 1.2);
    dummy.updateMatrix();
    crowns1.setMatrixAt(i, dummy.matrix);
  });
  treeFallbackGroup.add(trunks, crowns1);
  worldGroup.add(treeFallbackGroup);

  // 非同步載入真實雕刻松柏 3D GLB，載入後立即隱藏幾何替代樹
  gltfPipeline.tryLoadModel('props', 'env_tree', 12.8).then((loaded) => {
    if (!loaded) return;
    treeFallbackGroup.visible = false;
    treePositions.forEach(([tx, tz], i) => {
      const clone = loaded.scene.clone(true);
      const sc = 0.82 + (i % 4) * 0.16;
      clone.scale.setScalar(sc);
      clone.position.set(tx, -0.15, tz);
      clone.rotation.y = (i * 1.37) % (Math.PI * 2);
      worldGroup.add(clone);
    });
  });

  // 非同步載入真實苔蘚花崗岩壁 3D GLB，沿河岸與瀑布自然排列並隱藏方塊山壁
  gltfPipeline.tryLoadModel('props', 'env_rock', 6.5).then((loaded) => {
    if (!loaded) return;
    cliffFallback.visible = false;
    rockPlacements.forEach(([rx, rz, hScale, yaw]) => {
      const clone = loaded.scene.clone(true);
      const sc = hScale / 6.5;
      clone.scale.set(sc * 1.15, sc, sc * 1.1);
      clone.position.set(rx, -0.35, rz);
      clone.rotation.y = yaw;
      worldGroup.add(clone);
    });
  });

  return { waterfallMat, shrineOrb, fountainRings };
}

/**
 * 真實 3D GLB 隱身草叢群（自動載入 env_bush.glb 取代多面體草球）
 */
export function buildStealthBushes(worldGroup, bushes, scale) {
  const fallbackGroup = new THREE.Group();
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x224a31, roughness: 0.88 });
  for (const bush of bushes) {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      const r = bush.r * scale * 0.36;
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), bushMat);
      tuft.scale.set(1, 0.72, 1);
      tuft.position.set(bush.x * scale + Math.cos(a) * r, 1.0, bush.y * scale + Math.sin(a) * r);
      fallbackGroup.add(tuft);
    }
  }
  worldGroup.add(fallbackGroup);

  gltfPipeline.tryLoadModel('props', 'env_bush', 3.4).then((loaded) => {
    if (!loaded) return;
    fallbackGroup.visible = false;
    for (const bush of bushes) {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + bush.x * 0.01;
        const r = bush.r * scale * 0.32;
        const clone = loaded.scene.clone(true);
        const sc = 0.88 + (k % 2) * 0.24;
        clone.scale.setScalar(sc);
        clone.position.set(bush.x * scale + Math.cos(a) * r, -0.1, bush.y * scale + Math.sin(a) * r);
        clone.rotation.y = a * 1.7;
        worldGroup.add(clone);
      }
    }
  });
}
