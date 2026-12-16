import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContestResult } from '../../core/domain';
import { ResultsRepository } from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { NotificationService } from '../../core/services/notification.service';
import { ReportExportService } from '../../core/services/report-export.service';
import { ChartCanvasComponent } from '../../shared/components/chart-canvas.component';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    ChartCanvasComponent,
    GrafiaIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-header">
      <div>
        <h1 class="page-title">Reportes y estadísticas</h1>
        <p class="page-subtitle">
          Analítica real generada desde los resultados persistidos de
          <strong>{{ appState.activeInstitution()?.name }}</strong>.
        </p>
      </div>
      <div class="actions-row">
        <button type="button" class="g-btn g-btn-danger" (click)="exportPdf()" [disabled]="filteredResults().length === 0">
          Exportar PDF
        </button>
        <button type="button" class="g-btn g-btn-success" (click)="exportExcel()" [disabled]="filteredResults().length === 0">
          Exportar Excel
        </button>
        <button type="button" class="g-btn g-btn-secondary" (click)="exportCsv()" [disabled]="filteredResults().length === 0">
          Exportar CSV
        </button>
      </div>
    </section>

    <div class="card-panel filter-bar">
      <div class="field-group">
        <label for="fContest">Filtrar por concurso</label>
        <select
          id="fContest"
          class="g-select"
          [ngModel]="selectedContestId()"
          (ngModelChange)="selectedContestId.set($event)"
        >
          @for (opt of contestOptions(); track opt.value) {
            <option [value]="opt.value">{{ opt.label }}</option>
          }
        </select>
      </div>
      <div class="field-group">
        <label for="fCat">Filtrar por categoría</label>
        <select
          id="fCat"
          class="g-select"
          [ngModel]="selectedCategory()"
          (ngModelChange)="selectedCategory.set($event)"
        >
          @for (opt of categoryOptions(); track opt.value) {
            <option [value]="opt.value">{{ opt.label }}</option>
          }
        </select>
      </div>
    </div>

    <div class="kpi-grid" style="margin-top: 1rem">
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Sesiones registradas</div>
          <div class="kpi-value">{{ filteredResults().length }}</div>
        </div>
        <app-icon name="Trophy" [size]="24" />
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Aciertos totales</div>
          <div class="kpi-value">{{ totals().correct }}</div>
        </div>
        <app-icon name="Check" [size]="24" />
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Errores / Tiempo agotado</div>
          <div class="kpi-value">{{ totals().incorrect }}</div>
        </div>
        <app-icon name="X" [size]="24" />
      </div>
      <div class="kpi-card">
        <div>
          <div class="kpi-label">Precisión global</div>
          <div class="kpi-value">{{ totals().accuracy }}%</div>
        </div>
        <app-icon name="BarChart3" [size]="24" />
      </div>
    </div>

    <div class="charts-grid">
      <div class="card-panel">
        <h2>Aciertos y errores por categoría</h2>
        <app-chart-canvas type="bar" [data]="categoryChartData()" [height]="250" />
      </div>
      <div class="card-panel">
        <h2>Resultados por ronda</h2>
        <app-chart-canvas type="line" [data]="roundsChartData()" [height]="250" />
      </div>
    </div>

    <div class="card-panel" style="margin-top: 1.25rem">
      <h2>Concursos realizados y ganadores</h2>
      <div class="g-table-wrap">
        <table class="g-table">
          <thead>
            <tr>
              <th>Concurso</th>
              <th>Categoría</th>
              <th>Fecha</th>
              <th>Modalidad</th>
              <th>Aciertos / Errores</th>
              <th>Ganador(es)</th>
            </tr>
          </thead>
          <tbody>
            @for (row of contestSummary(); track row.contestName + row.date) {
              <tr>
                <td><strong>{{ row.contestName }}</strong></td>
                <td>{{ row.category }}</td>
                <td>{{ row.date | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>{{ row.engineLabel }}</td>
                <td>{{ row.correct }} / {{ row.incorrect }}</td>
                <td><strong>{{ row.winnersLabel }}</strong></td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="empty-msg">No existen resultados guardados para los filtros seleccionados.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <div class="charts-grid">
      <div class="card-panel">
        <h2>Rendimiento por participante</h2>
        <div class="g-table-wrap">
          <table class="g-table">
            <thead>
              <tr>
                <th>Participante</th>
                <th>Puntos</th>
                <th>Aciertos</th>
                <th>Errores</th>
                <th>Precisión</th>
              </tr>
            </thead>
            <tbody>
              @for (p of participantPerformance(); track p.name + p.group) {
                <tr>
                  <td>
                    <strong>{{ p.name }}</strong>
                    <div class="sub">{{ p.group }}</div>
                  </td>
                  <td><strong>{{ p.points }}</strong></td>
                  <td>{{ p.correct }}</td>
                  <td>{{ p.incorrect }}</td>
                  <td>{{ p.accuracy }}%</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty-msg">Sin participaciones registradas.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card-panel">
        <h2>Palabras difíciles</h2>
        <div class="g-table-wrap">
          <table class="g-table">
            <thead>
              <tr>
                <th>Palabra</th>
                <th>Categoría</th>
                <th>Intentos</th>
                <th>Errores</th>
                <th>Tasa error</th>
              </tr>
            </thead>
            <tbody>
              @for (w of difficultWords(); track w.word + w.category) {
                <tr>
                  <td><strong>{{ w.word }}</strong></td>
                  <td>{{ w.category }}</td>
                  <td>{{ w.attempts }}</td>
                  <td>{{ w.errors }}</td>
                  <td>{{ w.errorRate }}%</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="empty-msg">Aún no hay errores registrados en palabras.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: `
    .filter-bar {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 1rem;
    }
    .charts-grid {
      margin-top: 1.25rem;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
      gap: 1.25rem;
    }
    h2 {
      margin: 0 0 0.9rem;
      font-size: 1.05rem;
      font-weight: 800;
    }
    .sub {
      font-size: 0.78rem;
      color: var(--grafia-ink-muted);
    }
    .empty-msg {
      text-align: center;
      padding: 1.6rem;
      color: var(--grafia-ink-muted);
    }
  `,
})
export class ReportsComponent {
  readonly appState = inject(AppStateService);
  private readonly resultsRepo = inject(ResultsRepository);
  private readonly exporter = inject(ReportExportService);
  private readonly notifications = inject(NotificationService);

  readonly results = signal<ContestResult[]>([]);
  readonly selectedContestId = signal('all');
  readonly selectedCategory = signal('all');

  readonly contestOptions = computed(() => {
    const unique = new Map<string, string>();
    for (const r of this.results()) {
      unique.set(r.contestId, r.contestName);
    }
    return [
      { label: 'Todos los concursos', value: 'all' },
      ...Array.from(unique.entries()).map(([value, label]) => ({ value, label })),
    ];
  });

  readonly categoryOptions = computed(() => {
    const cats = new Set(this.results().map((r) => r.category));
    return [
      { label: 'Todas las categorías', value: 'all' },
      ...Array.from(cats).map((c) => ({ label: c, value: c })),
    ];
  });

  readonly filteredResults = computed(() => {
    const cid = this.selectedContestId();
    const cat = this.selectedCategory();
    return this.results().filter((r) => {
      if (cid !== 'all' && r.contestId !== cid) return false;
      if (cat !== 'all' && r.category !== cat) return false;
      return true;
    });
  });

  readonly totals = computed(() => {
    let correct = 0;
    let incorrect = 0;
    for (const r of this.filteredResults()) {
      for (const a of r.attempts) {
        if (a.outcome === 'correct') correct++;
        else if (a.outcome === 'incorrect' || a.outcome === 'timeout') incorrect++;
      }
    }
    const total = correct + incorrect;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { correct, incorrect, accuracy };
  });

  readonly contestSummary = computed(() => {
    return this.filteredResults().map((r) => {
      const correct = r.attempts.filter((a) => a.outcome === 'correct').length;
      const incorrect = r.attempts.filter(
        (a) => a.outcome === 'incorrect' || a.outcome === 'timeout',
      ).length;
      const winnerNames = r.standings
        .filter((s) => r.winnerIds.includes(s.participantId))
        .map((s) => s.participantName);
      return {
        contestName: r.contestName,
        category: r.category,
        date: r.finishedAt ?? r.startedAt,
        engineLabel: r.engineType === 'classic' ? 'Clásico' : 'Competitivo',
        attempts: r.attempts.length,
        correct,
        incorrect,
        winnersLabel: winnerNames.length > 0 ? winnerNames.join(', ') : 'Modo libre / sin ranking',
      };
    });
  });

  readonly participantPerformance = computed(() => {
    const map = new Map<
      string,
      { name: string; group: string; points: number; correct: number; incorrect: number }
    >();
    for (const r of this.filteredResults()) {
      for (const s of r.standings) {
        const cur = map.get(s.participantId) ?? {
          name: s.participantName,
          group: s.groupOrGrade,
          points: 0,
          correct: 0,
          incorrect: 0,
        };
        cur.points += s.totalPoints;
        cur.correct += s.correctCount;
        cur.incorrect += s.incorrectCount;
        map.set(s.participantId, cur);
      }
    }
    return Array.from(map.values())
      .map((p) => {
        const total = p.correct + p.incorrect;
        return {
          ...p,
          accuracy: total > 0 ? Math.round((p.correct / total) * 100) : 0,
        };
      })
      .sort((a, b) => b.points - a.points);
  });

  readonly difficultWords = computed(() => {
    const map = new Map<
      string,
      { word: string; category: string; attempts: number; errors: number }
    >();
    for (const r of this.filteredResults()) {
      for (const a of r.attempts) {
        const cur = map.get(a.wordId) ?? {
          word: a.wordText,
          category: a.category,
          attempts: 0,
          errors: 0,
        };
        cur.attempts += 1;
        if (a.outcome === 'incorrect' || a.outcome === 'timeout') {
          cur.errors += 1;
        }
        map.set(a.wordId, cur);
      }
    }
    return Array.from(map.values())
      .filter((w) => w.errors > 0)
      .map((w) => ({
        ...w,
        errorRate: Math.round((w.errors / w.attempts) * 100),
      }))
      .sort((a, b) => b.errorRate - a.errorRate || b.errors - a.errors);
  });

  readonly categoryChartData = computed(() => {
    const map = new Map<string, { ok: number; err: number }>();
    for (const r of this.filteredResults()) {
      for (const a of r.attempts) {
        const cur = map.get(a.category || 'General') ?? { ok: 0, err: 0 };
        if (a.outcome === 'correct') cur.ok++;
        else if (a.outcome === 'incorrect' || a.outcome === 'timeout') cur.err++;
        map.set(a.category || 'General', cur);
      }
    }
    const labels = Array.from(map.keys());
    return {
      labels: labels.length > 0 ? labels : ['Sin datos'],
      datasets: [
        {
          label: 'Aciertos',
          data: labels.length > 0 ? labels.map((l) => map.get(l)!.ok) : [0],
          backgroundColor: '#10b981',
        },
        {
          label: 'Errores',
          data: labels.length > 0 ? labels.map((l) => map.get(l)!.err) : [0],
          backgroundColor: '#ef4444',
        },
      ],
    };
  });

  readonly roundsChartData = computed(() => {
    const map = new Map<number, { ok: number; err: number }>();
    for (const r of this.filteredResults()) {
      for (const a of r.attempts) {
        const cur = map.get(a.roundNumber) ?? { ok: 0, err: 0 };
        if (a.outcome === 'correct') cur.ok++;
        else if (a.outcome === 'incorrect' || a.outcome === 'timeout') cur.err++;
        map.set(a.roundNumber, cur);
      }
    }
    const rounds = Array.from(map.keys()).sort((a, b) => a - b);
    return {
      labels: rounds.length > 0 ? rounds.map((n) => `Ronda ${n}`) : ['Sin rondas'],
      datasets: [
        {
          label: 'Aciertos por ronda',
          data: rounds.length > 0 ? rounds.map((n) => map.get(n)!.ok) : [0],
          borderColor: '#2563eb',
          backgroundColor: 'rgba(37, 99, 235, 0.15)',
        },
        {
          label: 'Errores por ronda',
          data: rounds.length > 0 ? rounds.map((n) => map.get(n)!.err) : [0],
          borderColor: '#ef4444',
          backgroundColor: 'rgba(239, 68, 68, 0.15)',
        },
      ],
    };
  });

  constructor() {
    effect(() => {
      const instId = this.appState.activeInstitution()?.id;
      if (instId) {
        void this.resultsRepo.listByInstitution(instId).then((list) => this.results.set(list));
      }
    });
  }

  private buildExportPayload() {
    return {
      institutionName: this.appState.activeInstitution()?.name ?? 'Grafía',
      generatedAt: new Date().toLocaleString('es-CO'),
      contestSummaryRows: this.contestSummary().map((c) => [
        c.contestName,
        c.category,
        c.engineLabel,
        c.attempts,
        c.correct,
        c.incorrect,
        c.winnersLabel,
      ]),
      participantRows: this.participantPerformance().map((p) => [
        p.name,
        p.group,
        p.points,
        p.correct,
        p.incorrect,
        `${p.accuracy}%`,
      ]),
      difficultWordRows: this.difficultWords().map((w) => [
        w.word,
        w.category,
        w.attempts,
        w.errors,
        `${w.errorRate}%`,
      ]),
    };
  }

  async exportPdf(): Promise<void> {
    await this.exporter.exportPdf(this.buildExportPayload());
    this.notifications.success('Reporte PDF exportado');
  }

  async exportExcel(): Promise<void> {
    await this.exporter.exportExcel(this.buildExportPayload());
    this.notifications.success('Reporte Excel exportado');
  }

  exportCsv(): void {
    this.exporter.exportCsv(this.buildExportPayload());
    this.notifications.success('Reporte CSV exportado');
  }
}
