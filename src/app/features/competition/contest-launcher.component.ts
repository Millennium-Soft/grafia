import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Contest } from '../../core/domain';
import { ContestRepository } from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { AudioService } from '../../core/services/audio.service';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';
import { GrafiaLogoComponent } from '../../shared/components/grafia-logo.component';

@Component({
  selector: 'app-contest-launcher',
  standalone: true,
  imports: [DatePipe, RouterLink, GrafiaIconComponent, GrafiaLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="launcher-page">
      <header class="launcher-head">
        <a routerLink="/inicio" class="back-link">
          <app-icon name="ArrowLeft" [size]="18" />
          <span>Portada</span>
        </a>
        <app-grafia-logo variant="horizontal" surface="dark" [height]="38" />
        <a routerLink="/admin/dashboard" class="admin-link">
          <app-icon name="Settings" [size]="17" />
          <span>Administrar</span>
        </a>
      </header>

      <main class="launcher-body">
        <h1>Selecciona un concurso para iniciar</h1>
        <p class="subtitle">
          Institución activa: <strong>{{ appState.activeInstitution()?.name }}</strong>
        </p>

        <div class="launcher-grid">
          @for (c of contests(); track c.id) {
            <article class="launch-card">
              <div class="launch-meta">
                <span class="pill">{{ c.engineType === 'classic' ? 'Modo Clásico' : 'Modo Competitivo' }}</span>
                <span class="pill profile">{{ c.visualProfile }}</span>
              </div>
              <h2>{{ c.name }}</h2>
              <p>{{ c.description || c.category }}</p>
              <div class="stats">
                <span>{{ c.wordIds.length }} palabras</span>
                <span>{{ c.participantIds.length }} participantes</span>
                <span>{{ c.scheduledDate | date: 'dd/MM/yyyy' }}</span>
              </div>
              <a [routerLink]="['/contest', c.id]" class="go-btn" (click)="audio.playSfx('click')">
                <app-icon name="Play" [size]="18" />
                <span>Abrir escenario</span>
              </a>
            </article>
          } @empty {
            <div class="empty-card">
              <p>No hay concursos configurados en esta institución todavía.</p>
              <a routerLink="/admin/contests" class="go-btn">Crear primer concurso</a>
            </div>
          }
        </div>
      </main>
    </div>
  `,
  styles: `
    .launcher-page {
      min-height: 100vh;
      background: linear-gradient(150deg, #0f172a 0%, #1e293b 60%, #1e3a8a 100%);
      color: #f8fafc;
      padding: 1.5rem 2rem;
    }
    .launcher-head {
      max-width: 1200px;
      margin: 0 auto 2rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .back-link,
    .admin-link {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      color: #e2e8f0;
      text-decoration: none;
      padding: 0.5rem 0.9rem;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(148, 163, 184, 0.2);
      font-weight: 600;
    }
    .launcher-body {
      max-width: 1120px;
      margin: 0 auto;
    }
    h1 {
      margin: 0;
      font-size: 2rem;
      font-weight: 800;
    }
    .subtitle {
      color: #cbd5e1;
      margin: 0.4rem 0 2rem;
    }
    .launcher-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
      gap: 1.25rem;
    }
    .launch-card,
    .empty-card {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(148, 163, 184, 0.22);
      border-radius: 18px;
      padding: 1.35rem;
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
      backdrop-filter: blur(8px);
    }
    .launch-meta {
      display: flex;
      gap: 0.45rem;
    }
    .pill {
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      background: rgba(37, 99, 235, 0.35);
      color: #bfdbfe;
      text-transform: capitalize;
    }
    .pill.profile {
      background: rgba(245, 158, 11, 0.25);
      color: #fde68a;
    }
    .launch-card h2 {
      margin: 0;
      font-size: 1.2rem;
    }
    .launch-card p {
      margin: 0;
      color: #cbd5e1;
      font-size: 0.9rem;
      flex: 1;
    }
    .stats {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      font-size: 0.82rem;
      color: #93c5fd;
    }
    .go-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      padding: 0.72rem 1rem;
      border-radius: 12px;
      background: linear-gradient(135deg, #f59e0b, #ea580c);
      color: #ffffff;
      text-decoration: none;
      font-weight: 700;
    }
  `,
})
export class ContestLauncherComponent {
  readonly appState = inject(AppStateService);
  readonly audio = inject(AudioService);
  private readonly contestRepo = inject(ContestRepository);
  readonly contests = signal<Contest[]>([]);

  constructor() {
    effect(() => {
      const instId = this.appState.activeInstitution()?.id;
      if (instId) {
        void this.contestRepo.listByInstitution(instId).then((list) => this.contests.set(list));
      }
    });
  }
}
