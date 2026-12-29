import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/**
 * 原創 glTF / GLB 資產載入與骨骼動畫快取管線
 * - 支援多實例骨骼獨立複製 (SkeletonUtils.clone)
 * - 自動正規化高度與陰影/sRGB 設定
 * - 自動建立 AnimationMixer 並註冊 idle / run / attack / cast / death 動作狀態機
 */
class GltfAssetPipeline {
  constructor() {
    this.loader = new GLTFLoader();
    this.manifest = null;
    this.cache = new Map();
    this.loadedCount = 0;
  }

  async loadManifest() {
    if (this.manifest) return this.manifest;
    try {
      const res = await fetch(`assets/models/manifest.json?v=${Date.now()}`);
      if (res.ok) {
        this.manifest = await res.json();
        return this.manifest;
      }
    } catch {
      // ignore
    }
    this.manifest = { heroes: {}, structures: {}, minions: {}, monsters: {}, props: {} };
    return this.manifest;
  }

  /**
   * 為全部 20 位英雄解析對應的真實 3D GLB 模型（優先專屬 GLB，其餘依陣營／定位配對最相近的真實骨架 GLB，徹底告別幾何積木人）
   */
  resolveHeroModelKey(hero, manifest) {
    const heroesMap = manifest?.heroes || {};
    if (heroesMap[hero.id]) return hero.id;
    const fac = hero.faction;
    const role = hero.role;
    const candidates = [];
    if (fac === 'xianxia') {
      candidates.push(role === '法師' || role === '輔助' ? 'suli' : 'lingchen', 'lingchen', 'suli');
    } else if (fac === 'cyberpunk') {
      candidates.push(role === '坦克' ? 'rx01' : 'zero', 'zero', 'rx01');
    } else if (fac === 'fantasy') {
      candidates.push(role === '射手' ? 'sylva' : role === '法師' ? 'suli' : 'arthuria', 'arthuria', 'sylva', 'lingchen');
    } else {
      candidates.push('rx01', 'zero', 'arthuria');
    }
    for (const k of candidates) {
      if (heroesMap[k]) return k;
    }
    return Object.keys(heroesMap)[0] || null;
  }

  async tryLoadHeroModel(hero, targetHeight = 5.6, yawOffset = 0) {
    const manifest = await this.loadManifest();
    const key = this.resolveHeroModelKey(hero, manifest);
    if (!key) return null;
    return this.tryLoadModel('heroes', key, targetHeight, yawOffset);
  }

  async tryLoadModel(category, key, targetHeight = 5.4, yawOffset = 0) {
    const manifest = await this.loadManifest();
    const url = manifest?.[category]?.[key];
    if (!url) return null;

    if (!this.cache.has(url)) {
      const promise = new Promise((resolve) => {
        this.loader.load(
          `${url}?v=${Date.now()}`,
          (gltf) => resolve(gltf),
          undefined,
          (err) => {
            console.warn(`[GLTF] Failed loading ${url}:`, err);
            resolve(null);
          }
        );
      });
      this.cache.set(url, promise);
    }

    const gltf = await this.cache.get(url);
    if (!gltf) return null;

    const scene = SkeletonUtils.clone(gltf.scene);
    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
            m.needsUpdate = true;
          }
        }
      }
    });

    // 自動正規化高度與腳底對齊 y = 0
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const wrapper = new THREE.Group();
    if (size.y > 0.001) {
      const sc = targetHeight / size.y;
      scene.scale.setScalar(sc);
      scene.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);
    }
    if (yawOffset) wrapper.rotation.y = yawOffset;
    wrapper.add(scene);

    // 建立 AnimationMixer 與動作索引
    const mixer = gltf.animations && gltf.animations.length > 0 ? new THREE.AnimationMixer(scene) : null;
    const actions = {};
    if (mixer) {
      for (const clip of gltf.animations) {
        const action = mixer.clipAction(clip);
        const cname = clip.name.toLowerCase();
        if (cname === 'attack' || cname === 'cast' || cname === 'death') {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = cname === 'death';
        }
        actions[cname] = action;
      }
    }

    this.loadedCount++;
    return {
      scene: wrapper,
      mixer,
      actions,
      currentState: null,
      playState(name, force = false) {
        if (!actions || !actions[name]) return;
        if (!force && this.currentState === name) return;
        const next = actions[name];
        const prev = this.currentState ? actions[this.currentState] : null;
        if (prev && prev !== next) {
          prev.fadeOut(0.14);
        }
        next.reset();
        next.fadeIn(0.12);
        next.play();
        this.currentState = name;
      },
    };
  }
}

export const gltfPipeline = new GltfAssetPipeline();
