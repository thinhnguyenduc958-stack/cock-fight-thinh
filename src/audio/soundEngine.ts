import {ArenaMapId, CombatSkillId, GameSettings} from '../types/game';

type MusicMode = 'none' | 'menu' | 'arena';

const MAP_MUSIC_THEMES: Record<
  ArenaMapId,
  {melody: number[]; bass: number[]; tempoMs: number; wave: OscillatorType}
> = {
  farm: {
    melody: [392, 440, 493.88, 587.33, 523.25, 493.88, 440, 392, 329.63, 392, 440, 523.25, 493.88, 440, 392, 329.63],
    bass: [196, 196, 246.94, 246.94, 261.63, 261.63, 196, 196],
    tempoMs: 215,
    wave: 'triangle',
  },
  volcanic: {
    melody: [220, 261.63, 277.18, 329.63, 293.66, 261.63, 246.94, 220, 196, 220, 293.66, 329.63, 349.23, 329.63, 261.63, 220],
    bass: [110, 110, 130.81, 130.81, 146.83, 146.83, 110, 110],
    tempoMs: 185,
    wave: 'sawtooth',
  },
  thunder: {
    melody: [329.63, 392, 493.88, 659.25, 587.33, 493.88, 440, 392, 329.63, 440, 523.25, 659.25, 587.33, 493.88, 392, 329.63],
    bass: [164.81, 164.81, 196, 196, 220, 220, 164.81, 164.81],
    tempoMs: 175,
    wave: 'square',
  },
  ice: {
    melody: [523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88, 440, 523.25, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 392],
    bass: [261.63, 261.63, 220, 220, 196, 196, 261.63, 261.63],
    tempoMs: 225,
    wave: 'sine',
  },
  legendary: {
    melody: [440, 554.37, 659.25, 880, 783.99, 659.25, 587.33, 659.25, 440, 554.37, 739.99, 880, 987.77, 880, 659.25, 554.37],
    bass: [220, 220, 277.18, 277.18, 329.63, 329.63, 220, 220],
    tempoMs: 185,
    wave: 'triangle',
  },
};

const MENU_THEME = {
  melody: [329.63, 392, 440, 523.25, 493.88, 392, 329.63, 293.66, 329.63, 392, 523.25, 587.33, 523.25, 440, 392, 329.63],
  bass: [164.81, 164.81, 196, 196, 220, 220, 196, 196],
  tempoMs: 280,
  wave: 'triangle' as OscillatorType,
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterVolume = 1;
  private rawMusicVolume = 0.45;
  private rawSfxVolume = 0.75;
  private musicTimer: number | null = null;
  private musicMode: MusicMode = 'none';
  private activeMapId: ArenaMapId = 'farm';
  private stepIndex = 0;
  private unlocked = false;
  private lastSfxTimestamps = new Map<string, number>();

  private get musicVolume(): number {
    return this.rawMusicVolume * this.masterVolume;
  }

  private get sfxVolume(): number {
    return this.rawSfxVolume * this.masterVolume;
  }

  private nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  private canPlayCategory(category: string, minIntervalMs: number): boolean {
    const now = this.nowMs();
    const prev = this.lastSfxTimestamps.get(category) ?? -99999;
    if (now - prev < minIntervalMs) return false;
    this.lastSfxTimestamps.set(category, now);
    return true;
  }

  private jitterPitch(baseFreq: number, pct = 0.1): number {
    return baseFreq * (1 + (Math.random() * 2 - 1) * pct);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.unlocked) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.unlocked = true;
    this.ensureContext();
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public applySettings(settings: GameSettings): void {
    this.masterVolume = Math.max(0, Math.min(1, settings.masterVolume ?? 1));
    this.rawMusicVolume = Math.max(0, Math.min(1, settings.musicVolume));
    this.rawSfxVolume = Math.max(0, Math.min(1, settings.sfxVolume));
    if (this.musicVolume <= 0.01 && this.musicMode !== 'none') {
      this.stopMusic();
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (this.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    const finalVol = Math.max(0.001, volume * this.sfxVolume);
    gain.gain.setValueAtTime(finalVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    if (!this.canPlayCategory('click', 35)) return;
    this.playTone(540, 720, 0.06, 'triangle', 0.18);
  }

  public playPurchase(): void {
    this.playTone(523, 659, 0.09, 'triangle', 0.22, 0);
    this.playTone(659, 784, 0.1, 'triangle', 0.22, 0.07);
    this.playTone(784, 1046, 0.16, 'sine', 0.24, 0.14);
  }

  public playStep(): void {
    if (!this.canPlayCategory('step', 195)) return;
    this.playTone(this.jitterPitch(145, 0.1), 85, 0.045, 'sine', 0.055);
  }

  public playAttack(): void {
    if (!this.canPlayCategory('attack', 55)) return;
    this.playTone(this.jitterPitch(430, 0.1), this.jitterPitch(175, 0.08), 0.09, 'triangle', 0.23);
  }

  public playMiss(): void {
    if (!this.canPlayCategory('miss', 65)) return;
    this.playTone(this.jitterPitch(360, 0.1), 135, 0.075, 'sine', 0.12);
    this.playTone(this.jitterPitch(620, 0.08), 260, 0.055, 'triangle', 0.06, 0.01);
  }

  public playHit(critical = false): void {
    if (!this.canPlayCategory(critical ? 'crit' : 'hit', 45)) return;
    if (critical) {
      this.playTone(this.jitterPitch(235, 0.08), 82, 0.15, 'sawtooth', 0.28);
      this.playTone(this.jitterPitch(660, 0.08), 940, 0.12, 'square', 0.16, 0.02);
    } else {
      this.playTone(this.jitterPitch(192, 0.1), 76, 0.11, 'square', 0.22);
    }
  }

  public playHeavyHit(): void {
    if (!this.canPlayCategory('heavy_hit', 55)) return;
    this.playTone(this.jitterPitch(175, 0.08), 54, 0.19, 'sawtooth', 0.3);
    this.playTone(this.jitterPitch(580, 0.08), 860, 0.13, 'triangle', 0.18, 0.015);
  }

  public playShieldBlock(): void {
    if (!this.canPlayCategory('shield', 60)) return;
    this.playTone(this.jitterPitch(480, 0.08), 720, 0.08, 'triangle', 0.22);
    this.playTone(960, 620, 0.11, 'sine', 0.16, 0.02);
  }

  public playShieldShatter(): void {
    this.playTone(760, 220, 0.18, 'sawtooth', 0.18);
    this.playTone(1040, 340, 0.14, 'triangle', 0.14, 0.03);
  }

  public playFireImpact(): void {
    if (!this.canPlayCategory('fire_impact', 65)) return;
    this.playTone(170, 52, 0.24, 'sawtooth', 0.28);
    this.playTone(420, 120, 0.18, 'triangle', 0.2, 0.02);
  }

  public playHealPulse(): void {
    if (!this.canPlayCategory('heal', 120)) return;
    this.playTone(587.33, 880, 0.14, 'sine', 0.16);
  }

  public playCombo(comboCount: number): void {
    if (comboCount < 2 || !this.canPlayCategory('combo', 70)) return;
    const base = Math.min(1100, 440 + (comboCount - 2) * 85);
    this.playTone(base, base * 1.25, 0.09, 'triangle', 0.15, 0.03);
  }

  public playDodge(): void {
    if (!this.canPlayCategory('dodge', 75)) return;
    this.playTone(this.jitterPitch(305, 0.1), this.jitterPitch(620, 0.08), 0.11, 'sine', 0.2);
  }

  public playPerfectDodge(): void {
    if (!this.canPlayCategory('perfect_dodge', 250)) return;
    this.playTone(523.25, 783.99, 0.12, 'sine', 0.22, 0);
    this.playTone(783.99, 1318.5, 0.18, 'triangle', 0.2, 0.05);
  }

  public playUltimate(): void {
    if (!this.canPlayCategory('ultimate', 200)) return;
    this.playTone(220, 620, 0.24, 'sawtooth', 0.24, 0);
    this.playTone(440, 980, 0.28, 'triangle', 0.22, 0.05);
  }

  public playKnockout(): void {
    if (!this.canPlayCategory('ko', 400)) return;
    this.playTone(170, 46, 0.36, 'sawtooth', 0.34, 0);
    this.playTone(880, 660, 0.24, 'sine', 0.24, 0.06);
  }

  public playLowHpWarning(): void {
    if (!this.canPlayCategory('low_hp', 1050)) return;
    this.playTone(88, 52, 0.09, 'sine', 0.14, 0);
    this.playTone(82, 48, 0.11, 'sine', 0.11, 0.14);
  }

  public playSkill(skillId?: CombatSkillId): void {
    switch (skillId) {
      case 'FIRE_DASH':
        this.playTone(220, 380, 0.11, 'triangle', 0.2);
        this.playTone(320, 780, 0.22, 'sawtooth', 0.22, 0.09);
        break;
      case 'THUNDER_STRIKE':
        this.playTone(880, 180, 0.22, 'square', 0.24);
        this.playTone(1120, 320, 0.16, 'sawtooth', 0.16, 0.04);
        break;
      case 'IRON_SHIELD':
        this.playTone(220, 440, 0.16, 'triangle', 0.22);
        this.playTone(440, 520, 0.22, 'sine', 0.22, 0.07);
        break;
      case 'WIND_SPIN':
        this.playTone(360, 720, 0.14, 'sine', 0.2);
        this.playTone(720, 320, 0.18, 'triangle', 0.2, 0.08);
        break;
      case 'HEALING_AURA':
        this.playTone(440, 659, 0.14, 'sine', 0.2);
        this.playTone(659, 880, 0.22, 'sine', 0.22, 0.09);
        break;
      default:
        this.playTone(330, 880, 0.18, 'sawtooth', 0.2);
        this.playTone(520, 1040, 0.24, 'triangle', 0.22, 0.06);
        break;
    }
  }

  public playSkillSfx(kind: string): void {
    switch (kind) {
      case 'attack_fire':
      case 'attack_iron':
        this.playTone(390, 160, 0.09, 'triangle', 0.22);
        break;
      case 'attack_volt':
      case 'attack_gale':
      case 'attack_shadow':
      case 'attack_solar':
        this.playTone(510, 210, 0.08, 'triangle', 0.21);
        break;
      case 'fire_orb':
      case 'solar_orb':
        this.playTone(300, 620, 0.14, 'sawtooth', 0.2);
        break;
      case 'volt_orb':
      case 'shadow_orb':
        this.playTone(680, 320, 0.14, 'square', 0.18);
        break;
      case 'gale_blade':
      case 'gale_feathers':
        this.playTone(520, 880, 0.12, 'sine', 0.18);
        break;
      case 'iron_cannon':
        this.playTone(180, 65, 0.16, 'sawtooth', 0.26);
        break;
      case 'fire_dash':
      case 'gale_dash':
      case 'solar_dash':
        this.playTone(240, 680, 0.18, 'triangle', 0.22);
        break;
      case 'volt_blink':
      case 'shadow_step':
        this.playTone(720, 1180, 0.12, 'sine', 0.2);
        this.playTone(460, 240, 0.1, 'triangle', 0.15, 0.04);
        break;
      case 'charge_fire':
      case 'charge_volt':
      case 'charge_shadow':
      case 'charge_iron':
      case 'charge_solar':
        this.playTone(260, 520, 0.22, 'sine', 0.18);
        break;
      case 'volt_field':
      case 'volt_strike':
        this.playTone(920, 210, 0.22, 'square', 0.24);
        this.playTone(1160, 360, 0.16, 'sawtooth', 0.15, 0.03);
        break;
      case 'gale_tornado':
        this.playTone(360, 740, 0.18, 'sine', 0.2);
        this.playTone(740, 340, 0.22, 'triangle', 0.18, 0.08);
        break;
      case 'shadow_clone':
        this.playTone(320, 640, 0.14, 'triangle', 0.18);
        this.playTone(480, 760, 0.16, 'sine', 0.16, 0.05);
        break;
      case 'shadow_spear':
      case 'solar_beam':
        this.playTone(620, 240, 0.2, 'sawtooth', 0.22);
        this.playTone(940, 520, 0.15, 'triangle', 0.18, 0.03);
        break;
      case 'iron_shield':
        this.playTone(220, 440, 0.16, 'triangle', 0.22);
        this.playTone(440, 520, 0.22, 'sine', 0.2, 0.06);
        break;
      case 'iron_slam':
      case 'fire_impact':
        this.playTone(165, 52, 0.24, 'sawtooth', 0.28);
        break;
      case 'solar_heal':
        this.playTone(440, 659, 0.14, 'sine', 0.2);
        this.playTone(659, 880, 0.22, 'sine', 0.22, 0.08);
        break;
      case 'ultimate_fire':
      case 'ultimate_volt':
      case 'ultimate_gale':
      case 'ultimate_shadow':
      case 'ultimate_iron':
      case 'ultimate_solar':
        this.playTone(280, 760, 0.2, 'sawtooth', 0.22);
        this.playTone(560, 1080, 0.26, 'triangle', 0.22, 0.08);
        break;
      default:
        this.playTone(360, 720, 0.14, 'triangle', 0.18);
        break;
    }
  }

  public playCountdown(finalBeep = false): void {
    if (finalBeep) {
      this.playTone(880, 1046, 0.22, 'triangle', 0.28);
    } else {
      this.playTone(520, 520, 0.12, 'triangle', 0.2);
    }
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.18, 'triangle', 0.25, idx * 0.11);
    });
  }

  public playDefeat(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.22, 'sine', 0.24, idx * 0.14);
    });
  }

  public startMenuMusic(): void {
    if (this.musicVolume <= 0.01) return;
    if (this.musicMode === 'menu') return;
    this.stopMusic();
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicMode = 'menu';
    this.stepIndex = 0;
    this.runMusicLoop();
  }

  public startArenaMusic(mapId: ArenaMapId = this.activeMapId): void {
    this.activeMapId = mapId;
    if (this.musicVolume <= 0.01) return;
    if (this.musicMode === 'arena') return;
    this.stopMusic();
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicMode = 'arena';
    this.stepIndex = 0;
    this.runMusicLoop();
  }

  private runMusicLoop(): void {
    const tick = () => {
      if (this.musicMode === 'none') return;
      if (this.musicVolume <= 0.01) {
        this.stopMusic();
        return;
      }
      const c = this.ensureContext();
      if (!c) return;

      const theme =
        this.musicMode === 'menu' ? MENU_THEME : MAP_MUSIC_THEMES[this.activeMapId];
      const now = c.currentTime;
      const note = theme.melody[this.stepIndex % theme.melody.length];
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = theme.wave;
      osc.frequency.setValueAtTime(note, now);
      const baseGain = this.musicMode === 'menu' ? 0.045 : 0.068;
      const mVol = Math.max(0.001, baseGain * this.musicVolume);
      gain.gain.setValueAtTime(mVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.19);

      if (this.stepIndex % 2 === 0) {
        const bNote = theme.bass[(this.stepIndex / 2) % theme.bass.length];
        const bOsc = c.createOscillator();
        const bGain = c.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bNote, now);
        const bVol = Math.max(0.001, (this.musicMode === 'menu' ? 0.055 : 0.085) * this.musicVolume);
        bGain.gain.setValueAtTime(bVol, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        bOsc.connect(bGain);
        bGain.connect(c.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.28);
      }

      this.stepIndex += 1;
      this.musicTimer = window.setTimeout(tick, theme.tempoMs);
    };

    tick();
  }

  public stopMusic(): void {
    this.musicMode = 'none';
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
