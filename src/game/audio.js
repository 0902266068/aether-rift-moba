/**
 * 《星界裂隙：萬象之戰》電影級管弦樂與立體混響音效引擎 (Web Audio API)
 * - 內建程式合成音樂廳立體殘響 (ConvolverNode) + 動態壓縮器 (DynamicsCompressor)
 * - 史詩 D 小調管弦戰歌（弦樂鋪底 + 太鼓戰鼓 + 古箏/豎琴分解和弦 + 英雄銅管主旋律）
 * - 多層次打擊感戰鬥音效（金屬揮劍風切、能量爆裂、雷鳴、回城星界光柱、擊殺凱旋號角）
 */
class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.reverb = null;
    this.dryBus = null;
    this.wetBus = null;
    this.noiseBuffer = null;
    this.enabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.mode = 'battle';
    this.bgmAudio = null;
    this.currentTrackUrl = null;
    this.useStudioMp3 = true;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // 母帶防破音動態壓縮器
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.005;
      comp.release.value = 0.22;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      // 乾聲與殘響匯流排
      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.value = 0.82;
      this.dryBus.connect(this.master);

      this.wetBus = this.ctx.createGain();
      this.wetBus.gain.value = 0.36;
      this.reverb = this.createHallReverb(2.1, 2.6);
      this.wetBus.connect(this.reverb);
      this.reverb.connect(this.master);

      // 預建白噪音緩衝（用於戰鼓軍鼓、劍氣風切、爆炸衝擊波）
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 1.5, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  createHallReverb(duration = 2.0, decay = 2.5) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const impulse = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const buf = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        buf[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
    }
    const conv = this.ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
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

  // ===== 管弦合成樂器模組 =====
  playStringChord(freqs, duration, vol = 0.055) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.linearRampToValueAtTime(1450, now + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(620, now + duration);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.45, duration * 0.35));
    gain.gain.setValueAtTime(vol * 0.9, now + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    filter.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.wetBus);

    for (const f of freqs) {
      for (const detune of [-7, 7]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime(detune, now);
        osc.connect(filter);
        osc.start(now);
        osc.stop(now + duration + 0.05);
      }
    }
  }

  playHornLead(freq, duration, vol = 0.068) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(2100, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(980, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    filter.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.wetBus);

    for (const [type, det] of [['sawtooth', -4], ['triangle', 4]]) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(det, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    }
  }

  playPluckHarp(freq, duration = 0.65, vol = 0.052) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, now);
    filter.frequency.exponentialRampToValueAtTime(650, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.wetBus);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.03);
    osc2.stop(now + duration + 0.03);
  }

  playTaikoDrum(accent = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 132 : 98, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (accent ? 0.28 : 0.2));

    const v = accent ? 0.24 : 0.14;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(v, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (accent ? 0.34 : 0.24));

    osc.connect(gain);
    gain.connect(this.dryBus);
    gain.connect(this.wetBus);
    osc.start(now);
    osc.stop(now + 0.38);

    // 鼓皮敲擊質感噪音
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = accent ? 620 : 950;
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(accent ? 0.07 : 0.035, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.dryBus);
      n.start(now);
      n.stop(now + 0.1);
    }
  }

  playNoiseBurst(freq, q, duration, vol = 0.12, endFreq = null) {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(freq, now);
    if (endFreq) filt.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    filt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.dryBus);
    g.connect(this.wetBus);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playTone(freq, endFreq, duration, type = 'sine', vol = 0.12, wet = true) {
    if (!this.enabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.dryBus);
    if (wet && this.wetBus) gain.connect(this.wetBus);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // ===== 高打擊感戰鬥音效 =====
  playAttack() {
    if (!this.enabled) return;
    this.ensureContext();
    // 刀劍破風聲 + 低沉擊中瞬態
    this.playNoiseBurst(2600, 2.2, 0.11, 0.09, 680);
    this.playTone(320, 110, 0.09, 'triangle', 0.1, false);
  }

  playHit() {
    if (!this.enabled) return;
    this.ensureContext();
    this.playTone(155, 58, 0.08, 'sine', 0.11, false);
    this.playNoiseBurst(1100, 1.5, 0.06, 0.06, 300);
  }

  playSkill(type) {
    if (!this.enabled) return;
    this.ensureContext();
    if (type === 'beam') {
      this.playNoiseBurst(1800, 1.8, 0.35, 0.12, 420);
      this.playTone(740, 195, 0.36, 'sawtooth', 0.1);
      this.playTone(1110, 320, 0.28, 'triangle', 0.08);
    } else if (type === 'aoe' || type === 'nova') {
      this.playTaikoDrum(true);
      this.playNoiseBurst(900, 0.9, 0.45, 0.15, 120);
      this.playTone(190, 46, 0.45, 'sawtooth', 0.14);
      setTimeout(() => this.playPluckHarp(587.3, 0.5, 0.08), 60);
    } else if (type === 'buff') {
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        setTimeout(() => this.playPluckHarp(f, 0.65, 0.08), i * 55);
      });
    } else if (type === 'dash' || type === 'blink_strike') {
      this.playNoiseBurst(600, 1.4, 0.18, 0.13, 3200);
      this.playTone(260, 880, 0.16, 'triangle', 0.1);
    } else {
      this.playNoiseBurst(2200, 2.0, 0.16, 0.1, 780);
      this.playTone(580, 240, 0.18, 'triangle', 0.1);
    }
  }

  playRecall() {
    if (!this.enabled) return;
    this.ensureContext();
    [440, 587.33, 659.25, 880, 1174.66].forEach((f, i) => {
      setTimeout(() => this.playPluckHarp(f, 0.9, 0.075), i * 95);
    });
  }

  playKill() {
    if (!this.enabled) return;
    this.ensureContext();
    this.playTaikoDrum(true);
    setTimeout(() => this.playHornLead(587.33, 0.25, 0.11), 30);
    setTimeout(() => this.playHornLead(739.99, 0.25, 0.11), 150);
    setTimeout(() => this.playHornLead(880.0, 0.65, 0.13), 270);
  }

  playLevelUp() {
    if (!this.enabled) return;
    this.ensureContext();
    [440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      setTimeout(() => this.playPluckHarp(f, 0.55, 0.09), i * 65);
    });
  }

  playBuy() {
    if (!this.enabled) return;
    this.ensureContext();
    this.playPluckHarp(1046.5, 0.24, 0.09);
    setTimeout(() => this.playPluckHarp(1567.98, 0.32, 0.085), 75);
  }

  // ===== 優先串流 ACE-Step 1.5 錄音室等級原創管弦配樂 MP3（自動無縫循環，失敗時降級至管弦合成器） =====
  startBgm(mode = 'battle') {
    this.mode = mode;
    if (!this.enabled) return;
    this.ensureContext();

    const targetUrl = mode === 'lobby' ? 'assets/audio/bgm_lobby.mp3' : 'assets/audio/bgm_battle.mp3';
    if (this.bgmAudio && this.currentTrackUrl === targetUrl && !this.bgmAudio.paused) return;

    this.stopBgm();
    if (this.useStudioMp3) {
      try {
        const el = new Audio(targetUrl);
        el.loop = true;
        el.volume = mode === 'lobby' ? 0.42 : 0.48;
        this.bgmAudio = el;
        this.currentTrackUrl = targetUrl;
        const p = el.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            // 瀏覽器自動播放限制或尚未載入檔案時，保留待首次點擊自動播放或啟動備援配樂
          });
        }
        el.onerror = () => {
          this.bgmAudio = null;
          this.currentTrackUrl = null;
          this.startSynthBgm();
        };
        return;
      } catch {
        // fallback to synth
      }
    }
    this.startSynthBgm();
  }

  startSynthBgm() {
    if (!this.enabled || this.bgmTimer) return;
    this.ensureContext();

    // 8 小節史詩和聲進行：Dm -> Bb -> F -> C -> Gm -> Dm -> A7 -> Dm
    const chords = [
      [146.83, 220.0, 293.66, 349.23], // Dm
      [116.54, 174.61, 233.08, 293.66], // Bb
      [174.61, 220.0, 261.63, 349.23], // F
      [130.81, 196.0, 261.63, 329.63], // C
      [196.0, 233.08, 293.66, 392.0], // Gm
      [146.83, 220.0, 293.66, 349.23], // Dm
      [110.0, 164.81, 220.0, 277.18], // A7
      [146.83, 220.0, 293.66, 349.23], // Dm
    ];

    // 英雄銅管主旋律（每 2 拍一個音，0 代表休止符）
    const hornMelody = [
      587.33, 0, 659.25, 698.46, 587.33, 0, 440.0, 0,
      466.16, 0, 587.33, 659.25, 523.25, 0, 440.0, 0,
      392.0, 440.0, 466.16, 587.33, 523.25, 0, 440.0, 392.0,
      440.0, 0, 554.37, 0, 587.33, 0, 0, 0,
    ];

    // 古箏／豎琴五聲音階伴奏流動音
    const harpArp = [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23];

    // 16 分音符 / 8 分音符節拍步進：234ms ≈ 128 BPM 8 分音符
    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.bgmStep;
      const bar = Math.floor(step / 8) % chords.length;
      const beatInBar = step % 8;

      // 1. 每小節首拍鋪設寬廣弦樂和弦 + 低音大提琴
      if (beatInBar === 0) {
        this.playStringChord(chords[bar], 1.95, 0.048);
        this.playTone(chords[bar][0] * 0.5, chords[bar][0] * 0.5, 1.7, 'triangle', 0.085, false);
      }

      // 2. 戰場太鼓節奏（強弱分明、有衝鋒感）
      if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
        this.playTaikoDrum(beatInBar === 0);
      } else if (beatInBar === 4) {
        this.playNoiseBurst(1600, 1.8, 0.07, 0.035, 600);
      }

      // 3. 古箏／豎琴流動分解和弦（營造仙俠奇幻大氣感）
      if (beatInBar % 2 === 0 || beatInBar === 5) {
        const note = harpArp[(step + bar * 2) % harpArp.length];
        this.playPluckHarp(note * (beatInBar === 5 ? 2 : 1), 0.58, 0.036);
      }

      // 4. 英雄銅管主旋律（每 2 步推進一次，共 32 步循環）
      if (step % 2 === 0) {
        const mNote = hornMelody[(step / 2) % hornMelody.length];
        if (mNote > 0) {
          this.playHornLead(mNote, 0.68, 0.056);
        }
      }

      this.bgmStep++;
    }, 235);
  }

  stopBgm() {
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.bgmAudio = null;
      this.currentTrackUrl = null;
    }
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audio = new AudioManager();
