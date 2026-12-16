import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  Contest,
  ContestEngineType,
  ContestMode,
  ContestStatus,
  CreateContestInput,
  DefinitionVisibility,
  Participant,
  VisualProfile,
  WordEntry,
} from '../../core/domain';
import { ContestRepository, ParticipantRepository, WordRepository } from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { ConfirmationService, NotificationService } from '../../core/services/notification.service';
import { ThemeService } from '../../core/services/theme.service';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';
import { GrafiaModalComponent } from '../../shared/ui/grafia-modal.component';
import { GrafiaMultiSelectComponent } from '../../shared/ui/grafia-multi-select.component';

@Component({
  selector: 'app-contests',
  standalone: true,
  imports: [
    DatePipe,
    RouterLink,
    ReactiveFormsModule,
    GrafiaIconComponent,
    GrafiaModalComponent,
    GrafiaMultiSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-header">
      <div>
        <h1 class="page-title">Administración de concursos</h1>
        <p class="page-subtitle">
          Configura concursos independientes con su banco de palabras, participantes, reglas, modalidad y perfil visual.
        </p>
      </div>
      <button type="button" class="g-btn g-btn-primary" (click)="openCreate()">
        <app-icon name="Plus" [size]="16" />
        <span>Crear concurso</span>
      </button>
    </section>

    <div class="contests-grid">
      @for (contest of contests(); track contest.id) {
        <article class="card-panel contest-card">
          <div class="contest-top">
            <div>
              <span class="engine-badge" [class.comp]="contest.engineType === 'competitive'">
                {{ contest.engineType === 'classic' ? 'Modo Clásico' : 'Modo Competitivo' }}
              </span>
              <h3>{{ contest.name }}</h3>
              <p class="meta">{{ contest.category }} · Perfil: {{ contest.visualProfile }} · {{ contest.scheduledDate | date: 'dd/MM/yyyy' }}</p>
            </div>
            <span class="badge-pill" [class]="statusBadgeClass(contest.status)">
              {{ statusLabel(contest.status) }}
            </span>
          </div>

          <p class="contest-desc">{{ contest.description || 'Sin descripción.' }}</p>

          <div class="contest-metrics">
            <span><strong>{{ contest.wordIds.length }}</strong> palabras</span>
            <span><strong>{{ contest.participantIds.length }}</strong> participantes</span>
            <span><strong>{{ contest.rules.timePerWordSeconds }}s</strong> por palabra</span>
            <span><strong>{{ contest.rules.roundsCount }}</strong> ronda(s)</span>
          </div>

          <div class="contest-actions">
            <a [routerLink]="['/contest', contest.id]" class="launch-btn">
              <app-icon name="Play" [size]="15" />
              <span>Ejecutar</span>
            </a>
            <button type="button" class="g-btn g-btn-secondary g-btn-sm" (click)="openEdit(contest)">
              Editar
            </button>
            <button type="button" class="g-btn g-btn-danger-ghost g-btn-sm" (click)="confirmDelete(contest)">
              Eliminar
            </button>
          </div>
        </article>
      } @empty {
        <div class="card-panel empty-box">
          No hay concursos creados aún para esta institución. Crea tu primer concurso para iniciar.
        </div>
      }
    </div>

    <app-modal
      [visible]="dialogOpen()"
      (visibleChange)="dialogOpen.set($event)"
      [header]="editingId() ? 'Editar concurso' : 'Nuevo concurso'"
      width="min(860px, 96vw)"
    >
      <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
        <div class="form-grid">
          <div class="field-group">
            <label for="cName">Nombre del concurso *</label>
            <input id="cName" class="g-input" formControlName="name" placeholder="Ej. Olimpiada Municipal de Ortografía" />
          </div>
          <div class="field-group">
            <label for="cCat">Categoría *</label>
            <input
              id="cCat"
              class="g-input"
              formControlName="category"
              (blur)="syncSuggestedProfile()"
              placeholder="Ej. Primaria, Bachillerato, Empresarial..."
            />
          </div>
          <div class="field-group">
            <label for="cDate">Fecha programada</label>
            <input id="cDate" type="date" class="g-input" formControlName="scheduledDate" />
          </div>
        </div>

        <div class="field-group">
          <label for="cDesc">Descripción</label>
          <textarea id="cDesc" class="g-textarea" rows="2" formControlName="description"></textarea>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label for="cEngine">Motor de ejecución</label>
            <select id="cEngine" class="g-select" formControlName="engineType">
              @for (opt of engineOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
          </div>
          <div class="field-group">
            <label for="cMode">Modalidad</label>
            <select id="cMode" class="g-select" formControlName="mode">
              @for (opt of modeOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
          </div>
          <div class="field-group">
            <label for="cProfile">Perfil visual (auto-sugerido o manual)</label>
            <select id="cProfile" class="g-select" formControlName="visualProfile">
              @for (opt of profileOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
          </div>
          <div class="field-group">
            <label for="cStatus">Estado</label>
            <select id="cStatus" class="g-select" formControlName="status">
              @for (opt of statusOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
          </div>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label>Palabras incluidas ({{ activeWords().length }} activas disponibles)</label>
            <app-multi-select
              [options]="wordMultiOptions()"
              optionLabel="label"
              optionValue="id"
              formControlName="wordIds"
              placeholder="Selecciona palabras (vacío = todas las activas)"
            />
          </div>

          <div class="field-group">
            <label>Participantes inscritos ({{ activeParticipants().length }} disponibles)</label>
            <app-multi-select
              [options]="participantOptions()"
              optionLabel="label"
              optionValue="id"
              formControlName="participantIds"
              placeholder="Selecciona participantes"
            />
          </div>
        </div>

        <div class="rules-box">
          <h4>Reglas y parámetros</h4>
          <div class="form-grid">
            <div class="field-group">
              <label for="rQ">Número de preguntas</label>
              <input id="rQ" type="number" class="g-input" formControlName="questionCount" min="1" max="500" />
            </div>
            <div class="field-group">
              <label for="rR">Rondas</label>
              <input id="rR" type="number" class="g-input" formControlName="roundsCount" min="1" max="50" />
            </div>
            <div class="field-group">
              <label for="rT">Tiempo por palabra (seg)</label>
              <input id="rT" type="number" class="g-input" formControlName="timePerWordSeconds" min="0" max="300" />
            </div>
            <div class="field-group">
              <label for="rPts">Puntos por acierto</label>
              <input id="rPts" type="number" class="g-input" formControlName="pointsPerCorrect" min="1" max="1000" />
            </div>
            <div class="field-group">
              <label for="rPen">Penalización por error</label>
              <input id="rPen" type="number" class="g-input" formControlName="penaltyPerWrong" min="0" max="500" />
            </div>
            <div class="field-group">
              <label for="rDef">Visibilidad de definición</label>
              <select id="rDef" class="g-select" formControlName="definitionVisibility">
                @for (opt of defOptions; track opt.value) {
                  <option [value]="opt.value">{{ opt.label }}</option>
                }
              </select>
            </div>
          </div>

          <div class="switches-grid">
            <label class="sw-item"><input type="checkbox" class="g-switch" formControlName="showExpectedWordOnStage" /> Mostrar palabra en escenario</label>
            <label class="sw-item"><input type="checkbox" class="g-switch" formControlName="shuffleOrder" /> Orden aleatorio</label>
            <label class="sw-item"><input type="checkbox" class="g-switch" formControlName="allowWordRepeat" /> Permitir repetir palabras</label>
            <label class="sw-item"><input type="checkbox" class="g-switch" formControlName="enableSounds" /> Efectos de sonido</label>
            <label class="sw-item"><input type="checkbox" class="g-switch" formControlName="enableMusic" /> Música ambiental</label>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="g-btn g-btn-secondary" (click)="dialogOpen.set(false)">Cancelar</button>
          <button type="submit" class="g-btn g-btn-primary" [disabled]="saving()">
            {{ saving() ? 'Guardando...' : 'Guardar concurso' }}
          </button>
        </div>
      </form>
    </app-modal>
  `,
  styles: `
    .contests-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(330px, 1fr));
      gap: 1.15rem;
    }
    .contest-card {
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .contest-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.75rem;
    }
    .contest-top h3 {
      margin: 0.35rem 0 0.2rem;
      font-size: 1.08rem;
      font-weight: 800;
    }
    .meta {
      margin: 0;
      font-size: 0.8rem;
      color: var(--grafia-ink-muted);
    }
    .engine-badge {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.18rem 0.55rem;
      border-radius: 6px;
      background: #dbeafe;
      color: #1e40af;
    }
    .engine-badge.comp {
      background: #fef3c7;
      color: #92400e;
    }
    .contest-desc {
      margin: 0;
      font-size: 0.88rem;
      color: var(--grafia-ink-muted);
      flex: 1;
    }
    .contest-metrics {
      display: flex;
      flex-wrap: wrap;
      gap: 0.85rem;
      font-size: 0.82rem;
      background: var(--grafia-surface-alt);
      padding: 0.6rem 0.8rem;
      border-radius: 10px;
    }
    .contest-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
    .launch-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      background: #10b981;
      color: #ffffff;
      text-decoration: none;
      font-weight: 700;
      font-size: 0.85rem;
      padding: 0.45rem 0.9rem;
      border-radius: 8px;
    }
    .empty-box {
      grid-column: 1 / -1;
      text-align: center;
      color: var(--grafia-ink-muted);
      padding: 2.5rem;
    }
    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .rules-box {
      background: var(--grafia-surface-alt);
      border-radius: 12px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .rules-box h4 {
      margin: 0;
      font-size: 0.95rem;
    }
    .switches-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      padding-top: 0.35rem;
    }
    .sw-item {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;
    }
    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
    }
  `,
})
export class ContestsComponent {
  readonly appState = inject(AppStateService);
  private readonly contestRepo = inject(ContestRepository);
  private readonly wordRepo = inject(WordRepository);
  private readonly participantRepo = inject(ParticipantRepository);
  private readonly themeService = inject(ThemeService);
  private readonly notifications = inject(NotificationService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly fb = inject(FormBuilder);

  readonly contests = signal<Contest[]>([]);
  readonly words = signal<WordEntry[]>([]);
  readonly participants = signal<Participant[]>([]);
  readonly dialogOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);

  readonly activeWords = computed(() => this.words().filter((w) => w.status === 'active'));
  readonly wordMultiOptions = computed(() =>
    this.activeWords().map((w) => ({ id: w.id, label: `${w.word} (${w.category})` })),
  );
  readonly activeParticipants = computed(() =>
    this.participants().filter((p) => p.status === 'active'),
  );
  readonly participantOptions = computed(() =>
    this.activeParticipants().map((p) => ({
      id: p.id,
      label: `${p.firstName} ${p.lastName} (${p.groupOrGrade})`,
    })),
  );

  readonly engineOptions: { label: string; value: ContestEngineType }[] = [
    { label: 'Modo Clásico (tablero de fichas)', value: 'classic' },
    { label: 'Modo Competitivo (rondas, cronómetro y moderación)', value: 'competitive' },
  ];

  readonly modeOptions: { label: string; value: ContestMode }[] = [
    { label: 'Tablero numerado', value: 'numbered_board' },
    { label: 'Selección aleatoria', value: 'random_selection' },
    { label: 'Selección manual', value: 'manual_selection' },
    { label: 'Secuencia de palabras', value: 'word_sequence' },
    { label: 'Competencia individual', value: 'individual' },
    { label: 'Competencia por rondas', value: 'rounds' },
  ];

  readonly profileOptions: { label: string; value: VisualProfile }[] = [
    { label: 'Primaria', value: 'primaria' },
    { label: 'Bachillerato', value: 'bachillerato' },
    { label: 'Adultos', value: 'adultos' },
  ];

  readonly statusOptions: { label: string; value: ContestStatus }[] = [
    { label: 'Borrador', value: 'draft' },
    { label: 'Programado', value: 'scheduled' },
    { label: 'En curso', value: 'in_progress' },
    { label: 'Finalizado', value: 'finished' },
    { label: 'Cancelado', value: 'cancelled' },
  ];

  readonly defOptions: { label: string; value: DefinitionVisibility }[] = [
    { label: 'Desplegable bajo demanda', value: 'on_demand' },
    { label: 'Siempre visible', value: 'always' },
    { label: 'Oculta', value: 'hidden' },
  ];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    description: [''],
    category: ['Bachillerato', Validators.required],
    visualProfile: ['bachillerato' as VisualProfile],
    scheduledDate: [new Date().toISOString().slice(0, 10)],
    status: ['scheduled' as ContestStatus],
    engineType: ['competitive' as ContestEngineType],
    mode: ['rounds' as ContestMode],
    wordIds: [[] as string[]],
    participantIds: [[] as string[]],
    questionCount: [20],
    roundsCount: [3],
    timePerWordSeconds: [45],
    pointsPerCorrect: [10],
    penaltyPerWrong: [0],
    definitionVisibility: ['on_demand' as DefinitionVisibility],
    showExpectedWordOnStage: [true],
    shuffleOrder: [true],
    allowWordRepeat: [false],
    enableSounds: [true],
    enableMusic: [true],
  });

  constructor() {
    effect(() => {
      const instId = this.appState.activeInstitution()?.id;
      if (instId) {
        void this.loadAll(instId);
      }
    });
  }

  private async loadAll(institutionId: string): Promise<void> {
    const [contests, words, participants] = await Promise.all([
      this.contestRepo.listByInstitution(institutionId),
      this.wordRepo.listByInstitution(institutionId),
      this.participantRepo.listByInstitution(institutionId),
    ]);
    this.contests.set(contests);
    this.words.set(words);
    this.participants.set(participants);
  }

  syncSuggestedProfile(): void {
    const cat = this.form.controls.category.value;
    const suggested = this.themeService.suggestProfileFromCategory(cat);
    this.form.controls.visualProfile.setValue(suggested);
  }

  openCreate(): void {
    this.editingId.set(null);
    const defaultProfile = this.appState.activeProfile();
    this.form.reset({
      name: '',
      description: '',
      category: 'General',
      visualProfile: defaultProfile,
      scheduledDate: new Date().toISOString().slice(0, 10),
      status: 'scheduled',
      engineType: 'competitive',
      mode: 'rounds',
      wordIds: this.activeWords().map((w) => w.id),
      participantIds: this.activeParticipants().map((p) => p.id),
      questionCount: Math.max(10, Math.min(50, this.activeWords().length)),
      roundsCount: 3,
      timePerWordSeconds: 45,
      pointsPerCorrect: 10,
      penaltyPerWrong: 0,
      definitionVisibility: 'on_demand',
      showExpectedWordOnStage: true,
      shuffleOrder: true,
      allowWordRepeat: false,
      enableSounds: true,
      enableMusic: true,
    });
    this.dialogOpen.set(true);
  }

  openEdit(c: Contest): void {
    this.editingId.set(c.id);
    this.form.reset({
      name: c.name,
      description: c.description,
      category: c.category,
      visualProfile: c.visualProfile,
      scheduledDate: c.scheduledDate,
      status: c.status,
      engineType: c.engineType,
      mode: c.mode,
      wordIds: c.wordIds,
      participantIds: c.participantIds,
      questionCount: c.rules.questionCount,
      roundsCount: c.rules.roundsCount,
      timePerWordSeconds: c.rules.timePerWordSeconds,
      pointsPerCorrect: c.rules.pointsPerCorrect,
      penaltyPerWrong: c.rules.penaltyPerWrong,
      definitionVisibility: c.rules.definitionVisibility,
      showExpectedWordOnStage: c.rules.showExpectedWordOnStage,
      shuffleOrder: c.rules.shuffleOrder,
      allowWordRepeat: c.rules.allowWordRepeat,
      enableSounds: c.rules.enableSounds,
      enableMusic: c.rules.enableMusic,
    });
    this.dialogOpen.set(true);
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const instId = this.appState.activeInstitution()?.id;
    if (!instId) return;

    this.saving.set(true);
    try {
      const v = this.form.getRawValue();
      const chosenWords = v.wordIds.length > 0 ? v.wordIds : this.activeWords().map((w) => w.id);
      const payload: CreateContestInput = {
        institutionId: instId,
        name: v.name.trim(),
        description: v.description.trim(),
        category: v.category.trim(),
        educationLevel: v.visualProfile,
        visualProfile: v.visualProfile,
        scheduledDate: v.scheduledDate,
        status: v.status,
        mode: v.mode,
        engineType: v.engineType,
        wordIds: chosenWords,
        participantIds: v.participantIds,
        rules: {
          questionCount: Number(v.questionCount) || 20,
          roundsCount: Number(v.roundsCount) || 1,
          timePerWordSeconds: Number(v.timePerWordSeconds) || 0,
          pointsPerCorrect: Number(v.pointsPerCorrect) || 10,
          penaltyPerWrong: Number(v.penaltyPerWrong) || 0,
          maxAttempts: 1,
          definitionVisibility: v.definitionVisibility,
          showExpectedWordOnStage: v.showExpectedWordOnStage,
          shuffleOrder: v.shuffleOrder,
          allowWordRepeat: v.allowWordRepeat,
          enableSounds: v.enableSounds,
          enableMusic: v.enableMusic,
        },
      };

      const id = this.editingId();
      if (id) {
        await this.contestRepo.update(id, payload);
        this.notifications.success('Concurso actualizado', payload.name);
      } else {
        await this.contestRepo.create(payload);
        this.notifications.success('Concurso creado', payload.name);
      }
      await this.loadAll(instId);
      this.dialogOpen.set(false);
    } finally {
      this.saving.set(false);
    }
  }

  confirmDelete(contest: Contest): void {
    this.confirmation.confirm({
      header: 'Eliminar concurso',
      message: `¿Seguro que deseas eliminar el concurso "${contest.name}"?`,
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      danger: true,
      accept: async () => {
        await this.contestRepo.remove(contest.id);
        const instId = this.appState.activeInstitution()?.id;
        if (instId) await this.loadAll(instId);
        this.notifications.success('Concurso eliminado', contest.name);
      },
    });
  }

  statusLabel(status: ContestStatus): string {
    const map: Record<ContestStatus, string> = {
      draft: 'Borrador',
      scheduled: 'Programado',
      in_progress: 'En curso',
      finished: 'Finalizado',
      cancelled: 'Cancelado',
    };
    return map[status];
  }

  statusBadgeClass(status: ContestStatus): string {
    const map: Record<ContestStatus, string> = {
      draft: 'badge-neutral',
      scheduled: 'badge-info',
      in_progress: 'badge-warn',
      finished: 'badge-success',
      cancelled: 'badge-danger',
    };
    return map[status];
  }
}
