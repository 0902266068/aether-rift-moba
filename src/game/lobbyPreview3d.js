import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildRealisticHeroModel } from './models3d.js';

/**
 * 大廳獨立低負荷 3D 英雄待機互動預覽（支援滑鼠/觸控左右旋轉）
 */
export class LobbyHeroPreview3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(canvas.width, canvas.height, false);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.95;
    pmrem.dispose();
    this.camera = new THREE.PerspectiveCamera(34, canvas.width / canvas.height, 0.5, 60);
    this.camera.position.set(0, 4.1, 11.2);
    this.camera.lookAt(0, 2.8, 0);

    const hemi = new THREE.HemisphereLight(0xd8efff, 0x1e2c3a, 1.15);
    const key = new THREE.DirectionalLight(0xfff4e0, 1.85);
    key.position.set(5, 9, 9);
    const faceFill = new THREE.DirectionalLight(0xfff8ee, 0.85);
    faceFill.position.set(0, 4.5, 10);
    const rim = new THREE.DirectionalLight(0x5fc5ff, 1.15);
    rim.position.set(-7, 6, -6);
    this.scene.add(hemi, key, faceFill, rim);

    // 細金石雕展示台
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5, 2.8, 0.35, 28),
      new THREE.MeshStandardMaterial({ color: 0x18364a, roughness: 0.5, metalness: 0.4 })
    );
    ped.position.y = -0.18;
    const pedRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.52, 0.08, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0xc9aa72, roughness: 0.3, metalness: 0.85 })
    );
    pedRim.rotation.x = Math.PI / 2;
    this.scene.add(ped, pedRim);

    this.holder = new THREE.Group();
    this.scene.add(this.holder);
    this.currentModel = null;
    this.yaw = 0.25;
    this.dragging = false;
    this.lastX = 0;
    this.active = true;
    this.t = 0;

    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.yaw += (e.clientX - this.lastX) * 0.015;
      this.lastX = e.clientX;
    });
    const endDrag = () => { this.dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    this.startLoop();
  }

  setHero(hero) {
    while (this.holder.children.length > 0) this.holder.remove(this.holder.children[0]);
    this.currentModel = buildRealisticHeroModel(hero, 'blue');
    this.holder.add(this.currentModel.group);
    this.yaw = 0.25;
  }

  setActive(active) {
    this.active = active;
    if (active && !this.rafId) this.startLoop();
  }

  startLoop() {
    let last = performance.now();
    const tick = (now) => {
      if (!this.active) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.t += dt;

      if (!this.dragging) this.yaw += dt * 0.45;
      this.holder.rotation.y = this.yaw;

      if (this.currentModel) {
        this.currentModel.body.position.y = Math.sin(this.t * 2.6) * 0.08;
        if (this.currentModel.cape) {
          this.currentModel.cape.rotation.x = 0.14 + Math.sin(this.t * 2.2) * 0.05;
        }
        if (this.currentModel.mixer) this.currentModel.mixer.update(dt);
      }

      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
