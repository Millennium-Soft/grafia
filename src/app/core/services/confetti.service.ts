import { Injectable, inject } from '@angular/core';
import confetti from 'canvas-confetti';
import { AppStateService } from './app-state.service';

@Injectable({ providedIn: 'root' })
export class ConfettiService {
  private readonly appState = inject(AppStateService);

  celebrate(intense = false): void {
    const reducedBySetting = this.appState.settings()?.reducedMotion ?? false;
    const reducedByOs =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedBySetting || reducedByOs || typeof document === 'undefined') {
      return;
    }

    try {
      const probe = document.createElement('canvas');
      if (typeof probe.getContext !== 'function' || !probe.getContext('2d')) {
        return;
      }
      void confetti({
        particleCount: intense ? 110 : 55,
        spread: intense ? 85 : 60,
        origin: { y: 0.65 },
        colors: ['#2563EB', '#F59E0B', '#10B981', '#EC4899', '#8B5CF6'],
      });
    } catch {
      // Ignore in non-canvas environments
    }
  }
}
