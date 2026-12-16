import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AppStateService } from './app-state.service';

export type SoundEffectType = 'click' | 'back' | 'pop' | 'beep' | 'correct' | 'wrong' | 'celebrate';

@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly appState = inject(AppStateService);

  private musicElement: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private readonly isMusicPlayingSignal = signal(false);

  readonly isMusicPlaying = this.isMusicPlayingSignal.asReadonly();
  readonly musicEnabled = computed(() => this.appState.settings()?.musicEnabled ?? true);
  readonly sfxEnabled = computed(() => this.appState.settings()?.sfxEnabled ?? true);
  readonly musicVolume = computed(() => this.appState.settings()?.musicVolume ?? 0.45);
  readonly sfxVolume = computed(() => this.appState.settings()?.sfxVolume ?? 0.8);

  constructor() {
    effect(() => {
      const enabled = this.musicEnabled();
      const volume = this.musicVolume();
      if (this.musicElement) {
        this.musicElement.volume = Math.max(0, Math.min(1, volume));
        if (!enabled && !this.musicElement.paused) {
          this.stopMusic();
        }
      }
    });
  }

  async startMusic(): Promise<void> {
    if (!this.musicEnabled()) return;
    if (typeof Audio === 'undefined') return;

    if (!this.musicElement) {
      this.musicElement = new Audio('assets/audio/Suspenso.mp3');
      this.musicElement.loop = true;
    }
    this.musicElement.volume = Math.max(0, Math.min(1, this.musicVolume()));
    try {
      await this.musicElement.play();
      this.isMusicPlayingSignal.set(true);
    } catch {
      // Autoplay blocked until user interaction; keep silent gracefully
      this.isMusicPlayingSignal.set(false);
    }
  }

  stopMusic(): void {
    if (this.musicElement) {
      this.musicElement.pause();
      this.musicElement.currentTime = 0;
    }
    this.isMusicPlayingSignal.set(false);
  }

  async toggleMusic(): Promise<void> {
    if (this.isMusicPlayingSignal()) {
      this.stopMusic();
    } else {
      await this.startMusic();
    }
  }

  playSfx(type: SoundEffectType): void {
    if (!this.sfxEnabled()) return;
    const volume = Math.max(0, Math.min(1, this.sfxVolume()));

    const fileMap: Partial<Record<SoundEffectType, string>> = {
      click: 'assets/audio/boton.mp3',
      back: 'assets/audio/Boton1.mp3',
      pop: 'assets/audio/Pop.mp3',
      beep: 'assets/audio/Beep.mp3',
    };

    const assetPath = fileMap[type];
    if (assetPath && typeof Audio !== 'undefined') {
      const audio = new Audio(assetPath);
      audio.volume = volume;
      void audio.play().catch(() => undefined);
      return;
    }

    this.playSynthesizedTone(type, volume);
  }

  private playSynthesizedTone(type: SoundEffectType, volume: number): void {
    if (typeof window === 'undefined') return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    try {
      if (!this.audioCtx) {
        this.audioCtx = new Ctx();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      const now = this.audioCtx.currentTime;

      if (type === 'correct') {
        this.scheduleNote(523.25, now, 0.12, 'triangle', volume * 0.35);
        this.scheduleNote(659.25, now + 0.1, 0.14, 'triangle', volume * 0.35);
        this.scheduleNote(783.99, now + 0.2, 0.24, 'triangle', volume * 0.4);
      } else if (type === 'wrong') {
        this.scheduleNote(240, now, 0.18, 'sawtooth', volume * 0.22);
        this.scheduleNote(180, now + 0.15, 0.28, 'sawtooth', volume * 0.22);
      } else if (type === 'celebrate') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          this.scheduleNote(freq, now + idx * 0.09, 0.25, 'sine', volume * 0.35);
        });
      }
    } catch {
      // Ignore Web Audio errors in headless test environments
    }
  }

  private scheduleNote(
    frequency: number,
    startTime: number,
    duration: number,
    wave: OscillatorType,
    gainLevel: number,
  ): void {
    if (!this.audioCtx) return;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(frequency, startTime);
    gain.gain.setValueAtTime(gainLevel, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }
}
