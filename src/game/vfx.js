export class VfxManager {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.beams = [];
    this.texts = [];
  }

  spawnBurst(x, y, color, count = 14, speed = 180, size = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: size * (0.6 + Math.random() * 0.7),
        color,
      });
    }
  }

  spawnRing(x, y, maxRadius, color, duration = 0.45, fill = false) {
    this.rings.push({
      x,
      y,
      r: 12,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
      fill,
    });
  }

  spawnBeam(x1, y1, x2, y2, color, width = 16, duration = 0.28) {
    this.beams.push({
      x1,
      y1,
      x2,
      y2,
      color,
      width,
      life: duration,
      maxLife: duration,
    });
  }

  spawnText(x, y, text, color = '#ffffff', size = 15) {
    this.texts.push({
      x: x + (Math.random() - 0.5) * 16,
      y,
      vy: -48,
      text,
      color,
      size,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.r = 12 + (r.maxRadius - 12) * t;
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) this.beams.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy * dt;
      t.life -= dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  draw(ctx) {
    // Rings / AoE
    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (r.fill) {
        ctx.fillStyle = r.color;
        ctx.globalAlpha = alpha * 0.25;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha;
      }
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Beams
    for (const b of this.beams) {
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * alpha;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = b.width * 0.35 * alpha;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating Damage / Heal Text
    ctx.save();
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      const alpha = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${t.size}px 'Segoe UI', sans-serif`;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }
}

/**
 * 原創角色視覺繪製（依陣營與武器繪製獨特造型，可用於大廳預覽與戰場內）
 */
export function drawHeroAvatar(ctx, hero, x, y, radius, angle = 0, team = 'blue', time = 0) {
  ctx.save();
  ctx.translate(x, y);

  // 陣營光環
  const pulse = 1 + Math.sin(time * 4) * 0.06;
  ctx.strokeStyle = team === 'blue' ? 'rgba(59, 130, 246, 0.85)' : 'rgba(239, 68, 68, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, (radius + 5) * pulse, 0, Math.PI * 2);
  ctx.stroke();

  // 角色主體漸層
  const grad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 4, 0, 0, radius);
  grad.addColorStop(0, hero.accent);
  grad.addColorStop(0.55, hero.color);
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // 面向武器繪製
  ctx.rotate(angle);
  ctx.fillStyle = hero.accent;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;

  switch (hero.weapon) {
    case 'sword':
      ctx.fillRect(radius * 0.4, -3, radius * 1.15, 6);
      ctx.fillStyle = '#f5c451';
      ctx.fillRect(radius * 0.35, -8, 5, 16);
      break;
    case 'dualblade':
      ctx.fillRect(radius * 0.3, -12, radius * 0.95, 4);
      ctx.fillRect(radius * 0.3, 8, radius * 0.95, 4);
      break;
    case 'staff':
      ctx.fillRect(radius * 0.3, -2, radius * 1.1, 4);
      ctx.beginPath();
      ctx.arc(radius * 1.4, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'gun':
    case 'cannon':
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(radius * 0.4, -5, radius * 1.05, 10);
      ctx.fillStyle = hero.color;
      ctx.fillRect(radius * 1.1, -3, 8, 6);
      break;
    case 'shield':
      ctx.beginPath();
      ctx.arc(radius * 0.65, 0, radius * 0.72, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.lineWidth = 5;
      ctx.strokeStyle = hero.accent;
      ctx.stroke();
      break;
    case 'scythe':
      ctx.fillRect(radius * 0.25, -2, radius * 1.1, 4);
      ctx.beginPath();
      ctx.arc(radius * 1.15, 0, 12, -Math.PI * 0.5, Math.PI * 0.35);
      ctx.lineWidth = 4;
      ctx.strokeStyle = hero.accent;
      ctx.stroke();
      break;
    case 'drone':
    case 'orb':
    default:
      ctx.beginPath();
      ctx.arc(radius * 1.15, -9, 5, 0, Math.PI * 2);
      ctx.arc(radius * 1.15, 9, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
  }

  ctx.restore();
}
