import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  ContestResult,
  CreateParticipantInput,
  Participant,
  RecordStatus,
  VisualProfile,
} from '../../core/domain';
import { ParticipantRepository, ResultsRepository } from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { ConfirmationService, NotificationService } from '../../core/services/notification.service';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';
import { GrafiaModalComponent } from '../../shared/ui/grafia-modal.component';
import { parseCsv } from '../../shared/utils/csv.utils';

@Component({
  selector: 'app-participants',
  standalone: true,
  imports: [DatePipe, FormsModule, ReactiveFormsModule, GrafiaIconComponent, GrafiaModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-header">
      <div>
        <h1 class="page-title">Participantes</h1>
        <p class="page-subtitle">
          Registro, importación CSV e historial competitivo en <strong>{{ appState.activeInstitution()?.name }}</strong>.
        </p>
      </div>
      <div class="actions-row">
        <label class="g-btn g-btn-secondary" style="cursor: pointer">
          <app-icon name="Upload" [size]="16" />
          <span>Importar CSV</span>
          <input type="file" accept=".csv" hidden (change)="onImportCsv($event)" />
        </label>
        <button type="button" class="g-btn g-btn-primary" (click)="openCreate()">
          <app-icon name="Plus" [size]="16" />
          <span>Nuevo participante</span>
        </button>
      </div>
    </section>

    <div class="card-panel">
      <div class="search-row">
        <app-icon name="Search" [size]="16" />
        <input
          class="search-input"
          [ngModel]="search()"
          (ngModelChange)="onSearch($event)"
          placeholder="Buscar por nombre, curso/grupo o categoría..."
        />
      </div>

      <div class="g-table-wrap">
        <table class="g-table">
          <thead>
            <tr>
              <th>Participante</th>
              <th>Documento</th>
              <th>Curso / Grupo</th>
              <th>Categoría</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (part of paged(); track part.id) {
              <tr>
                <td>
                  <div class="person-cell">
                    @if (part.photoUrl) {
                      <img [src]="part.photoUrl" [alt]="part.firstName" class="avatar-img" />
                    } @else {
                      <span class="avatar-fallback">{{ part.firstName.slice(0, 1) }}{{ part.lastName.slice(0, 1) }}</span>
                    }
                    <strong>{{ part.firstName }} {{ part.lastName }}</strong>
                  </div>
                </td>
                <td>{{ part.documentNumber || '—' }}</td>
                <td>{{ part.groupOrGrade }}</td>
                <td>{{ part.category }} ({{ part.educationLevel }})</td>
                <td>
                  <span class="badge-pill" [class]="part.status === 'active' ? 'badge-success' : 'badge-neutral'">
                    {{ part.status === 'active' ? 'Activo' : 'Inactivo' }}
                  </span>
                </td>
                <td>
                  <div class="row-actions">
                    <button type="button" class="mini-btn" title="Ver historial" (click)="openHistory(part)">
                      <app-icon name="BarChart3" [size]="15" />
                    </button>
                    <button type="button" class="mini-btn" title="Editar" (click)="openEdit(part)">
                      <app-icon name="Pencil" [size]="15" />
                    </button>
                    <button type="button" class="mini-btn danger" title="Eliminar" (click)="confirmDelete(part)">
                      <app-icon name="Trash2" [size]="15" />
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="empty-msg">No hay participantes registrados aún.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div class="g-pagination">
        <span>Mostrando {{ paged().length }} de {{ filtered().length }} participantes</span>
        <div class="actions-row">
          <button
            type="button"
            class="g-btn g-btn-secondary g-btn-sm"
            [disabled]="pageIndex() === 0"
            (click)="pageIndex.set(pageIndex() - 1)"
          >
            Anterior
          </button>
          <span>Página {{ pageIndex() + 1 }} / {{ totalPages() }}</span>
          <button
            type="button"
            class="g-btn g-btn-secondary g-btn-sm"
            [disabled]="pageIndex() + 1 >= totalPages()"
            (click)="pageIndex.set(pageIndex() + 1)"
          >
            Siguiente
          </button>
        </div>
      </div>
    </div>

    <app-modal
      [visible]="dialogOpen()"
      (visibleChange)="dialogOpen.set($event)"
      [header]="editingId() ? 'Editar participante' : 'Nuevo participante'"
      width="min(620px, 95vw)"
    >
      <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
        <div class="form-grid">
          <div class="field-group">
            <label for="pFirst">Nombres *</label>
            <input id="pFirst" class="g-input" formControlName="firstName" />
          </div>
          <div class="field-group">
            <label for="pLast">Apellidos *</label>
            <input id="pLast" class="g-input" formControlName="lastName" />
          </div>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label for="pDoc">Documento (opcional)</label>
            <input id="pDoc" class="g-input" formControlName="documentNumber" />
          </div>
          <div class="field-group">
            <label for="pGroup">Curso o grupo *</label>
            <input id="pGroup" class="g-input" formControlName="groupOrGrade" placeholder="Ej. 8°A / Semestre IV" />
          </div>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label for="pCat">Categoría *</label>
            <input id="pCat" class="g-input" formControlName="category" />
          </div>
          <div class="field-group">
            <label for="pLevel">Nivel / Perfil</label>
            <select id="pLevel" class="g-select" formControlName="educationLevel">
              @for (opt of levelOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
          </div>
          <div class="field-group">
            <label for="pStat">Estado</label>
            <select id="pStat" class="g-select" formControlName="status">
              @for (opt of statusOptions; track opt.value) {
                <option [value]="opt.value">{{ opt.label }}</option>
              }
            </select>
          </div>
        </div>

        <div class="field-group">
          <label for="pPhoto">Fotografía opcional (máx. 300 KB)</label>
          <input id="pPhoto" type="file" accept="image/*" (change)="onPhotoSelected($event)" />
        </div>

        <div class="modal-footer">
          <button type="button" class="g-btn g-btn-secondary" (click)="dialogOpen.set(false)">Cancelar</button>
          <button type="submit" class="g-btn g-btn-primary" [disabled]="saving()">
            {{ saving() ? 'Guardando...' : 'Guardar' }}
          </button>
        </div>
      </form>
    </app-modal>

    <app-modal
      [visible]="historyOpen()"
      (visibleChange)="historyOpen.set($event)"
      [header]="'Historial de ' + (historyTarget()?.firstName ?? '') + ' ' + (historyTarget()?.lastName ?? '')"
      width="min(640px, 95vw)"
    >
      <div class="g-table-wrap">
        <table class="g-table">
          <thead>
            <tr>
              <th>Concurso</th>
              <th>Fecha</th>
              <th>Puesto</th>
              <th>Puntos</th>
              <th>Aciertos / Errores</th>
            </tr>
          </thead>
          <tbody>
            @for (row of historyEntries(); track row.contestName + row.date) {
              <tr>
                <td>{{ row.contestName }}</td>
                <td>{{ row.date | date: 'dd/MM/yyyy' }}</td>
                <td>#{{ row.rank }}</td>
                <td><strong>{{ row.totalPoints }}</strong></td>
                <td>{{ row.correctCount }} / {{ row.incorrectCount }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="empty-msg">Este participante aún no tiene resultados registrados.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </app-modal>
  `,
  styles: `
    .search-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      border: 1px solid var(--grafia-border);
      border-radius: 9px;
      padding: 0 0.75rem;
      margin-bottom: 1rem;
      max-width: 440px;
    }
    .search-input {
      border: none;
      outline: none;
      width: 100%;
      padding: 0.54rem 0;
      font-size: 0.9rem;
    }
    .person-cell {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }
    .avatar-img,
    .avatar-fallback {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
    }
    .avatar-fallback {
      background: #dbeafe;
      color: #1e40af;
      font-weight: 800;
      font-size: 0.78rem;
      display: grid;
      place-items: center;
    }
    .row-actions { display: flex; gap: 0.35rem; }
    .mini-btn {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      border: 1px solid var(--grafia-border);
      background: #ffffff;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .mini-btn.danger { color: var(--grafia-danger); }
    .empty-msg {
      text-align: center;
      padding: 2rem;
      color: var(--grafia-ink-muted);
    }
    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
    }
  `,
})
export class ParticipantsComponent {
  readonly appState = inject(AppStateService);
  private readonly participantRepo = inject(ParticipantRepository);
  private readonly resultsRepo = inject(ResultsRepository);
  private readonly notifications = inject(NotificationService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly fb = inject(FormBuilder);

  readonly participants = signal<Participant[]>([]);
  readonly results = signal<ContestResult[]>([]);
  readonly search = signal('');
  readonly pageIndex = signal(0);
  readonly pageSize = 15;
  readonly dialogOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly historyOpen = signal(false);
  readonly historyTarget = signal<Participant | null>(null);
  private pendingPhotoUrl = '';

  readonly levelOptions: { label: string; value: VisualProfile }[] = [
    { label: 'Primaria', value: 'primaria' },
    { label: 'Bachillerato', value: 'bachillerato' },
    { label: 'Adultos', value: 'adultos' },
  ];

  readonly statusOptions: { label: string; value: RecordStatus }[] = [
    { label: 'Activo', value: 'active' },
    { label: 'Inactivo', value: 'inactive' },
  ];

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) return this.participants();
    return this.participants().filter((p) =>
      `${p.firstName} ${p.lastName} ${p.groupOrGrade} ${p.category} ${p.documentNumber ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / this.pageSize)),
  );

  readonly paged = computed(() => {
    const start = this.pageIndex() * this.pageSize;
    return this.filtered().slice(start, start + this.pageSize);
  });

  readonly historyEntries = computed(() => {
    const target = this.historyTarget();
    if (!target) return [];
    const rows: {
      contestName: string;
      date: string;
      rank: number;
      totalPoints: number;
      correctCount: number;
      incorrectCount: number;
    }[] = [];

    for (const r of this.results()) {
      const standing = r.standings.find((s) => s.participantId === target.id);
      if (standing) {
        rows.push({
          contestName: r.contestName,
          date: r.finishedAt ?? r.startedAt,
          rank: standing.rank,
          totalPoints: standing.totalPoints,
          correctCount: standing.correctCount,
          incorrectCount: standing.incorrectCount,
        });
      }
    }
    return rows;
  });

  readonly form = this.fb.nonNullable.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    documentNumber: [''],
    groupOrGrade: ['', Validators.required],
    category: ['General', Validators.required],
    educationLevel: ['bachillerato' as VisualProfile],
    status: ['active' as RecordStatus],
  });

  constructor() {
    effect(() => {
      const instId = this.appState.activeInstitution()?.id;
      if (instId) {
        void this.loadAll(instId);
      }
    });
  }

  onSearch(val: string): void {
    this.search.set(val);
    this.pageIndex.set(0);
  }

  private async loadAll(institutionId: string): Promise<void> {
    const [participants, results] = await Promise.all([
      this.participantRepo.listByInstitution(institutionId),
      this.resultsRepo.listByInstitution(institutionId),
    ]);
    this.participants.set(participants);
    this.results.set(results);
  }

  openCreate(): void {
    this.editingId.set(null);
    this.pendingPhotoUrl = '';
    this.form.reset({
      firstName: '',
      lastName: '',
      documentNumber: '',
      groupOrGrade: '',
      category: 'General',
      educationLevel: this.appState.activeProfile(),
      status: 'active',
    });
    this.dialogOpen.set(true);
  }

  openEdit(p: Participant): void {
    this.editingId.set(p.id);
    this.pendingPhotoUrl = p.photoUrl ?? '';
    this.form.reset({
      firstName: p.firstName,
      lastName: p.lastName,
      documentNumber: p.documentNumber ?? '',
      groupOrGrade: p.groupOrGrade,
      category: p.category,
      educationLevel: p.educationLevel,
      status: p.status,
    });
    this.dialogOpen.set(true);
  }

  openHistory(p: Participant): void {
    this.historyTarget.set(p);
    this.historyOpen.set(true);
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024) {
      this.notifications.warn('Imagen demasiado grande', 'La fotografía no debe superar 300 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.pendingPhotoUrl = reader.result;
      }
    };
    reader.readAsDataURL(file);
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
      const val = this.form.getRawValue();
      const input: CreateParticipantInput = {
        institutionId: instId,
        firstName: val.firstName.trim(),
        lastName: val.lastName.trim(),
        documentNumber: val.documentNumber.trim() || undefined,
        groupOrGrade: val.groupOrGrade.trim(),
        category: val.category.trim(),
        educationLevel: val.educationLevel,
        photoUrl: this.pendingPhotoUrl || undefined,
        status: val.status,
      };
      const id = this.editingId();
      if (id) {
        await this.participantRepo.update(id, input);
        this.notifications.success('Participante actualizado', `${input.firstName} ${input.lastName}`);
      } else {
        await this.participantRepo.create(input);
        this.notifications.success('Participante registrado', `${input.firstName} ${input.lastName}`);
      }
      await this.loadAll(instId);
      this.dialogOpen.set(false);
    } finally {
      this.saving.set(false);
    }
  }

  confirmDelete(p: Participant): void {
    this.confirmation.confirm({
      header: 'Eliminar participante',
      message: `¿Seguro que deseas eliminar a "${p.firstName} ${p.lastName}"?`,
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      danger: true,
      accept: async () => {
        await this.participantRepo.remove(p.id);
        const instId = this.appState.activeInstitution()?.id;
        if (instId) await this.loadAll(instId);
        this.notifications.success('Participante eliminado', `${p.firstName} ${p.lastName}`);
      },
    });
  }

  async onImportCsv(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const instId = this.appState.activeInstitution()?.id;
    if (!file || !instId) return;

    const rows = parseCsv(await file.text());
    if (rows.length === 0) return;

    const first = rows[0][0]?.toLowerCase() ?? '';
    const dataRows = first.includes('nombre') || first === 'firstname' ? rows.slice(1) : rows;
    const inputs: CreateParticipantInput[] = [];

    for (const cols of dataRows) {
      const firstName = (cols[0] ?? '').trim();
      const lastName = (cols[1] ?? '').trim();
      if (!firstName || !lastName) continue;
      inputs.push({
        institutionId: instId,
        firstName,
        lastName,
        documentNumber: (cols[2] ?? '').trim() || undefined,
        groupOrGrade: (cols[3] ?? 'General').trim() || 'General',
        category: (cols[4] ?? 'General').trim() || 'General',
        educationLevel: 'bachillerato',
        status: 'active',
      });
    }

    if (inputs.length > 0) {
      await this.participantRepo.createBulk(inputs);
      await this.loadAll(instId);
    }
    this.notifications.success('Participantes importados', `${inputs.length} registros añadidos.`);
    input.value = '';
  }
}
