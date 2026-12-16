import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SkeletonModule } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { Contest, ContestResult, Participant, WordEntry } from '../../core/domain';
import {
  ContestRepository,
  ParticipantRepository,
  ResultsRepository,
  WordRepository,
} from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { ChartCanvasComponent } from '../../shared/components/chart-canvas.component';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    SkeletonModule,
    TableModule,
    TagModule,
    ChartCanvasComponent,
    GrafiaIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-header">
      <div>
        <h1 class="page-title">Panel administrativo</h1>
        <p class="page-subtitle">
          Resumen operativo de
          <strong>{{ appState.activeInstitution()?.name ?? 'Institución activa' }}</strong>
        </p>
      </div>
      <div class="actions-row">
        <a routerLink="/admin/contests" class="btn-primary-link">
          <app-icon name="Plus" [size]="17" />
          <span>Nuevo concurso</span>
        </a>
        <a routerLink="/play" class="btn-secondary-link">
          <app-icon name="Play" [size]="17" />
          <span>Ejecutar concurso</span>
        </a>
      </div>
    </section>

    @if (loading()) {
      <div class="kpi-grid">
        @for (item of [1, 2, 3, 4]; track item) {
          <div class="kpi-card">
            <p-skeleton width="100%" height="64px" />
          </div>
        }
      </div>
    } @else {
      <div class="kpi-grid">
        <div class="kpi-card">
          <div>
            <div class="kpi-label">Concursos creados</div>
            <div class="kpi-value">{{ contests().length }}</div>
          </div>
          <span class="kpi-icon blue"><app-icon name="Trophy" [size]="24" /></span>
        </div>

        <div class="kpi-card">
          <div>
            <div class="kpi-label">Concursos activos / programados</div>
            <div class="kpi-value">{{ activeContestsCount() }}</div>
          </div>
          <span class="kpi-icon amber"><app-icon name="Play" [size]="24" /></span>
        </div>

        <div class="kpi-card">
          <div>
            <div class="kpi-label">Participantes activos</div>
            <div class="kpi-value">{{ activeParticipantsCount() }}</div>
          </div>
          <span class="kpi-icon green"><app-icon name="Users" [size]="24" /></span>
        </div>

        <div class="kpi-card">
          <div>
            <div class="kpi-label">Palabras activas / totales</div>
            <div class="kpi-value">{{ activeWordsCount() }} <small class="muted">/ {{ words().length }}</small></div>
          </div>
          <span class="kpi-icon purple"><app-icon name="BookOpen" [size]="24" /></span>
        </div>
      </div>

      @if (incompleteWordsCount() > 0) {
        <div class="alert-banner">
          <app-icon name="AlertTriangle" [size]="19" />
          <span>
            Hay <strong>{{ incompleteWordsCount() }}</strong> palabras marcadas para revisión o relleno heredado en el banco.
          </span>
          <a routerLink="/admin/words" class="alert-link">Revisar banco</a>
        </div>
      }

      <div class="dashboard-grid">
        <div class="card-panel">
          <div class="panel-head">
            <h2>Últimos concursos</h2>
            <a routerLink="/admin/contests" class="text-link">Ver todos</a>
          </div>

          <p-table [value]="recentContests()" [rows]="5" styleClass="p-datatable-sm">
            <ng-template #header>
              <tr>
                <th>Nombre</th>
                <th>Modalidad</th>
                <th>Fecha</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </ng-template>
            <ng-template #body let-contest>
              <tr>
                <td>
                  <strong>{{ contest.name }}</strong>
                  <div class="sub-text">{{ contest.category }}</div>
                </td>
                <td>{{ contest.engineType === 'classic' ? 'Clásico' : 'Competitivo' }}</td>
                <td>{{ contest.scheduledDate | date: 'dd/MM/yyyy' }}</td>
                <td>
                  <p-tag [value]="statusLabel(contest.status)" [severity]="statusSeverity(contest.status)" />
                </td>
                <td class="text-right">
                  <a [routerLink]="['/contest', contest.id]" class="run-pill" title="Abrir escenario">
                    <app-icon name="Play" [size]="14" />
                    <span>Abrir</span>
                  </a>
                </td>
              </tr>
            </ng-template>
            <ng-template #emptymessage>
              <tr>
                <td colspan="5" class="empty-cell">No hay concursos registrados aún en esta institución.</td>
              </tr>
            </ng-template>
          </p-table>
        </div>

        <div class="card-panel">
          <div class="panel-head">
            <h2>Distribución del banco de palabras</h2>
            <span class="sub-text">Por dificultad</span>
          </div>
          <app-chart-canvas type="doughnut" [data]="difficultyChartData()" [height]="240" />
        </div>
      </div>

      <div class="dashboard-grid">
        <div class="card-panel">
          <div class="panel-head">
            <h2>Rendimiento en resultados registrados</h2>
            <a routerLink="/admin/reports" class="text-link">Ir a reportes</a>
          </div>
          <app-chart-canvas type="bar" [data]="resultsChartData()" [height]="230" />
        </div>

        <div class="card-panel">
          <div class="panel-head">
            <h2>Accesos rápidos</h2>
          </div>
          <div class="quick-grid">
            <a routerLink="/admin/words" class="quick-item">
              <app-icon name="BookOpen" [size]="20" />
              <span>Administrar palabras</span>
            </a>
            <a routerLink="/admin/participants" class="quick-item">
              <app-icon name="Users" [size]="20" />
              <span>Registrar participantes</span>
            </a>
            <a routerLink="/admin/institutions" class="quick-item">
              <app-icon name="Building2" [size]="20" />
              <span>Identidad institucional</span>
            </a>
            <a routerLink="/admin/backups" class="quick-item">
              <app-icon name="HardDriveDownload" [size]="20" />
              <span>Copias de seguridad</span>
            </a>
            <a routerLink="/admin/settings" class="quick-item">
              <app-icon name="Settings" [size]="20" />
              <span>Audio y accesibilidad</span>
            </a>
            <a routerLink="/inicio" class="quick-item">
              <app-icon name="Sparkles" [size]="20" />
              <span>Portada del evento</span>
            </a>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .btn-primary-link,
    .btn-secondary-link {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.62rem 1rem;
      border-radius: 10px;
      text-decoration: none;
      font-weight: 700;
      font-size: 0.88rem;
    }
    .btn-primary-link {
      background: var(--grafia-primary);
      color: #ffffff;
    }
    .btn-secondary-link {
      background: #ffffff;
      color: var(--grafia-ink);
      border: 1px solid var(--grafia-border);
    }
    .kpi-icon {
      width: 48px;
      height: 48px;
      border-radius: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .kpi-icon.blue { background: #dbeafe; color: #1d4ed8; }
    .kpi-icon.amber { background: #fef3c7; color: #d97706; }
    .kpi-icon.green { background: #dcfce7; color: #15803d; }
    .kpi-icon.purple { background: #ede9fe; color: #6d28d9; }
    .muted { font-size: 0.95rem; font-weight: 600; color: var(--grafia-ink-muted); }
    .alert-banner {
      margin-top: 1rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.65rem;
      background: #fffbeb;
      border: 1px solid #fde68a;
      color: #92400e;
      padding: 0.78rem 1rem;
      border-radius: 12px;
      font-size: 0.9rem;
    }
    .alert-link {
      margin-left: auto;
      font-weight: 700;
      color: #b45309;
    }
    .dashboard-grid {
      margin-top: 1.25rem;
      display: grid;
      grid-template-columns: 1.4fr 1fr;
      gap: 1.25rem;
    }
    .panel-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.9rem;
    }
    .panel-head h2 {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 800;
    }
    .text-link {
      color: var(--grafia-primary);
      text-decoration: none;
      font-weight: 600;
      font-size: 0.86rem;
    }
    .sub-text {
      font-size: 0.8rem;
      color: var(--grafia-ink-muted);
    }
    .run-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.3rem 0.65rem;
      border-radius: 8px;
      background: #eff6ff;
      color: #1d4ed8;
      text-decoration: none;
      font-weight: 700;
      font-size: 0.8rem;
    }
    .empty-cell {
      text-align: center;
      color: var(--grafia-ink-muted);
      padding: 1.5rem;
    }
    .quick-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 0.75rem;
    }
    .quick-item {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.9rem;
      border-radius: 12px;
      background: var(--grafia-surface-alt);
      color: var(--grafia-ink);
      text-decoration: none;
      font-weight: 600;
      font-size: 0.88rem;
      border: 1px solid transparent;
    }
    .quick-item:hover {
      border-color: var(--grafia-primary);
      background: #eff6ff;
    }
    @media (max-width: 960px) {
      .dashboard-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class DashboardComponent {
  readonly appState = inject(AppStateService);
  private readonly contestRepo = inject(ContestRepository);
  private readonly wordRepo = inject(WordRepository);
  private readonly participantRepo = inject(ParticipantRepository);
  private readonly resultsRepo = inject(ResultsRepository);

  readonly loading = signal(true);
  readonly contests = signal<Contest[]>([]);
  readonly words = signal<WordEntry[]>([]);
  readonly participants = signal<Participant[]>([]);
  readonly results = signal<ContestResult[]>([]);

  readonly activeContestsCount = computed(
    () => this.contests().filter((c) => c.status === 'in_progress' || c.status === 'scheduled').length,
  );
  readonly activeParticipantsCount = computed(
    () => this.participants().filter((p) => p.status === 'active').length,
  );
  readonly activeWordsCount = computed(
    () => this.words().filter((w) => w.status === 'active').length,
  );
  readonly incompleteWordsCount = computed(
    () => this.words().filter((w) => w.isIncomplete).length,
  );
  readonly recentContests = computed(() => this.contests().slice(0, 5));

  readonly difficultyChartData = computed(() => {
    const active = this.words().filter((w) => w.status === 'active');
    const counts = { basica: 0, intermedia: 0, avanzada: 0, experta: 0 };
    for (const w of active) {
      counts[w.difficulty] += 1;
    }
    return {
      labels: ['Básica', 'Intermedia', 'Avanzada', 'Experta'],
      datasets: [
        {
          data: [counts.basica, counts.intermedia, counts.avanzada, counts.experta],
          backgroundColor: ['#38bdf8', '#2563eb', '#f59e0b', '#8b5cf6'],
        },
      ],
    };
  });

  readonly resultsChartData = computed(() => {
    const recent = this.results().slice(0, 6).reverse();
    return {
      labels: recent.length > 0 ? recent.map((r) => r.contestName.slice(0, 18)) : ['Sin datos'],
      datasets: [
        {
          label: 'Aciertos',
          data:
            recent.length > 0
              ? recent.map((r) => r.attempts.filter((a) => a.outcome === 'correct').length)
              : [0],
          backgroundColor: '#10b981',
        },
        {
          label: 'Errores / Tiempo',
          data:
            recent.length > 0
              ? recent.map((r) =>
                  r.attempts.filter((a) => a.outcome === 'incorrect' || a.outcome === 'timeout').length,
                )
              : [0],
          backgroundColor: '#ef4444',
        },
      ],
    };
  });

  constructor() {
    effect(() => {
      const instId = this.appState.activeInstitution()?.id;
      if (instId) {
        void this.loadData(instId);
      }
    });
  }

  private async loadData(institutionId: string): Promise<void> {
    this.loading.set(true);
    try {
      const [contests, words, participants, results] = await Promise.all([
        this.contestRepo.listByInstitution(institutionId),
        this.wordRepo.listByInstitution(institutionId),
        this.participantRepo.listByInstitution(institutionId),
        this.resultsRepo.listByInstitution(institutionId),
      ]);
      this.contests.set(contests);
      this.words.set(words);
      this.participants.set(participants);
      this.results.set(results);
    } finally {
      this.loading.set(false);
    }
  }

  statusLabel(status: Contest['status']): string {
    const map: Record<Contest['status'], string> = {
      draft: 'Borrador',
      scheduled: 'Programado',
      in_progress: 'En curso',
      finished: 'Finalizado',
      cancelled: 'Cancelado',
    };
    return map[status];
  }

  statusSeverity(status: Contest['status']): 'secondary' | 'info' | 'warn' | 'success' | 'danger' {
    const map: Record<Contest['status'], 'secondary' | 'info' | 'warn' | 'success' | 'danger'> = {
      draft: 'secondary',
      scheduled: 'info',
      in_progress: 'warn',
      finished: 'success',
      cancelled: 'danger',
    };
    return map[status];
  }
}
