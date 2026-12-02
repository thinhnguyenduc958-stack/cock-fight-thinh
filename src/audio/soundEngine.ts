import {GameSettings} from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicVolume = 0.45;
  private sfxVolume = 0.75;
  private musicTimer: number | null = null;
  private musicPlaying = false;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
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
    this.ensureContext();
  }

  public applySettings(settings: GameSettings): void {
    this.musicVolume = settings.musicVolume;
    this.sfxVolume = settings.sfxVolume;
    if (this.musicVolume <= 0.01 && this.musicPlaying) {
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
    this.playTone(540, 720, 0.06, 'triangle', 0.18);
  }

  public playPurchase(): void {
    this.playTone(523, 659, 0.09, 'triangle', 0.22, 0);
    this.playTone(659, 784, 0.1, 'triangle', 0.22, 0.07);
    this.playTone(784, 1046, 0.16, 'sine', 0.24, 0.14);
  }

  public playAttack(): void {
    this.playTone(420, 180, 0.09, 'triangle', 0.24);
  }

  public playHit(critical = false): void {
    if (critical) {
      this.playTone(220, 85, 0.14, 'sawtooth', 0.28);
      this.playTone(620, 880, 0.12, 'square', 0.15, 0.02);
    } else {
      this.playTone(190, 75, 0.11, 'square', 0.22);
    }
  }

  public playDodge(): void {
    this.playTone(300, 620, 0.11, 'sine', 0.2);
  }

  public playSkill(): void {
    this.playTone(330, 880, 0.18, 'sawtooth', 0.2);
    this.playTone(520, 1040, 0.24, 'triangle', 0.22, 0.06);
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

  public startArenaMusic(): void {
    if (this.musicPlaying || this.musicVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.musicPlaying = true;
    this.stepIndex = 0;

    // Cheerful bouncy cartoon farm battle bass/melody pattern
    const melody = [392, 440, 493.88, 587.33, 523.25, 493.88, 440, 392, 329.63, 392, 440, 523.25, 493.88, 440, 392, 329.63];
    const bass = [196, 196, 246.94, 246.94, 261.63, 261.63, 196, 196];

    const tick = () => {
      if (!this.musicPlaying) return;
      if (this.musicVolume <= 0.01) {
        this.stopMusic();
        return;
      }
      const c = this.ensureContext();
      if (!c) return;

      const now = c.currentTime;
      const note = melody[this.stepIndex % melody.length];
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, now);
      const mVol = Math.max(0.001, 0.075 * this.musicVolume);
      gain.gain.setValueAtTime(mVol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.2);

      if (this.stepIndex % 2 === 0) {
        const bNote = bass[(this.stepIndex / 2) % bass.length];
        const bOsc = c.createOscillator();
        const bGain = c.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bNote, now);
        const bVol = Math.max(0.001, 0.09 * this.musicVolume);
        bGain.gain.setValueAtTime(bVol, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        bOsc.connect(bGain);
        bGain.connect(c.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.3);
      }

      this.stepIndex += 1;
      this.musicTimer = window.setTimeout(tick, 220);
    };

    tick();
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
