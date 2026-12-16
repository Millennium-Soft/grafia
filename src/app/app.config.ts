import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { AppStateService } from './core/services/app-state.service';
import { GrafiaErrorHandler } from './core/services/notification.service';
import { ThemeService } from './core/services/theme.service';
import { provideGrafiaPersistence } from './infrastructure/repository-providers';

const GrafiaPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{blue.50}',
      100: '{blue.100}',
      200: '{blue.200}',
      300: '{blue.300}',
      400: '{blue.400}',
      500: '{blue.600}',
      600: '{blue.700}',
      700: '{blue.800}',
      800: '{blue.900}',
      900: '{blue.950}',
    },
  },
});

const isElectronEnv =
  typeof window !== 'undefined' &&
  (Boolean(window.grafiaApi?.isDesktop) || window.location.protocol === 'file:');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    isElectronEnv ? provideRouter(routes, withHashLocation()) : provideRouter(routes),
    providePrimeNG({
      theme: {
        preset: GrafiaPreset,
        options: {
          darkModeSelector: '.grafia-dark',
        },
      },
    }),
    provideGrafiaPersistence(),
    MessageService,
    ConfirmationService,
    { provide: ErrorHandler, useClass: GrafiaErrorHandler },
    provideAppInitializer(async () => {
      const appState = inject(AppStateService);
      inject(ThemeService);
      await appState.initialize();
    }),
  ],
};
