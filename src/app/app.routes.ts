import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'inicio',
    loadComponent: () =>
      import('./features/welcome/welcome.component').then((m) => m.WelcomeComponent),
  },
  {
    path: 'auth',
    loadComponent: () => import('./features/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: 'play',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/competition/contest-launcher.component').then(
        (m) => m.ContestLauncherComponent,
      ),
  },
  {
    path: 'contest/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/competition/contest-stage.component').then((m) => m.ContestStageComponent),
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/admin-shell.component').then((m) => m.AdminShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'institutions',
        loadComponent: () =>
          import('./features/institutions/institutions.component').then(
            (m) => m.InstitutionsComponent,
          ),
      },
      {
        path: 'words',
        loadComponent: () =>
          import('./features/words/words.component').then((m) => m.WordsComponent),
      },
      {
        path: 'contests',
        loadComponent: () =>
          import('./features/contests/contests.component').then((m) => m.ContestsComponent),
      },
      {
        path: 'participants',
        loadComponent: () =>
          import('./features/participants/participants.component').then(
            (m) => m.ParticipantsComponent,
          ),
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./features/reports/reports.component').then((m) => m.ReportsComponent),
      },
      {
        path: 'backups',
        loadComponent: () =>
          import('./features/backups/backups.component').then((m) => m.BackupsComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  { path: '**', redirectTo: 'inicio' },
];
