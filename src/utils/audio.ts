// Web Audio API 8-bit / 16-bit Sound Synthesizer & Retro Chiptune BGM Engine

class SoundSystem {
  private ctx: AudioContext | null = null;
  private sfxVolume: number = 0.5;
  private bgmVolume: number = 0.3;
  private isMuted: boolean = false;
  private isBgmPlaying: boolean = false;
  private bgmTimer: number | null = null;
  private bgmStep: number = 0;

  constructor() {
    // AudioContext will be initialized on first user interaction
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
  }

  public setBgmVolume(vol: number) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.isMuted && this.isBgmPlaying) {
      this.stopBgm();
      this.isBgmPlaying = true; // remember intent
    } else if (!this.isMuted && this.isBgmPlaying) {
      this.startBgm();
    }
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public getBgmPlaying(): boolean {
    return this.isBgmPlaying;
  }

  public playSfx(
    type: 'slash' | 'hit' | 'dash' | 'coin' | 'eat' | 'shoot' | 'crit' | 'chest' | 'jump' | 'boss_roar' | 'player_hurt' | 'victory' | 'combo' | 'burn' | 'freeze',
    param?: number
  ) {
    if (this.isMuted || this.sfxVolume <= 0) return;
    this.initCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    const masterGain = this.sfxVolume;

    switch (type) {
      case 'combo': {
        const combo = Math.min(30, param || 1);
        const baseFreq = 440 + combo * 28;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.3, now + 0.08);
        gain.gain.setValueAtTime(0.2 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
        break;
      }
      case 'burn': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.linearRampToValueAtTime(140, now + 0.15);
        gain.gain.setValueAtTime(0.18 * masterGain, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }
      case 'freeze': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1320, now + 0.06);
        osc.frequency.setValueAtTime(1760, now + 0.12);
        gain.gain.setValueAtTime(0.25 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
        break;
      }
      case 'slash': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(70, now + 0.1);
        gain.gain.setValueAtTime(0.3 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'hit': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.linearRampToValueAtTime(30, now + 0.13);
        gain.gain.setValueAtTime(0.4 * masterGain, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.13);
        osc.start(now);
        osc.stop(now + 0.13);
        break;
      }
      case 'crit': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(550, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
        gain.gain.setValueAtTime(0.5 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
        break;
      }
      case 'dash': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(650, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.14);
        gain.gain.setValueAtTime(0.25 * masterGain, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      }
      case 'jump': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(360, now + 0.1);
        gain.gain.setValueAtTime(0.15 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'shoot': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(700, now);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.11);
        gain.gain.setValueAtTime(0.25 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.11);
        break;
      }
      case 'coin': {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(988, now);
        osc.frequency.setValueAtTime(1318, now + 0.07);
        gain.gain.setValueAtTime(0.22 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
        break;
      }
      case 'eat': {
        osc.type = 'square';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.setValueAtTime(480, now + 0.07);
        osc.frequency.setValueAtTime(640, now + 0.14);
        gain.gain.setValueAtTime(0.25 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
        break;
      }
      case 'chest': {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(261.6, now);
        osc.frequency.setValueAtTime(329.6, now + 0.08);
        osc.frequency.setValueAtTime(392.0, now + 0.16);
        osc.frequency.setValueAtTime(523.2, now + 0.24);
        gain.gain.setValueAtTime(0.3 * masterGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
        break;
      }
      case 'player_hurt': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.linearRampToValueAtTime(50, now + 0.15);
        gain.gain.setValueAtTime(0.35 * masterGain, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      }
      case 'boss_roar': {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.linearRampToValueAtTime(45, now + 0.4);
        gain.gain.setValueAtTime(0.45 * masterGain, now);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
        break;
      }
      case 'victory': {
        osc.type = 'triangle';
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          const oscN = this.ctx!.createOscillator();
          const gainN = this.ctx!.createGain();
          oscN.connect(gainN);
          gainN.connect(this.ctx!.destination);
          oscN.type = 'square';
          oscN.frequency.setValueAtTime(freq, now + idx * 0.08);
          gainN.gain.setValueAtTime(0.2 * masterGain, now + idx * 0.08);
          gainN.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.2);
          oscN.start(now + idx * 0.08);
          oscN.stop(now + idx * 0.08 + 0.2);
        });
        break;
      }
    }
  }

  // Chiptune BGM generator using nostalgic 8-bit scale
  public toggleBgm(): boolean {
    if (this.isBgmPlaying) {
      this.stopBgm();
      this.isBgmPlaying = false;
    } else {
      this.startBgm();
      this.isBgmPlaying = true;
    }
    return this.isBgmPlaying;
  }

  public startBgm() {
    this.initCtx();
    if (this.bgmTimer) return;
    this.isBgmPlaying = true;
    this.bgmStep = 0;

    // A classic mysterious Dungeon Synth arpeggio sequence in D minor
    const bassline = [146.83, 146.83, 174.61, 164.81, 130.81, 146.83, 164.81, 110.00];
    const melody = [293.66, 349.23, 440.00, 392.00, 349.23, 293.66, 261.63, 220.00];

    const stepDuration = 180; // ms per step

    this.bgmTimer = window.setInterval(() => {
      if (this.isMuted || this.bgmVolume <= 0 || !this.ctx) return;
      const now = this.ctx.currentTime;

      // Bass note
      const bassFreq = bassline[this.bgmStep % bassline.length];
      const bassOsc = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      bassGain.gain.setValueAtTime(0.12 * this.bgmVolume, now);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      bassOsc.connect(bassGain);
      bassGain.connect(this.ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.16);

      // Lead note on alternate steps
      if (this.bgmStep % 2 === 0) {
        const leadFreq = melody[(Math.floor(this.bgmStep / 2)) % melody.length];
        const leadOsc = this.ctx.createOscillator();
        const leadGain = this.ctx.createGain();
        leadOsc.type = 'sine';
        leadOsc.frequency.setValueAtTime(leadFreq, now);
        leadGain.gain.setValueAtTime(0.09 * this.bgmVolume, now);
        leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        leadOsc.connect(leadGain);
        leadGain.connect(this.ctx.destination);
        leadOsc.start(now);
        leadOsc.stop(now + 0.3);
      }

      this.bgmStep = (this.bgmStep + 1) % 64;
    }, stepDuration);
  }

  public stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const sound = new SoundSystem();
