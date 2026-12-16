import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Contest } from '../../core/domain';
import { ContestRepository } from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { AudioService } from '../../core/services/audio.service';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';
import { GrafiaLogoComponent } from '../../shared/components/grafia-logo.component';

@Component({
  selector: 'app-welcome',
  standalone: true,
  imports: [RouterLink, GrafiaIconComponent, GrafiaLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="welcome-stage">
      <header class="welcome-top">
        <app-grafia-logo variant="horizontal" surface="dark" [height]="44" />
        <div class="welcome-actions">
          <button
            type="button"
            class="btn-ghost"
            (click)="audio.toggleMusic()"
            [attr.aria-label]="audio.isMusicPlaying() ? 'Silenciar música' : 'Activar música'"
          >
            <app-icon [name]="audio.isMusicPlaying() ? 'Volume2' : 'VolumeX'" [size]="18" />
            <span>{{ audio.isMusicPlaying() ? 'Música activa' : 'Música' }}</span>
          </button>
          <a routerLink="/admin/dashboard" class="btn-outline" (click)="audio.playSfx('click')">
            <app-icon name="LayoutDashboard" [size]="18" />
            <span>Panel administrativo</span>
          </a>
        </div>
      </header>

      <main class="welcome-hero anim-pop-in">
        @if (appState.activeInstitution(); as inst) {
          <div class="host-pill">
            @if (inst.logoUrl) {
              <img [src]="inst.logoUrl" [alt]="inst.name" class="host-logo" />
            } @else {
              <app-icon name="Building2" [size]="16" />
            }
            <span>Anfitrión: <strong>{{ inst.name }}</strong></span>
          </div>
        }

        <h1 class="hero-title">
          El arte de escribir <span class="accent">correctamente.</span>
        </h1>
        <p class="hero-subtitle">
          Plataforma universal multiplataforma para organizar, proyectar y evaluar concursos de
          ortografía en primaria, bachillerato, universidades y organizaciones.
        </p>

        <div class="cta-group">
          <button type="button" class="btn-start" (click)="startDefaultContest()">
            <app-icon name="Play" [size]="24" />
            <span>INICIAR CONCURSO</span>
          </button>
          <a routerLink="/play" class="btn-secondary" (click)="audio.playSfx('click')">
            <app-icon name="Trophy" [size]="20" />
            <span>Elegir concurso</span>
          </a>
        </div>

        <section class="features-strip">
          <div class="feature-card">
            <app-icon name="Layers" [size]="22" />
            <div>
              <h3>Modo Clásico y Competitivo</h3>
              <p>Tablero interactivo de fichas o competencia por rondas con cronómetro y moderación.</p>
            </div>
          </div>
          <div class="feature-card">
            <app-icon name="Palette" [size]="22" />
            <div>
              <h3>Tres perfiles visuales</h3>
              <p>Experiencias adaptadas para Primaria, Bachillerato y Adultos.</p>
            </div>
          </div>
          <div class="feature-card">
            <app-icon name="HardDriveDownload" [size]="22" />
            <div>
              <h3>Web + Escritorio Offline</h3>
              <p>Sincronización en Firebase Web o funcionamiento 100% offline con respaldos JSON.</p>
            </div>
          </div>
        </section>
      </main>

      <footer class="welcome-footer">
        <span>Grafía — Plataforma Universal de Concursos de Ortografía</span>
      </footer>
    </div>
  `,
  styles: `
    .welcome-stage {
      min-height: 100vh;
      background: radial-gradient(circle at 20% 20%, #1e3a8a 0%, #0f172a 60%, #020617 100%);
      color: #f8fafc;
      display: flex;
      flex-direction: column;
      padding: 1.5rem 2rem;
    }
    .welcome-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      max-width: 1200px;
      width: 100%;
      margin: 0 auto;
    }
    .welcome-actions {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .btn-ghost,
    .btn-outline {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.58rem 1rem;
      border-radius: 12px;
      font-weight: 600;
      font-size: 0.9rem;
      cursor: pointer;
      text-decoration: none;
      color: #e2e8f0;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(148, 163, 184, 0.25);
    }
    .welcome-hero {
      flex: 1;
      max-width: 1020px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 2.5rem 0;
    }
    .host-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 999px;
      padding: 0.42rem 1rem;
      margin-bottom: 1.5rem;
      font-size: 0.9rem;
    }
    .host-logo {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      object-fit: cover;
    }
    .hero-title {
      font-size: clamp(2.2rem, 5vw, 3.8rem);
      font-weight: 900;
      line-height: 1.08;
      margin: 0;
      letter-spacing: -0.03em;
    }
    .hero-title .accent {
      color: #fbbf24;
    }
    .hero-subtitle {
      max-width: 660px;
      margin: 1.25rem 0 2rem;
      color: #cbd5e1;
      font-size: 1.12rem;
      line-height: 1.6;
    }
    .cta-group {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 1rem;
      margin-bottom: 3rem;
    }
    .btn-start {
      display: inline-flex;
      align-items: center;
      gap: 0.7rem;
      padding: 1rem 2.2rem;
      border-radius: 16px;
      border: none;
      font-size: 1.15rem;
      font-weight: 800;
      letter-spacing: 0.03em;
      color: #0f172a;
      background: linear-gradient(135deg, #fbbf24, #f59e0b);
      cursor: pointer;
      box-shadow: 0 14px 30px rgba(245, 158, 11, 0.35);
      transition: transform 0.15s ease;
    }
    .btn-start:hover {
      transform: translateY(-2px);
    }
    .btn-secondary {
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      padding: 1rem 1.5rem;
      border-radius: 16px;
      font-size: 1rem;
      font-weight: 700;
      color: #f8fafc;
      text-decoration: none;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.24);
    }
    .features-strip {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 1rem;
      width: 100%;
      text-align: left;
    }
    .feature-card {
      display: flex;
      gap: 0.85rem;
      padding: 1.1rem;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(148, 163, 184, 0.18);
    }
    .feature-card h3 {
      margin: 0 0 0.25rem;
      font-size: 0.98rem;
      font-weight: 700;
    }
    .feature-card p {
      margin: 0;
      font-size: 0.85rem;
      color: #cbd5e1;
      line-height: 1.45;
    }
    .welcome-footer {
      text-align: center;
      color: #94a3b8;
      font-size: 0.82rem;
      padding-top: 1rem;
    }
  `,
})
export class WelcomeComponent {
  readonly appState = inject(AppStateService);
  readonly audio = inject(AudioService);
  private readonly contestRepo = inject(ContestRepository);
  private readonly router = inject(Router);
  readonly starting = signal(false);

  async startDefaultContest(): Promise<void> {
    this.audio.playSfx('click');
    const instId = this.appState.activeInstitution()?.id;
    if (!instId) {
      await this.router.navigate(['/play']);
      return;
    }

    this.starting.set(true);
    try {
      const contests: Contest[] = await this.contestRepo.listByInstitution(instId);
      const target =
        contests.find((c) => c.status === 'in_progress' || c.status === 'scheduled') ??
        contests[0];
      if (target) {
        await this.router.navigate(['/contest', target.id]);
      } else {
        await this.router.navigate(['/admin/contests']);
      }
    } finally {
      this.starting.set(false);
    }
  }
}
