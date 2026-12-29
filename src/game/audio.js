/**
 * 原創 Web Audio API 音效與史詩配樂引擎（零外部音檔依賴）
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopBgm();
    } else {
      this.startBgm();
    }
    return this.enabled;
  }

  playTone(freq, endFreq, duration, type = 'sine', vol = 0.14) {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playAttack() {
    this.playTone(420, 140, 0.11, 'triangle', 0.12);
  }

  playSkill(type) {
    if (type === 'beam') {
      this.playTone(880, 220, 0.32, 'sawtooth', 0.11);
    } else if (type === 'aoe' || type === 'nova') {
      this.playTone(180, 48, 0.38, 'sawtooth', 0.16);
      setTimeout(() => this.playTone(320, 90, 0.25, 'triangle', 0.1), 50);
    } else if (type === 'buff') {
      this.playTone(523, 784, 0.25, 'sine', 0.13);
      setTimeout(() => this.playTone(659, 1046, 0.28, 'sine', 0.11), 90);
    } else if (type === 'dash' || type === 'blink_strike') {
      this.playTone(300, 920, 0.16, 'sine', 0.12);
    } else {
      this.playTone(620, 260, 0.18, 'square', 0.08);
    }
  }

  playKill() {
    this.playTone(523, 523, 0.14, 'triangle', 0.16);
    setTimeout(() => this.playTone(659, 659, 0.14, 'triangle', 0.16), 110);
    setTimeout(() => this.playTone(784, 1046, 0.35, 'triangle', 0.18), 220);
  }

  playLevelUp() {
    [440, 554, 659, 880].forEach((f, i) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.22, 'sine', 0.12), i * 80);
    });
  }

  playBuy() {
    this.playTone(980, 1480, 0.14, 'sine', 0.12);
    setTimeout(() => this.playTone(1320, 1760, 0.16, 'triangle', 0.1), 70);
  }

  startBgm() {
    if (!this.enabled || this.bgmTimer) return;
    this.ensureContext();
    // 低調史詩感五聲音階/星界循環伴奏
    const bassLine = [110, 110, 130.8, 146.8, 98, 98, 130.8, 123.5];
    const leadLine = [440, 523.25, 587.3, 659.25, 523.25, 440, 392, 493.88];

    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const b = bassLine[this.bgmStep % bassLine.length];
      this.playTone(b, b * 0.99, 0.48, 'triangle', 0.045);

      if (this.bgmStep % 2 === 0) {
        const l = leadLine[(this.bgmStep / 2) % leadLine.length];
        this.playTone(l, l, 0.36, 'sine', 0.028);
      }
      this.bgmStep++;
    }, 520);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audio = new AudioManager();
