import { HEROES } from '../data/heroes.js';
import {
  MAP_SIZE,
  BASES,
  LANE_WAYPOINTS,
  createInitialStructures,
  drawMap,
} from './map.js';
import { VfxManager, drawHeroAvatar } from './vfx.js';

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class MobaEngine {
  constructor(canvas, minimapCanvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.minimap = minimapCanvas;
    this.mctx = minimapCanvas.getContext('2d');
    this.cb = callbacks;

    this.vfx = new VfxManager();
    this.running = false;
    this.rafId = null;
    this.lastTs = 0;

    this.input = { dx: 0, dy: 0 };
    this.resetState('lingchen', '3v3');
  }

  resetState(playerHeroId, mode = '3v3') {
    this.mode = mode;
    this.time = 0;
    this.matchOver = false;
    this.scores = { blue: 0, red: 0 };
    this.waveTimer = 2.0;

    this.structures = createInitialStructures();
    this.minions = [];
    this.projectiles = [];
    this.heroes = [];
    this.vfx = new VfxManager();

    const teamSize = mode === '5v5' ? 5 : 3;
    const lanes = teamSize === 5 ? ['mid', 'top', 'bot', 'top', 'bot'] : ['mid', 'top', 'bot'];

    const playerHeroData = HEROES.find((h) => h.id === playerHeroId) || HEROES[0];
    const pool = HEROES.filter((h) => h.id !== playerHeroData.id).sort(() => Math.random() - 0.5);

    // 建立藍方英雄 (玩家為 0 號)
    this.player = this.createHeroUnit(playerHeroData, 'blue', true, 'mid', 0);
    this.heroes.push(this.player);

    for (let i = 1; i < teamSize; i++) {
      const hd = pool.pop();
      this.heroes.push(this.createHeroUnit(hd, 'blue', false, lanes[i], i));
    }

    // 建立紅方 AI 英雄
    for (let i = 0; i < teamSize; i++) {
      const hd = pool.pop();
      this.heroes.push(this.createHeroUnit(hd, 'red', false, lanes[i], i));
    }
  }

  createHeroUnit(heroData, team, isPlayer, lane, slot) {
    const base = BASES[team];
    const angle = (slot * 0.9) - 0.8;
    const offset = 70;
    return {
      id: `${team}-${heroData.id}`,
      type: 'hero',
      hero: heroData,
      team,
      isPlayer,
      lane,
      x: base.x + Math.cos(angle) * offset,
      y: base.y + Math.sin(angle) * offset,
      radius: 24,
      angle: team === 'blue' ? -Math.PI / 4 : (Math.PI * 3) / 4,
      hp: heroData.hp,
      maxHp: heroData.hp,
      shield: 0,
      atk: heroData.atk,
      speed: heroData.speed,
      range: heroData.range,
      atkCd: heroData.atkCd,
      atkTimer: 0,
      skillCds: [0, 0, 0],
      alive: true,
      respawnTimer: 0,
      slowTimer: 0,
      stunTimer: 0,
      level: 1,
      xp: 0,
      gold: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      wpIndex: team === 'blue' ? 0 : LANE_WAYPOINTS[lane].length - 1,
    };
  }

  start(playerHeroId, mode) {
    this.resetState(playerHeroId, mode);
    this.running = true;
    this.lastTs = performance.now();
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

  triggerPlayerSkill(idx) {
    if (!this.player.alive || this.matchOver) return;
    this.castSkill(this.player, idx);
  }

  // ==================== UPDATE ====================
  update(dt) {
    if (this.matchOver) {
      this.vfx.update(dt);
      return;
    }

    this.time += dt;

    // 兵線生成
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) {
      this.spawnMinionWave();
      this.waveTimer = 18.0;
    }

    // 更新英雄
    for (const h of this.heroes) {
      this.updateHero(h, dt);
    }

    // 更新小兵
    this.updateMinions(dt);

    // 更新防禦塔與主堡
    this.updateStructures(dt);

    // 更新投射物
    this.updateProjectiles(dt);

    // 更新特效
    this.vfx.update(dt);

    // 回報 HUD
    this.cb.onHudUpdate?.({
      time: this.time,
      scores: this.scores,
      player: this.player,
    });
  }

  updateHero(h, dt) {
    if (!h.alive) {
      h.respawnTimer -= dt;
      if (h.respawnTimer <= 0) {
        const base = BASES[h.team];
        h.x = base.x + (Math.random() - 0.5) * 60;
        h.y = base.y + (Math.random() - 0.5) * 60;
        h.hp = h.maxHp;
        h.shield = 0;
        h.alive = true;
        h.wpIndex = h.team === 'blue' ? 0 : LANE_WAYPOINTS[h.lane].length - 1;
        this.vfx.spawnRing(h.x, h.y, 60, '#38bdf8', 0.5);
      }
      return;
    }

    // 冷卻與狀態
    h.atkTimer = Math.max(0, h.atkTimer - dt);
    for (let i = 0; i < 3; i++) h.skillCds[i] = Math.max(0, h.skillCds[i] - dt);
    h.slowTimer = Math.max(0, h.slowTimer - dt);
    h.stunTimer = Math.max(0, h.stunTimer - dt);

    // 溫泉回血
    const myBase = BASES[h.team];
    if (dist(h, myBase) < myBase.fountainRadius) {
      h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.18 * dt);
    }

    if (h.stunTimer > 0) return;

    const effSpeed = h.speed * (h.slowTimer > 0 ? 0.55 : 1);

    if (h.isPlayer) {
      const mag = Math.hypot(this.input.dx, this.input.dy);
      if (mag > 0.08) {
        const nx = this.input.dx / Math.max(1, mag);
        const ny = this.input.dy / Math.max(1, mag);
        h.x = clamp(h.x + nx * effSpeed * dt, 30, MAP_SIZE - 30);
        h.y = clamp(h.y + ny * effSpeed * dt, 30, MAP_SIZE - 30);
        h.angle = Math.atan2(ny, nx);
      }
    } else {
      this.updateAiHero(h, effSpeed, dt);
    }
  }

  updateAiHero(h, effSpeed, dt) {
    const myBase = BASES[h.team];
    // 殘血撤退
    if (h.hp < h.maxHp * 0.28) {
      const ang = Math.atan2(myBase.y - h.y, myBase.x - h.x);
      h.x = clamp(h.x + Math.cos(ang) * effSpeed * dt, 30, MAP_SIZE - 30);
      h.y = clamp(h.y + Math.sin(ang) * effSpeed * dt, 30, MAP_SIZE - 30);
      h.angle = ang;
      return;
    }

    const target = this.findNearestEnemy(h, 460);
    if (target) {
      const d = dist(h, target);
      h.angle = Math.atan2(target.y - h.y, target.x - h.x);

      // AI 嘗試施放技能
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
      } else {
        h.x = clamp(h.x + Math.cos(h.angle) * effSpeed * dt, 30, MAP_SIZE - 30);
        h.y = clamp(h.y + Math.sin(h.angle) * effSpeed * dt, 30, MAP_SIZE - 30);
      }
      return;
    }

    // 沿兵線推進
    const wps = LANE_WAYPOINTS[h.lane];
    const wp = wps[h.wpIndex];
    if (wp) {
      const d = dist(h, wp);
      if (d < 65) {
        if (h.team === 'blue' && h.wpIndex < wps.length - 1) h.wpIndex++;
        else if (h.team === 'red' && h.wpIndex > 0) h.wpIndex--;
      } else {
        const ang = Math.atan2(wp.y - h.y, wp.x - h.x);
        h.x = clamp(h.x + Math.cos(ang) * effSpeed * dt, 30, MAP_SIZE - 30);
        h.y = clamp(h.y + Math.sin(ang) * effSpeed * dt, 30, MAP_SIZE - 30);
        h.angle = ang;
      }
    }
  }

  // ==================== COMBAT & SKILLS ====================
  findNearestEnemy(unit, maxRange, preferHero = true) {
    let best = null;
    let bestScore = Infinity;

    const consider = (e, priorityBonus = 0) => {
      if (!e.alive || e.team === unit.team) return;
      const d = dist(unit, e);
      if (d <= maxRange + e.radius) {
        const score = d - priorityBonus;
        if (score < bestScore) {
          bestScore = score;
          best = e;
        }
      }
    };

    for (const h of this.heroes) consider(h, preferHero ? 90 : 0);
    for (const m of this.minions) consider(m, 0);
    for (const s of this.structures) consider(s, -30);
    return best;
  }

  performBasicAttack(attacker, explicitTarget = null) {
    if (attacker.atkTimer > 0) return;
    const target = explicitTarget || this.findNearestEnemy(attacker, attacker.range + 40);
    if (!target) return;

    attacker.atkTimer = attacker.atkCd;
    attacker.angle = Math.atan2(target.y - attacker.y, target.x - attacker.x);

    if (attacker.range > 160) {
      // 遠程普攻投射物
      this.projectiles.push({
        owner: attacker,
        team: attacker.team,
        x: attacker.x,
        y: attacker.y,
        vx: Math.cos(attacker.angle) * 680,
        vy: Math.sin(attacker.angle) * 680,
        radius: 8,
        dmg: attacker.atk,
        color: attacker.hero ? attacker.hero.accent : '#fde68a',
        life: 0.75,
        pierce: false,
      });
    } else {
      // 近戰斬擊
      this.vfx.spawnRing(target.x, target.y, 34, attacker.hero ? attacker.hero.accent : '#fff', 0.22);
      this.applyDamage(attacker, target, attacker.atk);
    }
  }

  castSkill(caster, idx) {
    const sk = caster.hero.skills[idx];
    if (!sk || caster.skillCds[idx] > 0) return;

    caster.skillCds[idx] = sk.cd;
    const target = this.findNearestEnemy(caster, Math.max(sk.range || 0, sk.radius || 0) + 120);
    if (target) {
      caster.angle = Math.atan2(target.y - caster.y, target.x - caster.x);
    }

    const scaleDmg = Math.round((sk.dmg || 0) * (1 + (caster.level - 1) * 0.08));

    if (sk.type === 'projectile') {
      this.projectiles.push({
        owner: caster,
        team: caster.team,
        x: caster.x,
        y: caster.y,
        vx: Math.cos(caster.angle) * (sk.speed || 680),
        vy: Math.sin(caster.angle) * (sk.speed || 680),
        radius: sk.radius || 20,
        dmg: scaleDmg,
        color: sk.color,
        life: (sk.range || 440) / (sk.speed || 680),
        pierce: true,
        hitSet: new Set(),
        slow: sk.slow || 0,
        stun: sk.stun || 0,
      });
      this.vfx.spawnBurst(caster.x, caster.y, sk.color, 8, 120, 4);
    } else if (sk.type === 'aoe') {
      const tx = target ? target.x : caster.x + Math.cos(caster.angle) * (sk.range * 0.7);
      const ty = target ? target.y : caster.y + Math.sin(caster.angle) * (sk.range * 0.7);
      this.vfx.spawnRing(tx, ty, sk.radius, sk.color, 0.55, true);
      this.vfx.spawnBurst(tx, ty, sk.color, 26, 240, 5);
      this.damageInRadius(caster, tx, ty, sk.radius, scaleDmg, sk.slow, sk.stun);
    } else if (sk.type === 'nova') {
      this.vfx.spawnRing(caster.x, caster.y, sk.radius, sk.color, 0.5, true);
      this.vfx.spawnBurst(caster.x, caster.y, sk.color, 24, 230, 5);
      if (scaleDmg > 0) this.damageInRadius(caster, caster.x, caster.y, sk.radius, scaleDmg, sk.slow, sk.stun);
      if (sk.heal) this.healTeamInRadius(caster, sk.radius, sk.heal);
      if (sk.shield) caster.shield += sk.shield;
    } else if (sk.type === 'dash' || sk.type === 'blink_strike') {
      const startX = caster.x;
      const startY = caster.y;
      let destX = caster.x + Math.cos(caster.angle) * sk.range;
      let destY = caster.y + Math.sin(caster.angle) * sk.range;
      if (sk.type === 'blink_strike' && target && dist(caster, target) <= sk.range + 60) {
        destX = target.x - Math.cos(caster.angle) * 28;
        destY = target.y - Math.sin(caster.angle) * 28;
      }
      caster.x = clamp(destX, 30, MAP_SIZE - 30);
      caster.y = clamp(destY, 30, MAP_SIZE - 30);
      this.vfx.spawnBeam(startX, startY, caster.x, caster.y, sk.color, 18, 0.28);
      this.vfx.spawnRing(caster.x, caster.y, sk.radius, sk.color, 0.35, true);
      this.damageInRadius(caster, caster.x, caster.y, sk.radius, scaleDmg, sk.slow, sk.stun);
    } else if (sk.type === 'beam') {
      const ex = caster.x + Math.cos(caster.angle) * sk.range;
      const ey = caster.y + Math.sin(caster.angle) * sk.range;
      this.vfx.spawnBeam(caster.x, caster.y, ex, ey, sk.color, sk.radius, 0.38);
      this.vfx.spawnBurst(ex, ey, sk.color, 18, 190, 4);
      this.damageAlongLine(caster, caster.x, caster.y, ex, ey, sk.radius, scaleDmg, sk.slow, sk.stun);
    } else if (sk.type === 'buff') {
      this.vfx.spawnRing(caster.x, caster.y, sk.radius || 120, sk.color, 0.5, true);
      if (sk.heal) this.healTeamInRadius(caster, sk.radius || 140, sk.heal);
      if (sk.shield) {
        caster.shield += sk.shield;
        this.vfx.spawnText(caster.x, caster.y - 34, `+${sk.shield} 護盾`, '#93c5fd', 14);
      }
    }
  }

  healTeamInRadius(caster, radius, amount) {
    for (const h of this.heroes) {
      if (h.alive && h.team === caster.team && dist(caster, h) <= radius) {
        h.hp = Math.min(h.maxHp, h.hp + amount);
        this.vfx.spawnText(h.x, h.y - 26, `+${amount}`, '#4ade80', 15);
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
    this.structures.forEach(check);
  }

  damageAlongLine(attacker, x1, y1, x2, y2, width, dmg, slow = 0, stun = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const check = (u) => {
      if (!u.alive || u.team === attacker.team) return;
      const t = clamp(((u.x - x1) * dx + (u.y - y1) * dy) / lenSq, 0, 1);
      const px = x1 + t * dx;
      const py = y1 + t * dy;
      if (Math.hypot(u.x - px, u.y - py) <= width + u.radius) {
        this.applyDamage(attacker, u, dmg);
        if (slow && u.type === 'hero') u.slowTimer = Math.max(u.slowTimer, slow);
        if (stun && u.type === 'hero') u.stunTimer = Math.max(u.stunTimer, stun);
      }
    };
    this.heroes.forEach(check);
    this.minions.forEach(check);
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
    if (attacker.isPlayer || target.isPlayer) {
      this.vfx.spawnText(target.x, target.y - target.radius, `-${dmg}`, target.isPlayer ? '#f87171' : '#fde047', 14);
    }
    this.vfx.spawnBurst(target.x, target.y, '#ffffff', 5, 90, 2.5);

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      this.handleDeath(attacker, target);
    }
  }

  handleDeath(killer, victim) {
    this.vfx.spawnBurst(victim.x, victim.y, victim.team === 'blue' ? '#60a5fa' : '#f87171', 26, 220, 5);

    if (victim.type === 'hero') {
      victim.deaths++;
      victim.respawnTimer = 6 + victim.level * 0.8;
      this.scores[victim.team === 'blue' ? 'red' : 'blue']++;

      if (killer.type === 'hero') {
        killer.kills++;
        this.grantReward(killer, 240, 160);
        this.cb.onKillBanner?.(`${killer.hero.name} 擊殺了 ${victim.hero.name}！`);
      } else {
        this.cb.onKillBanner?.(`${victim.hero.name} 遭防禦塔/小兵擊殺！`);
      }
    } else if (victim.type === 'minion') {
      if (killer.type === 'hero') this.grantReward(killer, 35, 45);
    } else if (victim.type === 'tower') {
      if (killer.type === 'hero') this.grantReward(killer, 300, 200);
      this.cb.onKillBanner?.(`${victim.team === 'blue' ? '藍方' : '紅方'}防禦塔已被摧毀！`);
    } else if (victim.type === 'nexus') {
      this.matchOver = true;
      const win = victim.team === 'red';
      this.cb.onMatchEnd?.(win, this.player, this.scores, this.time);
    }
  }

  grantReward(hero, gold, xp) {
    hero.gold += gold;
    hero.xp += xp;
    const needed = hero.level * 140;
    if (hero.xp >= needed && hero.level < 15) {
      hero.xp -= needed;
      hero.level++;
      hero.maxHp += 110;
      hero.hp += 110;
      hero.atk += 8;
      this.vfx.spawnRing(hero.x, hero.y, 70, '#f5c451', 0.55);
      this.vfx.spawnText(hero.x, hero.y - 36, `LEVEL UP! Lv.${hero.level}`, '#f5c451', 16);
    }
  }

  // ==================== MINIONS, TOWERS, PROJECTILES ====================
  spawnMinionWave() {
    for (const lane of ['top', 'mid', 'bot']) {
      for (const team of ['blue', 'red']) {
        const wps = LANE_WAYPOINTS[lane];
        const start = team === 'blue' ? wps[0] : wps[wps.length - 1];
        for (let i = 0; i < 3; i++) {
          const isRanged = i === 2;
          this.minions.push({
            type: 'minion',
            team,
            lane,
            x: start.x + (Math.random() - 0.5) * 44,
            y: start.y + (Math.random() - 0.5) * 44,
            radius: 13,
            hp: isRanged ? 220 : 320,
            maxHp: isRanged ? 220 : 320,
            shield: 0,
            atk: isRanged ? 24 : 18,
            range: isRanged ? 185 : 55,
            speed: 150,
            atkCd: 1.0,
            atkTimer: 0,
            wpIndex: team === 'blue' ? 1 : wps.length - 2,
            alive: true,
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
    }
  }

  updateStructures(dt) {
    for (const s of this.structures) {
      if (!s.alive) continue;
      s.cdTimer = Math.max(0, s.cdTimer - dt);
      if (s.cdTimer <= 0) {
        const target = this.findNearestEnemy(s, s.range, false);
        if (target) {
          s.cdTimer = s.atkCd;
          this.vfx.spawnBeam(s.x, s.y, target.x, target.y, s.team === 'blue' ? '#60a5fa' : '#f87171', 10, 0.22);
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
      if (p.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      let hit = false;
      const targets = [...this.heroes, ...this.minions, ...this.structures];
      for (const u of targets) {
        if (!u.alive || u.team === p.team) continue;
        if (p.hitSet && p.hitSet.has(u)) continue;
        if (Math.hypot(u.x - p.x, u.y - p.y) <= p.radius + u.radius) {
          this.applyDamage(p.owner, u, p.dmg);
          if (p.slow && u.type === 'hero') u.slowTimer = Math.max(u.slowTimer, p.slow);
          if (p.stun && u.type === 'hero') u.stunTimer = Math.max(u.stunTimer, p.stun);
          if (p.pierce) {
            p.hitSet.add(u);
          } else {
            hit = true;
            break;
          }
        }
      }
      if (hit) this.projectiles.splice(i, 1);
    }
  }

  // ==================== RENDER ====================
  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const camX = clamp(this.player.x - w / 2, 0, Math.max(0, MAP_SIZE - w));
    const camY = clamp(this.player.y - h / 2, 0, Math.max(0, MAP_SIZE - h));

    ctx.save();
    ctx.translate(-camX, -camY);

    drawMap(ctx, camX, camY, w, h, this.time);

    // 繪製防禦塔與主堡
    for (const s of this.structures) {
      if (!s.alive) continue;
      this.drawStructure(ctx, s);
    }

    // 繪製小兵
    for (const m of this.minions) {
      if (!m.alive) continue;
      ctx.fillStyle = m.team === 'blue' ? '#3b82f6' : '#ef4444';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      this.drawHpBar(ctx, m.x, m.y - 22, 28, 4, m.hp / m.maxHp, m.team);
    }

    // 繪製英雄
    for (const heroUnit of this.heroes) {
      if (!heroUnit.alive) continue;
      drawHeroAvatar(ctx, heroUnit.hero, heroUnit.x, heroUnit.y, heroUnit.radius, heroUnit.angle, heroUnit.team, this.time);

      // 玩家腳下普攻射程圈
      if (heroUnit.isPlayer) {
        ctx.strokeStyle = 'rgba(245, 196, 81, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(heroUnit.x, heroUnit.y, heroUnit.range, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 血條與名稱
      this.drawHpBar(ctx, heroUnit.x, heroUnit.y - 38, 52, 6, heroUnit.hp / heroUnit.maxHp, heroUnit.team, heroUnit.shield / heroUnit.maxHp);
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = heroUnit.isPlayer ? '#fde047' : '#e2e8f0';
      ctx.fillText(`${heroUnit.hero.name} Lv.${heroUnit.level}`, heroUnit.x, heroUnit.y - 44);
    }

    // 繪製投射物
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // 特效
    this.vfx.draw(ctx);

    ctx.restore();

    // 小地圖
    this.renderMinimap();
  }

  drawStructure(ctx, s) {
    const isNexus = s.type === 'nexus';
    ctx.save();
    ctx.translate(s.x, s.y);

    // 攻擊範圍微弱提示
    ctx.strokeStyle = s.team === 'blue' ? 'rgba(59, 130, 246, 0.14)' : 'rgba(239, 68, 68, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, s.range, 0, Math.PI * 2);
    ctx.stroke();

    // 底座
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = s.team === 'blue' ? '#60a5fa' : '#f87171';
    ctx.lineWidth = isNexus ? 5 : 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 核心水晶
    ctx.fillStyle = s.team === 'blue' ? '#38bdf8' : '#fb7185';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    this.drawHpBar(ctx, s.x, s.y - s.radius - 14, isNexus ? 90 : 62, 7, s.hp / s.maxHp, s.team);
  }

  drawHpBar(ctx, x, y, w, h, ratio, team, shieldRatio = 0) {
    const r = clamp(ratio, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = team === 'blue' ? '#3b82f6' : '#ef4444';
    ctx.fillRect(x - w / 2, y, w * r, h);
    if (shieldRatio > 0) {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(x - w / 2, y, w * clamp(shieldRatio, 0, 1), 2);
    }
  }

  renderMinimap() {
    const m = this.mctx;
    const mw = this.minimap.width;
    const mh = this.minimap.height;
    const scale = mw / MAP_SIZE;

    m.fillStyle = '#09111f';
    m.fillRect(0, 0, mw, mh);

    // 兵線
    m.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    m.lineWidth = 4;
    for (const lane of Object.values(LANE_WAYPOINTS)) {
      m.beginPath();
      lane.forEach((pt, idx) => (idx === 0 ? m.moveTo(pt.x * scale, pt.y * scale) : m.lineTo(pt.x * scale, pt.y * scale)));
      m.stroke();
    }

    // 塔與主堡
    for (const s of this.structures) {
      if (!s.alive) continue;
      m.fillStyle = s.team === 'blue' ? '#60a5fa' : '#f87171';
      const sz = s.type === 'nexus' ? 6 : 4;
      m.fillRect(s.x * scale - sz / 2, s.y * scale - sz / 2, sz, sz);
    }

    // 英雄
    for (const h of this.heroes) {
      if (!h.alive) continue;
      m.fillStyle = h.isPlayer ? '#fde047' : h.team === 'blue' ? '#38bdf8' : '#fb7185';
      m.beginPath();
      m.arc(h.x * scale, h.y * scale, h.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
      m.fill();
    }
  }
}
