import { MUSIC_URL } from '../types/escape';

const DEFAULT_MUSIC_VOLUME = 0.28;
const DUCKED_MUSIC_VOLUME = 0.1;

class ViceSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  private musicAudio: HTMLAudioElement | null = null;
  private musicEnabled = true;
  private musicDucked = false;

  constructor() {
    try {
      const savedSfx = localStorage.getItem('vicenet6_sound');
      if (savedSfx === 'off') this.enabled = false;
      const savedMusic = localStorage.getItem('vicenet6_music');
      if (savedMusic === 'off') this.musicEnabled = false;
    } catch {
      // Ignore storage access issues inside sandboxed frames
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    try {
      localStorage.setItem('vicenet6_sound', next ? 'on' : 'off');
    } catch {
      // Ignore storage issues
    }
    if (next) {
      this.playClick();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  private getMusicAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.musicAudio) {
      const audio = new Audio(MUSIC_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.musicDucked ? DUCKED_MUSIC_VOLUME : DEFAULT_MUSIC_VOLUME;
      this.musicAudio = audio;
    }
    return this.musicAudio;
  }

  /** Starts looping background soundtrack if music is enabled; returns true when playback started. */
  public async ensureMusicStarted(): Promise<boolean> {
    if (!this.musicEnabled) return false;
    const audio = this.getMusicAudio();
    if (!audio) return false;
    audio.volume = this.musicDucked ? DUCKED_MUSIC_VOLUME : DEFAULT_MUSIC_VOLUME;
    if (!audio.paused) return true;
    try {
      await audio.play();
      return true;
    } catch {
      // Autoplay blocked until the user performs an interaction
      return false;
    }
  }

  public setMusicEnabled(next: boolean): void {
    this.musicEnabled = next;
    try {
      localStorage.setItem('vicenet6_music', next ? 'on' : 'off');
    } catch {
      // Ignore storage issues
    }
    const audio = this.getMusicAudio();
    if (!audio) return;
    if (next) {
      audio.volume = this.musicDucked ? DUCKED_MUSIC_VOLUME : DEFAULT_MUSIC_VOLUME;
      void audio.play().catch(() => {
        // Will start on next user gesture
      });
    } else {
      audio.pause();
    }
  }

  /** Softens background soundtrack slightly during the 30-second penalty lockout */
  public setMusicDucked(ducked: boolean): void {
    this.musicDucked = ducked;
    if (this.musicAudio) {
      this.musicAudio.volume = ducked ? DUCKED_MUSIC_VOLUME : DEFAULT_MUSIC_VOLUME;
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    endFreq?: number,
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'sawtooth' ? 1800 : 3200, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Crisp GTA-style menu navigation tick */
  public playHover() {
    this.tone(520, 0, 0.045, 'triangle', 0.04, 590);
  }

  /** Crisp GTA-style menu selection confirm */
  public playClick() {
    this.tone(440, 0, 0.07, 'triangle', 0.09, 660);
    this.tone(880, 0.04, 0.09, 'sine', 0.07);
  }

  /** Modal open synth swell */
  public playOpenModal() {
    this.tone(240, 0, 0.14, 'triangle', 0.08, 420);
    this.tone(480, 0.06, 0.14, 'sine', 0.06, 620);
  }

  /** Modal close cue */
  public playCloseModal() {
    this.tone(360, 0, 0.1, 'triangle', 0.06, 210);
  }

  /** Hint chime */
  public playHint() {
    this.tone(587.33, 0, 0.16, 'sine', 0.08);
    this.tone(880, 0.09, 0.24, 'sine', 0.07);
  }

  /** Single puzzle solved cue */
  public playCorrect() {
    this.tone(392.0, 0, 0.18, 'triangle', 0.11);
    this.tone(493.88, 0.09, 0.2, 'triangle', 0.11);
    this.tone(587.33, 0.18, 0.28, 'sine', 0.12);
    this.tone(783.99, 0.26, 0.42, 'sine', 0.09);
  }

  /** Room cleared warm synth chord ("Mission Passed" vibe) */
  public playRoomCleared() {
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
    notes.forEach((n, i) => {
      this.tone(n, i * 0.07, 0.9, i < 2 ? 'sawtooth' : 'triangle', i < 2 ? 0.055 : 0.075);
    });
    this.tone(130.81, 0, 1.05, 'sine', 0.12);
    this.tone(783.99, 0.42, 0.85, 'sine', 0.08);
  }

  /** Final escape victory progression */
  public playVictory() {
    const sequence = [
      { f: 261.63, t: 0, d: 0.4 },
      { f: 329.63, t: 0.12, d: 0.4 },
      { f: 392.0, t: 0.24, d: 0.45 },
      { f: 523.25, t: 0.38, d: 0.9 },
      { f: 440.0, t: 0.68, d: 0.4 },
      { f: 523.25, t: 0.88, d: 1.25 },
      { f: 659.25, t: 0.92, d: 1.25 },
      { f: 783.99, t: 0.98, d: 1.3 },
    ];
    sequence.forEach((s) => this.tone(s.f, s.t, s.d, 'triangle', 0.085));
    this.tone(130.81, 0.88, 1.4, 'sine', 0.14);
  }

  /** Dramatic GTA-inspired low boom for wrong answer / penalty lockout */
  public playPenaltyStart() {
    this.tone(175, 0, 0.45, 'sawtooth', 0.12, 54);
    this.tone(110, 0.04, 0.85, 'sine', 0.18, 40);
    this.tone(155.56, 0.16, 0.55, 'triangle', 0.08, 72);
  }

  /** Subtle mechanical flip every 5 seconds when the hourglass turns */
  public playHourglassFlip() {
    this.tone(280, 0, 0.09, 'triangle', 0.06, 460);
    this.tone(420, 0.08, 0.11, 'sine', 0.045, 310);
  }

  /** Unlock cue when the 30-second penalty finishes */
  public playPenaltyEnd() {
    this.tone(440, 0, 0.14, 'sine', 0.08);
    this.tone(659.25, 0.11, 0.28, 'sine', 0.09);
  }
}

export const sound = new ViceSoundEngine();
