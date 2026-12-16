import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { AppStateService } from './core/services/app-state.service';
import { GrafiaErrorHandler } from './core/services/notification.service';
import { ThemeService } from './core/services/theme.service';
import { provideGrafiaPersistence } from './infrastructure/repository-providers';

const isElectronEnv =
  typeof window !== 'undefined' &&
  (Boolean(window.grafiaApi?.isDesktop) || window.location.protocol === 'file:');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    isElectronEnv ? provideRouter(routes, withHashLocation()) : provideRouter(routes),
    provideGrafiaPersistence(),
    { provide: ErrorHandler, useClass: GrafiaErrorHandler },
    provideAppInitializer(async () => {
      const appState = inject(AppStateService);
      inject(ThemeService);
      await appState.initialize();
    }),
  ],
};
