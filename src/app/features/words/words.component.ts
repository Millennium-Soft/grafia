import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import {
  CreateWordInput,
  EducationLevel,
  RecordStatus,
  WordDifficulty,
  WordEntry,
} from '../../core/domain';
import { WordRepository } from '../../core/repositories';
import { AppStateService } from '../../core/services/app-state.service';
import { NotificationService } from '../../core/services/notification.service';
import { GrafiaIconComponent } from '../../shared/components/grafia-icon.component';
import { parseCsv, toCsv } from '../../shared/utils/csv.utils';
import { normalizeSpanishWord } from '../../shared/utils/text.utils';

@Component({
  selector: 'app-words',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    TableModule,
    TagModule,
    GrafiaIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-header">
      <div>
        <h1 class="page-title">Banco de palabras</h1>
        <p class="page-subtitle">
          Administra el vocabulario de <strong>{{ appState.activeInstitution()?.name }}</strong>, detecta duplicados y revisa registros incompletos.
        </p>
      </div>
      <div class="actions-row">
        <label class="file-btn">
          <app-icon name="Upload" [size]="16" />
          <span>Importar CSV/JSON</span>
          <input type="file" accept=".csv,.json" hidden (change)="onImportFile($event)" />
        </label>
        <p-button label="Exportar CSV" severity="secondary" (onClick)="exportCsv()" />
        <p-button label="Exportar JSON" severity="secondary" (onClick)="exportJson()" />
        <p-button label="Nueva palabra" icon="pi pi-plus" (onClick)="openCreate()" />
      </div>
    </section>

    <div class="card-panel toolbar-panel">
      <div class="filters-grid">
        <div class="search-box">
          <app-icon name="Search" [size]="16" />
          <input
            pInputText
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
            placeholder="Buscar palabra, definición o categoría..."
          />
        </div>

        <p-select
          [options]="difficultyFilterOptions"
          optionLabel="label"
          optionValue="value"
          [ngModel]="difficultyFilter()"
          (ngModelChange)="difficultyFilter.set($event)"
          placeholder="Dificultad"
        />

        <p-select
          [options]="statusFilterOptions"
          optionLabel="label"
          optionValue="value"
          [ngModel]="statusFilter()"
          (ngModelChange)="statusFilter.set($event)"
          placeholder="Estado"
        />

        <p-button
          [label]="onlyIssues() ? 'Mostrando alertas (' + issuesCount() + ')' : 'Ver duplicados/incompletas (' + issuesCount() + ')'"
          [severity]="onlyIssues() ? 'warn' : 'secondary'"
          (onClick)="onlyIssues.set(!onlyIssues())"
        />
      </div>

      @if (duplicateGroupsCount() > 0) {
        <div class="dup-banner">
          <app-icon name="Copy" [size]="16" />
          <span>
            Se detectaron <strong>{{ duplicateGroupsCount() }}</strong> grupos de palabras duplicadas (ignorando tildes y mayúsculas).
          </span>
          <p-button
            label="Eliminar duplicados excedentes"
            size="small"
            severity="warn"
            (onClick)="confirmDeduplicate()"
          />
        </div>
      }
    </div>

    <div class="card-panel" style="margin-top: 1rem">
      <p-table
        [value]="filteredWords()"
        [paginator]="true"
        [rows]="15"
        [rowsPerPageOptions]="[15, 30, 50, 100]"
        styleClass="p-datatable-sm"
      >
        <ng-template #header>
          <tr>
            <th>#</th>
            <th>Palabra</th>
            <th>Definición</th>
            <th>Categoría</th>
            <th>Nivel / Dificultad</th>
            <th>Estado</th>
            <th>Acciones</th>
          </tr>
        </ng-template>
        <ng-template #body let-word let-rowIndex="rowIndex">
          <tr>
            <td>{{ word.legacyIndex ?? rowIndex + 1 }}</td>
            <td>
              <strong>{{ word.word }}</strong>
              @if (duplicateIds().has(word.id)) {
                <span class="badge-pill badge-warn" style="margin-left: 0.35rem">Duplicada</span>
              }
              @if (word.isIncomplete) {
                <span class="badge-pill badge-danger" style="margin-left: 0.35rem">Revisar</span>
              }
              @if (word.notes) {
                <div class="note-text">{{ word.notes }}</div>
              }
            </td>
            <td>
              <div>{{ word.definition }}</div>
              @if (word.example) {
                <div class="note-text">Ej: "{{ word.example }}"</div>
              }
            </td>
            <td>{{ word.category }}</td>
            <td>
              <span>{{ word.educationLevel }}</span> ·
              <span class="capitalize">{{ word.difficulty }}</span>
            </td>
            <td>
              <p-tag
                [value]="word.status === 'active' ? 'Activa' : 'Inactiva'"
                [severity]="word.status === 'active' ? 'success' : 'secondary'"
              />
            </td>
            <td>
              <div class="row-actions">
                <button type="button" class="mini-btn" title="Editar" (click)="openEdit(word)">
                  <app-icon name="Pencil" [size]="15" />
                </button>
                <button
                  type="button"
                  class="mini-btn"
                  [title]="word.status === 'active' ? 'Desactivar' : 'Activar'"
                  (click)="toggleStatus(word)"
                >
                  <app-icon [name]="word.status === 'active' ? 'EyeOff' : 'Eye'" [size]="15" />
                </button>
                <button type="button" class="mini-btn danger" title="Eliminar" (click)="confirmDelete(word)">
                  <app-icon name="Trash2" [size]="15" />
                </button>
              </div>
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage>
          <tr>
            <td colspan="7" class="empty-msg">No se encontraron palabras con los filtros aplicados.</td>
          </tr>
        </ng-template>
      </p-table>
    </div>

    <p-dialog
      [visible]="dialogOpen()"
      (visibleChange)="dialogOpen.set($event)"
      [modal]="true"
      [header]="editingId() ? 'Editar palabra' : 'Nueva palabra'"
      [style]="{ width: 'min(640px, 95vw)' }"
    >
      <form [formGroup]="form" (ngSubmit)="save()" class="modal-form">
        <div class="form-grid">
          <div class="field-group">
            <label for="wordText">Palabra *</label>
            <input id="wordText" pInputText formControlName="word" placeholder="Ej. Inmarcesible" />
            @if (form.controls.word.invalid && form.controls.word.touched) {
              <span class="field-error">La palabra es obligatoria.</span>
            }
          </div>
          <div class="field-group">
            <label for="wordCat">Categoría *</label>
            <input id="wordCat" pInputText formControlName="category" placeholder="Ej. Homófonos, Acentuación..." />
          </div>
        </div>

        <div class="field-group">
          <label for="wordDef">Definición *</label>
          <textarea id="wordDef" pTextarea rows="2" formControlName="definition"></textarea>
          @if (form.controls.definition.invalid && form.controls.definition.touched) {
            <span class="field-error">La definición es obligatoria.</span>
          }
        </div>

        <div class="field-group">
          <label for="wordEx">Ejemplo de uso</label>
          <input id="wordEx" pInputText formControlName="example" placeholder="Oración de contexto opcional" />
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label for="wordLevel">Nivel educativo</label>
            <p-select
              inputId="wordLevel"
              [options]="levelOptions"
              optionLabel="label"
              optionValue="value"
              formControlName="educationLevel"
            />
          </div>
          <div class="field-group">
            <label for="wordDiff">Dificultad</label>
            <p-select
              inputId="wordDiff"
              [options]="difficultyOptions"
              optionLabel="label"
              optionValue="value"
              formControlName="difficulty"
            />
          </div>
          <div class="field-group">
            <label for="wordStat">Estado</label>
            <p-select
              inputId="wordStat"
              [options]="statusOptions"
              optionLabel="label"
              optionValue="value"
              formControlName="status"
            />
          </div>
        </div>

        <div class="field-group">
          <label for="wordNotes">Observaciones</label>
          <input id="wordNotes" pInputText formControlName="notes" placeholder="Notas lingüísticas o editoriales" />
        </div>

        <div class="modal-footer">
          <p-button label="Cancelar" severity="secondary" type="button" (onClick)="dialogOpen.set(false)" />
          <p-button label="Guardar" type="submit" [loading]="saving()" />
        </div>
      </form>
    </p-dialog>
  `,
  styles: `
    .file-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.58rem 0.95rem;
      border-radius: 8px;
      border: 1px solid var(--grafia-border);
      background: #ffffff;
      font-weight: 600;
      font-size: 0.9rem;
      cursor: pointer;
    }
    .filters-grid {
      display: grid;
      grid-template-columns: 1.5fr 1fr 1fr auto;
      gap: 0.75rem;
      align-items: center;
    }
    .search-box {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      border: 1px solid var(--grafia-border);
      border-radius: 8px;
      padding: 0 0.75rem;
      background: #ffffff;
    }
    .search-box input {
      border: none;
      box-shadow: none;
      width: 100%;
    }
    .dup-banner {
      margin-top: 0.85rem;
      padding: 0.7rem 0.95rem;
      border-radius: 10px;
      background: #fffbeb;
      border: 1px solid #fde68a;
      color: #92400e;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.65rem;
      font-size: 0.88rem;
    }
    .dup-banner p-button {
      margin-left: auto;
    }
    .note-text {
      font-size: 0.78rem;
      color: var(--grafia-ink-muted);
      margin-top: 0.15rem;
    }
    .capitalize {
      text-transform: capitalize;
    }
    .row-actions {
      display: flex;
      gap: 0.35rem;
    }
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
      color: var(--grafia-ink);
    }
    .mini-btn.danger {
      color: var(--grafia-danger);
    }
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
    @media (max-width: 900px) {
      .filters-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class WordsComponent {
  readonly appState = inject(AppStateService);
  private readonly wordRepo = inject(WordRepository);
  private readonly notifications = inject(NotificationService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly fb = inject(FormBuilder);

  readonly words = signal<WordEntry[]>([]);
  readonly searchTerm = signal('');
  readonly difficultyFilter = signal<WordDifficulty | 'all'>('all');
  readonly statusFilter = signal<RecordStatus | 'all'>('all');
  readonly onlyIssues = signal(false);
  readonly dialogOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);

  readonly difficultyFilterOptions = [
    { label: 'Todas las dificultades', value: 'all' },
    { label: 'Básica', value: 'basica' },
    { label: 'Intermedia', value: 'intermedia' },
    { label: 'Avanzada', value: 'avanzada' },
    { label: 'Experta', value: 'experta' },
  ];

  readonly statusFilterOptions = [
    { label: 'Todos los estados', value: 'all' },
    { label: 'Activas', value: 'active' },
    { label: 'Inactivas', value: 'inactive' },
  ];

  readonly levelOptions: { label: string; value: EducationLevel }[] = [
    { label: 'General', value: 'general' },
    { label: 'Primaria', value: 'primaria' },
    { label: 'Bachillerato', value: 'bachillerato' },
    { label: 'Adultos', value: 'adultos' },
  ];

  readonly difficultyOptions: { label: string; value: WordDifficulty }[] = [
    { label: 'Básica', value: 'basica' },
    { label: 'Intermedia', value: 'intermedia' },
    { label: 'Avanzada', value: 'avanzada' },
    { label: 'Experta', value: 'experta' },
  ];

  readonly statusOptions: { label: string; value: RecordStatus }[] = [
    { label: 'Activa', value: 'active' },
    { label: 'Inactiva', value: 'inactive' },
  ];

  readonly duplicateIds = computed(() => {
    const groups = new Map<string, string[]>();
    for (const w of this.words()) {
      const key = w.normalizedWord || normalizeSpanishWord(w.word);
      const list = groups.get(key) ?? [];
      list.push(w.id);
      groups.set(key, list);
    }
    const ids = new Set<string>();
    for (const list of groups.values()) {
      if (list.length > 1) {
        list.forEach((id) => ids.add(id));
      }
    }
    return ids;
  });

  readonly duplicateGroupsCount = computed(() => {
    const groups = new Map<string, number>();
    for (const w of this.words()) {
      const key = w.normalizedWord || normalizeSpanishWord(w.word);
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    let count = 0;
    for (const total of groups.values()) {
      if (total > 1) count += 1;
    }
    return count;
  });

  readonly issuesCount = computed(() => {
    const dups = this.duplicateIds();
    return this.words().filter((w) => w.isIncomplete || dups.has(w.id)).length;
  });

  readonly filteredWords = computed(() => {
    const q = normalizeSpanishWord(this.searchTerm());
    const diff = this.difficultyFilter();
    const stat = this.statusFilter();
    const issues = this.onlyIssues();
    const dups = this.duplicateIds();

    return this.words().filter((w) => {
      if (diff !== 'all' && w.difficulty !== diff) return false;
      if (stat !== 'all' && w.status !== stat) return false;
      if (issues && !w.isIncomplete && !dups.has(w.id)) return false;
      if (q) {
        const hay = `${normalizeSpanishWord(w.word)} ${normalizeSpanishWord(w.definition)} ${normalizeSpanishWord(w.category)}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  readonly form = this.fb.nonNullable.group({
    word: ['', [Validators.required]],
    definition: ['', [Validators.required]],
    example: [''],
    category: ['Vocabulario general', [Validators.required]],
    educationLevel: ['general' as EducationLevel],
    difficulty: ['intermedia' as WordDifficulty],
    notes: [''],
    status: ['active' as RecordStatus],
  });

  constructor() {
    effect(() => {
      const instId = this.appState.activeInstitution()?.id;
      if (instId) {
        void this.loadWords(instId);
      }
    });
  }

  private async loadWords(institutionId: string): Promise<void> {
    this.words.set(await this.wordRepo.listByInstitution(institutionId));
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.reset({
      word: '',
      definition: '',
      example: '',
      category: 'Vocabulario general',
      educationLevel: 'general',
      difficulty: 'intermedia',
      notes: '',
      status: 'active',
    });
    this.dialogOpen.set(true);
  }

  openEdit(entry: WordEntry): void {
    this.editingId.set(entry.id);
    this.form.reset({
      word: entry.word,
      definition: entry.definition,
      example: entry.example,
      category: entry.category,
      educationLevel: entry.educationLevel,
      difficulty: entry.difficulty,
      notes: entry.notes,
      status: entry.status,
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
      const val = this.form.getRawValue();
      const editing = this.editingId();
      if (editing) {
        await this.wordRepo.update(editing, {
          ...val,
          isIncomplete: val.word.trim().length === 0 || val.definition.trim().length === 0,
        });
        this.notifications.success('Palabra actualizada', val.word);
      } else {
        const normalized = normalizeSpanishWord(val.word);
        const dupExists = this.words().some((w) => w.normalizedWord === normalized);
        if (dupExists) {
          this.notifications.warn('Posible duplicado', `"${val.word}" ya existe en el banco.`);
        }
        const input: CreateWordInput = {
          institutionId: instId,
          ...val,
        };
        await this.wordRepo.create(input);
        this.notifications.success('Palabra agregada', val.word);
      }
      await this.loadWords(instId);
      this.dialogOpen.set(false);
    } finally {
      this.saving.set(false);
    }
  }

  async toggleStatus(entry: WordEntry): Promise<void> {
    const next: RecordStatus = entry.status === 'active' ? 'inactive' : 'active';
    await this.wordRepo.update(entry.id, { status: next });
    const instId = this.appState.activeInstitution()?.id;
    if (instId) await this.loadWords(instId);
  }

  confirmDelete(entry: WordEntry): void {
    this.confirmation.confirm({
      header: 'Eliminar palabra',
      message: `¿Seguro que deseas eliminar "${entry.word}" del banco?`,
      acceptLabel: 'Eliminar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: async () => {
        await this.wordRepo.remove(entry.id);
        const instId = this.appState.activeInstitution()?.id;
        if (instId) await this.loadWords(instId);
        this.notifications.success('Palabra eliminada', entry.word);
      },
    });
  }

  confirmDeduplicate(): void {
    const seen = new Set<string>();
    const idsToDelete: string[] = [];
    for (const w of this.words()) {
      const key = w.normalizedWord || normalizeSpanishWord(w.word);
      if (seen.has(key)) {
        idsToDelete.push(w.id);
      } else {
        seen.add(key);
      }
    }
    if (idsToDelete.length === 0) return;

    this.confirmation.confirm({
      header: 'Limpiar duplicados',
      message: `Se conservará la primera aparición de cada palabra y se eliminarán ${idsToDelete.length} registros duplicados (incluyendo rellenos heredados repetidos). ¿Continuar?`,
      acceptLabel: 'Limpiar duplicados',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-warning',
      accept: async () => {
        await this.wordRepo.removeBulk(idsToDelete);
        const instId = this.appState.activeInstitution()?.id;
        if (instId) await this.loadWords(instId);
        this.notifications.success('Duplicados eliminados', `${idsToDelete.length} registros depurados.`);
      },
    });
  }

  async onImportFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const instId = this.appState.activeInstitution()?.id;
    if (!file || !instId) return;

    const text = await file.text();
    const existingKeys = new Set(this.words().map((w) => w.normalizedWord));
    const toImport: CreateWordInput[] = [];
    let skippedDup = 0;

    if (file.name.toLowerCase().endsWith('.json')) {
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed)) {
        this.notifications.error('JSON inválido', 'El archivo JSON debe contener un arreglo de palabras.');
        return;
      }
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const word = String(rec['word'] ?? rec['palabra'] ?? '').trim();
        const definition = String(rec['definition'] ?? rec['definicion'] ?? '').trim();
        if (!word) continue;
        const norm = normalizeSpanishWord(word);
        if (existingKeys.has(norm)) {
          skippedDup++;
          continue;
        }
        existingKeys.add(norm);
        toImport.push({
          institutionId: instId,
          word,
          definition,
          example: String(rec['example'] ?? rec['ejemplo'] ?? '').trim(),
          category: String(rec['category'] ?? rec['categoria'] ?? 'Importadas').trim(),
          educationLevel: 'general',
          difficulty: 'intermedia',
          notes: String(rec['notes'] ?? rec['observaciones'] ?? '').trim(),
          status: definition ? 'active' : 'inactive',
        });
      }
    } else {
      const rows = parseCsv(text);
      if (rows.length === 0) return;
      const hasHeader = rows[0][0]?.toLowerCase().includes('palab') || rows[0][0]?.toLowerCase() === 'word';
      const dataRows = hasHeader ? rows.slice(1) : rows;
      for (const cols of dataRows) {
        const word = (cols[0] ?? '').trim();
        const definition = (cols[1] ?? '').trim();
        if (!word) continue;
        const norm = normalizeSpanishWord(word);
        if (existingKeys.has(norm)) {
          skippedDup++;
          continue;
        }
        existingKeys.add(norm);
        toImport.push({
          institutionId: instId,
          word,
          definition,
          example: (cols[2] ?? '').trim(),
          category: (cols[3] ?? 'Importadas').trim() || 'Importadas',
          educationLevel: 'general',
          difficulty: 'intermedia',
          notes: (cols[4] ?? '').trim(),
          status: definition ? 'active' : 'inactive',
        });
      }
    }

    if (toImport.length > 0) {
      await this.wordRepo.createBulk(toImport);
      await this.loadWords(instId);
    }
    this.notifications.success(
      'Importación completada',
      `${toImport.length} importadas, ${skippedDup} duplicadas omitidas.`,
    );
    input.value = '';
  }

  exportCsv(): void {
    const csv = toCsv(
      ['Palabra', 'Definición', 'Ejemplo', 'Categoría', 'Nivel', 'Dificultad', 'Estado', 'Observaciones'],
      this.filteredWords().map((w) => [
        w.word,
        w.definition,
        w.example,
        w.category,
        w.educationLevel,
        w.difficulty,
        w.status,
        w.notes,
      ]),
    );
    downloadTextFile('grafia-palabras.csv', csv, 'text/csv;charset=utf-8');
  }

  exportJson(): void {
    const json = JSON.stringify(this.filteredWords(), null, 2);
    downloadTextFile('grafia-palabras.json', json, 'application/json');
  }
}

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
