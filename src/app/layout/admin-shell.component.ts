import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SelectModule } from 'primeng/select';
import { AppStateService } from '../core/services/app-state.service';
import { AudioService } from '../core/services/audio.service';
import { AppAuthService } from '../infrastructure/firebase/firebase-auth.service';
import { GrafiaIconComponent, GrafiaIconName } from '../shared/components/grafia-icon.component';
import { GrafiaLogoComponent } from '../shared/components/grafia-logo.component';

interface NavItem {
  label: string;
  route: string;
  icon: GrafiaIconName;
}

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    SelectModule,
    GrafiaIconComponent,
    GrafiaLogoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell-layout" [class.sidebar-collapsed]="collapsed()">
      <aside class="sidebar" [class.mobile-open]="mobileOpen()">
        <div class="sidebar-header">
          <a routerLink="/inicio" class="brand-link" title="Ir a portada">
            <app-grafia-logo [variant]="collapsed() ? 'compact' : 'horizontal'" surface="dark" [height]="36" />
          </a>
          <button
            type="button"
            class="icon-btn mobile-close"
            (click)="mobileOpen.set(false)"
            aria-label="Cerrar menú"
          >
            <app-icon name="X" [size]="18" />
          </button>
        </div>

        <nav class="nav-list" aria-label="Navegación principal">
          @for (item of navItems; track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="active"
              class="nav-item"
              (click)="mobileOpen.set(false)"
            >
              <app-icon [name]="item.icon" [size]="19" />
              @if (!collapsed()) {
                <span>{{ item.label }}</span>
              }
            </a>
          }
        </nav>

        <div class="sidebar-footer">
          <div class="runtime-badge" [title]="runtimeLabel()">
            <app-icon name="ShieldCheck" [size]="16" />
            @if (!collapsed()) {
              <span>{{ runtimeLabel() }}</span>
            }
          </div>
          <button
            type="button"
            class="collapse-btn"
            (click)="collapsed.set(!collapsed())"
            [title]="collapsed() ? 'Expandir barra lateral' : 'Contraer barra lateral'"
          >
            <app-icon [name]="collapsed() ? 'ArrowRight' : 'ArrowLeft'" [size]="16" />
            @if (!collapsed()) {
              <span>Contraer</span>
            }
          </button>
        </div>
      </aside>

      <div class="shell-main">
        <header class="topbar">
          <div class="topbar-left">
            <button
              type="button"
              class="icon-btn mobile-menu-btn"
              (click)="mobileOpen.set(true)"
              aria-label="Abrir menú"
            >
              <app-icon name="Menu" [size]="20" />
            </button>

            <div class="inst-switcher">
              <app-icon name="Building2" [size]="17" />
              <p-select
                [options]="appState.institutions()"
                optionLabel="name"
                optionValue="id"
                [ngModel]="appState.activeInstitution()?.id"
                (ngModelChange)="onInstitutionChange($event)"
                placeholder="Institución activa"
                styleClass="inst-select"
              />
            </div>
          </div>

          <div class="topbar-right">
            <a routerLink="/play" class="stage-cta">
              <app-icon name="Play" [size]="16" />
              <span>Ir al escenario</span>
            </a>

            <button
              type="button"
              class="icon-btn"
              (click)="audio.toggleMusic()"
              [title]="audio.isMusicPlaying() ? 'Pausar música ambiental' : 'Reproducir música ambiental'"
            >
              <app-icon [name]="audio.isMusicPlaying() ? 'Volume2' : 'VolumeX'" [size]="18" />
            </button>

            @if (auth.isFirebaseConfigured && auth.currentUser()) {
              <button
                type="button"
                class="icon-btn"
                (click)="logout()"
                title="Cerrar sesión"
              >
                <app-icon name="LogOut" [size]="18" />
              </button>
            }
          </div>
        </header>

        <main class="shell-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    .shell-layout {
      display: grid;
      grid-template-columns: 260px 1fr;
      min-height: 100vh;
      transition: grid-template-columns 0.2s ease;
    }
    .shell-layout.sidebar-collapsed {
      grid-template-columns: 78px 1fr;
    }
    .sidebar {
      background: #0f172a;
      color: #f8fafc;
      display: flex;
      flex-direction: column;
      padding: 1rem 0.85rem;
      position: sticky;
      top: 0;
      height: 100vh;
      z-index: 30;
    }
    .sidebar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.25rem 0.35rem 1.25rem;
      border-bottom: 1px solid rgba(148, 163, 184, 0.18);
    }
    .brand-link {
      display: inline-flex;
      text-decoration: none;
    }
    .nav-list {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      margin-top: 1rem;
      flex: 1;
      overflow-y: auto;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.68rem 0.85rem;
      border-radius: 11px;
      color: #cbd5e1;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.91rem;
      transition: background 0.15s, color 0.15s;
    }
    .nav-item:hover {
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
    }
    .nav-item.active {
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      color: #ffffff;
      box-shadow: 0 6px 14px rgba(37, 99, 235, 0.28);
    }
    .sidebar-footer {
      border-top: 1px solid rgba(148, 163, 184, 0.18);
      padding-top: 0.85rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .runtime-badge {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.76rem;
      color: #93c5fd;
      background: rgba(37, 99, 235, 0.16);
      padding: 0.45rem 0.7rem;
      border-radius: 8px;
      font-weight: 600;
    }
    .collapse-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: transparent;
      border: 1px solid rgba(148, 163, 184, 0.22);
      color: #cbd5e1;
      border-radius: 8px;
      padding: 0.45rem 0.7rem;
      cursor: pointer;
      font-size: 0.82rem;
    }
    .shell-main {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .topbar {
      background: #ffffff;
      border-bottom: 1px solid var(--grafia-border);
      padding: 0.75rem 1.5rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      position: sticky;
      top: 0;
      z-index: 20;
    }
    .topbar-left,
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .inst-switcher {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--grafia-primary-dark);
    }
    :host ::ng-deep .inst-select {
      min-width: 220px;
    }
    .stage-cta {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      background: linear-gradient(135deg, #f59e0b, #ea580c);
      color: #ffffff;
      text-decoration: none;
      font-weight: 700;
      font-size: 0.86rem;
      padding: 0.52rem 0.95rem;
      border-radius: 10px;
      box-shadow: 0 4px 12px rgba(234, 88, 12, 0.24);
    }
    .icon-btn {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      border: 1px solid var(--grafia-border);
      background: #ffffff;
      color: var(--grafia-ink);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .mobile-menu-btn,
    .mobile-close {
      display: none;
    }
    .shell-content {
      padding: 1.5rem;
      max-width: 1440px;
      width: 100%;
      margin: 0 auto;
    }
    @media (max-width: 960px) {
      .shell-layout,
      .shell-layout.sidebar-collapsed {
        grid-template-columns: 1fr;
      }
      .sidebar {
        position: fixed;
        left: -280px;
        width: 260px;
        transition: left 0.22s ease;
      }
      .sidebar.mobile-open {
        left: 0;
      }
      .mobile-menu-btn,
      .mobile-close {
        display: inline-flex;
      }
      .collapse-btn {
        display: none;
      }
      .shell-content {
        padding: 1rem;
      }
    }
  `,
})
export class AdminShellComponent {
  readonly appState = inject(AppStateService);
  readonly audio = inject(AudioService);
  readonly auth = inject(AppAuthService);
  private readonly router = inject(Router);

  readonly collapsed = signal(false);
  readonly mobileOpen = signal(false);

  readonly runtimeLabel = computed(() => {
    switch (this.appState.runtimeMode) {
      case 'electron-json':
        return 'Escritorio Offline (JSON)';
      case 'firebase-web':
        return 'Nube Firebase Web';
      default:
        return 'Web Local (Navegador)';
    }
  });

  readonly navItems: NavItem[] = [
    { label: 'Dashboard', route: '/admin/dashboard', icon: 'LayoutDashboard' },
    { label: 'Instituciones', route: '/admin/institutions', icon: 'Building2' },
    { label: 'Banco de palabras', route: '/admin/words', icon: 'BookOpen' },
    { label: 'Concursos', route: '/admin/contests', icon: 'Trophy' },
    { label: 'Participantes', route: '/admin/participants', icon: 'Users' },
    { label: 'Reportes', route: '/admin/reports', icon: 'BarChart3' },
    { label: 'Respaldos', route: '/admin/backups', icon: 'HardDriveDownload' },
    { label: 'Configuración', route: '/admin/settings', icon: 'Settings' },
  ];

  async onInstitutionChange(institutionId: string): Promise<void> {
    if (!institutionId) return;
    await this.appState.setActiveInstitution(institutionId);
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/auth']);
  }
}
