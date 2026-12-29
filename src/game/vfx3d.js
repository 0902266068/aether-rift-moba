import * as THREE from 'three';
import { createSoftGlowTexture } from './textures.js';

let cachedRuneTex = null;
let cachedGlowTex = null;

function getGlowTex() {
  if (!cachedGlowTex) cachedGlowTex = createSoftGlowTexture();
  return cachedGlowTex;
}

/**
 * 繪製高精細星界符文法陣貼圖（用於終極技 AoE 範圍預警與爆發）
 */
export function getRuneCircleTexture() {
  if (cachedRuneTex) return cachedRuneTex;
  const size = 512;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // 柔和核心光暈
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 240);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.88, 'rgba(255, 255, 255, 0.32)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.fill();

  // 雙重法陣外環與刻度
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 206, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, 152, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 雙重交錯六芒星陣
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + (k * Math.PI) / 3 - Math.PI / 2;
      const px = cx + Math.cos(a) * 204;
      const py = cy + Math.sin(a) * 204;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }

  // 外圈 12 枚星界符文節點
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * 208;
    const y1 = cy + Math.sin(a) * 208;
    const x2 = cx + Math.cos(a) * 230;
    const y2 = cy + Math.sin(a) * 230;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  cachedRuneTex = new THREE.CanvasTexture(cvs);
  cachedRuneTex.colorSpace = THREE.SRGBColorSpace;
  return cachedRuneTex;
}

/**
 * 建立自訂 GLSL 流光月牙劍氣斬擊網格（白熱核心 + 陣營色能量尾焰）
 */
export function createGlslSlashMesh(radius, colorHex) {
  const geo = new THREE.RingGeometry(radius * 0.42, radius, 28, 1, -Math.PI * 0.55, Math.PI * 1.1);
  const col = new THREE.Color(colorHex);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: col },
      uProgress: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uProgress;
      varying vec2 vUv;
      void main() {
        float radial = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        float sweep = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
        float streak = 0.75 + 0.25 * sin(vUv.x * 26.0 - uProgress * 18.0);
        float core = smoothstep(0.55, 0.92, vUv.y);
        vec3 col = mix(uColor * 1.8, vec3(1.5, 1.5, 1.6), core * 0.75) * streak;
        float alpha = radial * sweep * (1.0 - uProgress) * 1.15;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/**
 * 建立 Fresnel 發光能量護罩穹頂（用於 Nova 爆發／Buff 護盾技能）
 */
export function createEnergyDomeMesh(radius, colorHex) {
  const geo = new THREE.SphereGeometry(radius, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const col = new THREE.Color(colorHex);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: col },
      uProgress: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uProgress;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.2);
        vec3 col = mix(uColor * 1.5, vec3(1.5, 1.5, 1.6), fresnel * 0.65);
        float alpha = (0.18 + fresnel * 0.95) * (1.0 - uProgress);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * 建立雙層電漿／雷電光束（內層致盲白核 + 外層能量鞘 + 發射口爆光）
 */
export function createDualBeamGroup(len, width, colorHex) {
  const group = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.42, width * 0.42, len, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.16, width * 0.16, len, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(outer, inner);
  return group;
}

/**
 * 建立鍛造光劍／天降神劍 3D 物件（劍柄 + 橫格 + 白熱劍身 + 外層靈氣鞘）
 */
export function createGlowingSwordMesh(colorHex) {
  const group = new THREE.Group();
  const blade = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 4.6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
  );
  blade.rotation.x = Math.PI;
  const aura = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 5.2, 4),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  aura.rotation.x = Math.PI;
  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.22, 0.3),
    new THREE.MeshBasicMaterial({ color: 0xf5c451 })
  );
  guard.position.y = 2.3;
  group.add(blade, aura, guard);
  return group;
}

/**
 * 建立高能星火／餘燼粒子 Sprite
 */
export function createSparkSprite(colorHex, size = 1.6) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowTex(),
    color: colorHex,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(size, size, 1);
  return sp;
}
