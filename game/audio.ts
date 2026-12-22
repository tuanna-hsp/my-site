import { SceneId } from "./types";

const NOTE_FREQ: Record<string, number> = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, Bb5: 932.33, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51,
};

// Mysterious + adventurous ancient temple loop (32 eighth-note steps, D Dorian/Minor)
const TEMPLE_MELODY: Array<string | null> = [
  "D4", null, "F4", "A4", "G4", null, "F4", "E4",
  "D4", null, "C4", "D4", "E4", null, null, null,
  "D4", null, "F4", "A4", "C5", null, "Bb4", "A4",
  "G4", null, "F4", "E4", "D4", null, null, null,
];

const TEMPLE_ARP: Array<string | null> = [
  "D3", "A3", "F3", "A3", "C3", "G3", "E3", "G3",
  "Bb2", "F3", "D3", "F3", "A2", "E3", "Cs4", "A3",
  "D3", "A3", "F3", "A3", "F3", "C4", "A3", "C4",
  "G3", "D4", "Bb3", "G3", "A3", "E4", "A3", "G3",
];

const TEMPLE_BASS: Array<string | null> = [
  "D2", null, null, "D2", "C2", null, null, null,
  "Bb2", null, null, "Bb2", "A2", null, "A2", null,
  "D2", null, null, "D2", "F2", null, null, null,
  "G2", null, "G2", null, "A2", null, null, null,
];

// Upbeat Tokyo City Pop / Shibuya-kei 16-bit loop (32 eighth-note steps, C Major / Fmaj7-Em7-Dm7-G9)
const TOKYO_LEAD: Array<string | null> = [
  "E5", null, "G5", "A5", "G5", null, "E5", "D5",
  "C5", null, "D5", "E5", "G5", null, null, null,
  "A5", null, "G5", "E5", "D5", "E5", "G5", null,
  "E5", "D5", "C5", "D5", "E5", null, null, null,
];

const TOKYO_CHORDS: Array<string[] | null> = [
  ["F3", "A3", "C4", "E4"], null, null, ["F3", "A3", "C4", "E4"],
  null, null, ["E3", "G3", "B3", "D4"], null,
  ["E3", "G3", "B3", "D4"], null, null, ["E3", "G3", "B3", "D4"],
  null, null, ["D3", "F3", "A3", "C4"], null,
  ["D3", "F3", "A3", "C4"], null, null, ["D3", "F3", "A3", "C4"],
  null, null, ["G3", "B3", "D4", "F4"], null,
  ["G3", "B3", "D4", "F4"], null, ["A3", "C4", "E4", "G4"], null,
  ["G3", "B3", "D4", "F4"], null, null, null,
];

const TOKYO_BASS: Array<string | null> = [
  "F2", null, "F2", "C3", "F2", null, "E2", null,
  "E2", null, "E2", "B2", "E2", null, "D2", null,
  "D2", null, "D2", "A2", "D2", null, "G2", null,
  "G2", "G2", "A2", null, "B2", null, "G2", null,
];

export class RetroAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private unlocked = false;
  private currentScene: SceneId = "temple";
  private stepIndex = 0;
  private bgmTimer: number | null = null;
  private lastStepTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked && this.ctx && this.ctx.state === "running") {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.unlocked = true;
    this.startBgmLoop();
  }

  public setScene(scene: SceneId): void {
    if (this.currentScene === scene) return;
    this.currentScene = scene;
    this.stepIndex = 0;
    if (this.unlocked && !this.muted) {
      this.startBgmLoop();
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.85,
        this.ctx.currentTime,
        0.04
      );
    }
    if (!this.muted) {
      this.unlock();
      this.playInteract();
    }
    return this.muted;
  }

  public destroy(): void {
    this.stopBgmLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  /** Silence everything while the tab is in the background. */
  public setSuspended(suspended: boolean): void {
    if (!this.ctx || !this.unlocked) return;
    if (suspended) this.ctx.suspend().catch(() => {});
    else this.ctx.resume().catch(() => {});
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.42;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.masterGain);

      // Reusable short white-noise buffer for hi-hats / temple shakers / snares
      const len = Math.floor(this.ctx.sampleRate * 0.2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startBgmLoop(): void {
    this.stopBgmLoop();
    if (this.currentScene === "wormhole") {
      return;
    }
    // 8th-note interval: Temple ~112 BPM (268ms), Tokyo ~120 BPM (250ms)
    const intervalMs = this.currentScene === "tokyo" ? 245 : 265;
    this.tickBgm();
    this.bgmTimer = window.setInterval(() => {
      if (!this.muted && this.ctx && this.ctx.state === "running") {
        this.tickBgm();
      }
    }, intervalMs);
  }

  private tickBgm(): void {
    const step = this.stepIndex % 32;
    this.stepIndex = (this.stepIndex + 1) % 32;

    if (this.currentScene === "temple") {
      this.tickTempleStep(step);
    } else if (this.currentScene === "tokyo") {
      this.tickTokyoStep(step);
    }
  }

  private tickTempleStep(step: number): void {
    const mel = TEMPLE_MELODY[step];
    if (mel && NOTE_FREQ[mel]) {
      this.playBgmVoice(NOTE_FREQ[mel], 0.24, "triangle", 0.14, 1600);
      this.playBgmVoice(NOTE_FREQ[mel] * 0.5, 0.2, "square", 0.03, 700);
    }

    const arp = TEMPLE_ARP[step];
    if (arp && NOTE_FREQ[arp]) {
      this.playBgmVoice(NOTE_FREQ[arp], 0.14, "sine", 0.08, 1200);
    }

    const bass = TEMPLE_BASS[step];
    if (bass && NOTE_FREQ[bass]) {
      this.playBgmVoice(NOTE_FREQ[bass], 0.34, "sawtooth", 0.08, 360);
    }

    // Subtle tribal temple tom & shaker rhythm
    if (step % 4 === 0) {
      this.playBgmVoice(110, 0.12, "sine", 0.12, 300, 58);
    } else if (step % 2 === 1) {
      this.playNoise(0.03, 0.025, 3200, this.bgmGain);
    }
  }

  private tickTokyoStep(step: number): void {
    // Sparkling City-Pop lead
    const lead = TOKYO_LEAD[step];
    if (lead && NOTE_FREQ[lead]) {
      this.playBgmVoice(NOTE_FREQ[lead], 0.22, "square", 0.065, 2200);
      this.playBgmVoice(NOTE_FREQ[lead] * 2, 0.12, "sine", 0.03, 3200);
    }

    // Lush electric-piano city pop chord stabs
    const chord = TOKYO_CHORDS[step];
    if (chord) {
      for (const note of chord) {
        if (NOTE_FREQ[note]) {
          this.playBgmVoice(NOTE_FREQ[note], 0.42, "triangle", 0.055, 1400);
        }
      }
    }

    // Funky Tokyo slap-synth bassline
    const bass = TOKYO_BASS[step];
    if (bass && NOTE_FREQ[bass]) {
      this.playBgmVoice(NOTE_FREQ[bass], 0.19, "sawtooth", 0.11, 520);
    }

    // Crisp city-pop kick, snare, hi-hat
    if (step % 4 === 0) {
      this.playBgmVoice(140, 0.11, "sine", 0.16, 400, 48);
    }
    if (step % 8 === 4) {
      this.playNoise(0.09, 0.075, 1800, this.bgmGain);
    }
    if (step % 2 === 1) {
      this.playNoise(0.03, 0.035, 6500, this.bgmGain);
    }
  }

  private playBgmVoice(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    cutoff: number,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(24, endFreq),
        now + duration
      );
    }

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(
    duration: number,
    volume: number,
    highpassFreq: number,
    dest: AudioNode | null
  ): void {
    if (!this.ctx || !this.noiseBuffer || !dest) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(highpassFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    src.start(now);
    src.stop(now + duration + 0.01);
  }

  private playSfxTone(
    freq: number,
    duration: number,
    type: OscillatorType = "square",
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playStep(inTokyo = false): void {
    const now = performance.now();
    if (now - this.lastStepTime < 210) return;
    this.lastStepTime = now;
    const base = inTokyo ? 230 : 135;
    const jitter = Math.random() * 25;
    this.playSfxTone(base + jitter, 0.035, "triangle", 0.035, 0, base * 0.65);
  }

  public playIdol(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playSfxTone(n, 0.14, "square", 0.075, idx * 0.07);
    });
  }

  public playSwitch(): void {
    this.playSfxTone(196, 0.12, "square", 0.07, 0, 140);
    this.playSfxTone(392, 0.16, "triangle", 0.085, 0.1);
    this.playSfxTone(587.33, 0.24, "square", 0.075, 0.2);
  }

  public playBoulderRumble(): void {
    this.playSfxTone(92, 0.28, "sawtooth", 0.08, 0, 52);
    this.playSfxTone(68, 0.34, "triangle", 0.09, 0.12, 44);
  }

  public playBump(): void {
    this.playSfxTone(220, 0.14, "sawtooth", 0.09, 0, 75);
    this.playSfxTone(130, 0.18, "square", 0.07, 0.08, 65);
  }

  public playWarp(): void {
    // Cosmic rising arpeggio + lush sci-fi swell (no year ticks)
    const steps = [196, 261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.51];
    steps.forEach((n, idx) => {
      this.playSfxTone(n, 0.22, "sawtooth", 0.055, idx * 0.13, n * 1.18);
      this.playSfxTone(n * 0.5, 0.25, "sine", 0.06, idx * 0.13, n * 0.75);
    });
    this.playSfxTone(220, 1.3, "sine", 0.08, 0.6, 880);
  }

  public playTokyoArrive(): void {
    const chord = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
    chord.forEach((n, idx) => {
      this.playSfxTone(n, 0.32, "triangle", 0.065, idx * 0.055);
    });
  }

  public playInteract(): void {
    this.playSfxTone(660, 0.07, "square", 0.055, 0);
    this.playSfxTone(880, 0.09, "square", 0.055, 0.055);
  }

  public playVending(): void {
    this.playSfxTone(784, 0.08, "square", 0.06, 0);
    this.playSfxTone(987.77, 0.08, "square", 0.06, 0.08);
    this.playSfxTone(1174.66, 0.14, "square", 0.06, 0.16);
    this.playSfxTone(130, 0.12, "triangle", 0.08, 0.3, 90);
  }

  public playBark(): void {
    this.playSfxTone(520, 0.06, "square", 0.06, 0, 680);
    this.playSfxTone(600, 0.08, "square", 0.06, 0.09, 440);
  }

  public playDash(): void {
    this.playSfxTone(320, 0.12, "triangle", 0.09, 0, 780);
  }

  public playStairs(): void {
    [392, 329.63, 261.63, 196].forEach((n, i) => {
      this.playSfxTone(n, 0.12, "triangle", 0.08, i * 0.09);
    });
  }

  public playCrash(): void {
    this.playSfxTone(110, 0.4, "sawtooth", 0.12, 0, 34);
    this.playNoise(0.2, 0.2, 400, this.sfxGain);
  }

  public playFanfare(): void {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((n, i) => {
      this.playSfxTone(n, 0.18, "square", 0.07, i * 0.11);
    });
  }

  public playTalk(): void {
    [0, 1, 2].forEach((i) => {
      this.playSfxTone(420 + Math.random() * 160, 0.04, "square", 0.04, i * 0.06);
    });
  }
}
