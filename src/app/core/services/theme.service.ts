import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Institution, VisualProfile } from '../domain';
import { AppStateService } from './app-state.service';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly appState = inject(AppStateService);

  private readonly overrideProfileSignal = signal<VisualProfile | null>(null);
  readonly currentProfile = signal<VisualProfile>('bachillerato');

  constructor() {
    effect(() => {
      const override = this.overrideProfileSignal();
      const baseProfile = this.appState.activeProfile();
      const effective = override ?? baseProfile;
      this.currentProfile.set(effective);
      this.applyToDom(effective, this.appState.activeInstitution());
    });
  }

  setStageProfileOverride(profile: VisualProfile | null): void {
    this.overrideProfileSignal.set(profile);
  }

  suggestProfileFromCategory(categoryOrLevel: string): VisualProfile {
    const normalized = categoryOrLevel.toLowerCase();
    if (normalized.includes('primaria') || normalized.includes('infantil') || normalized.includes('niñ')) {
      return 'primaria';
    }
    if (
      normalized.includes('adult') ||
      normalized.includes('univers') ||
      normalized.includes('empres') ||
      normalized.includes('profesional')
    ) {
      return 'adultos';
    }
    return 'bachillerato';
  }

  private applyToDom(profile: VisualProfile, institution: Institution | null): void {
    const root = this.document.documentElement;
    root.setAttribute('data-theme-profile', profile);

    const settings = this.appState.settings();
    const systemReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.setAttribute('data-reduced-motion', String(Boolean(settings?.reducedMotion || systemReduced)));
    root.setAttribute('data-high-contrast', String(Boolean(settings?.highContrast)));

    if (institution) {
      root.style.setProperty('--inst-primary', institution.branding.primaryColor || '#1E3A8A');
      root.style.setProperty('--inst-secondary', institution.branding.secondaryColor || '#0F172A');
      root.style.setProperty('--inst-accent', institution.branding.accentColor || '#F59E0B');
    }
  }
}
