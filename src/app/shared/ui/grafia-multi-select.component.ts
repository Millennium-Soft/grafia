import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { GrafiaIconComponent } from '../components/grafia-icon.component';

@Component({
  selector: 'app-multi-select',
  standalone: true,
  imports: [FormsModule, GrafiaIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => GrafiaMultiSelectComponent),
      multi: true,
    },
  ],
  template: `
    <div class="ms-wrapper">
      <button type="button" class="ms-trigger" (click)="open.set(!open())">
        <span class="ms-summary">
          @if (selectedIds().length === 0) {
            <span class="ms-placeholder">{{ placeholder() }}</span>
          } @else {
            <span><strong>{{ selectedIds().length }}</strong> seleccionado(s)</span>
          }
        </span>
        <app-icon name="ChevronRight" [size]="16" />
      </button>

      @if (open()) {
        <div class="ms-dropdown">
          <div class="ms-search">
            <input
              type="text"
              class="g-input"
              [ngModel]="filterText()"
              (ngModelChange)="filterText.set($event)"
              placeholder="Filtrar..."
            />
            <button type="button" class="g-btn g-btn-secondary g-btn-sm" (click)="selectAll()">
              Todos
            </button>
            <button type="button" class="g-btn g-btn-secondary g-btn-sm" (click)="clearAll()">
              Ninguno
            </button>
          </div>
          <div class="ms-list">
            @for (item of filteredOptions(); track item.value) {
              <label class="ms-option">
                <input
                  type="checkbox"
                  [checked]="selectedSet().has(item.value)"
                  (change)="toggle(item.value)"
                />
                <span>{{ item.label }}</span>
              </label>
            } @empty {
              <div class="ms-empty">Sin coincidencias</div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .ms-wrapper {
      position: relative;
    }
    .ms-trigger {
      width: 100%;
      min-height: 40px;
      padding: 0.5rem 0.75rem;
      border-radius: 9px;
      border: 1px solid var(--grafia-border);
      background: #ffffff;
      color: var(--grafia-ink);
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;
      font-size: 0.9rem;
    }
    .ms-placeholder {
      color: var(--grafia-ink-muted);
    }
    .ms-dropdown {
      margin-top: 0.35rem;
      border: 1px solid var(--grafia-border);
      border-radius: 12px;
      background: #ffffff;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.12);
      padding: 0.65rem;
    }
    .ms-search {
      display: flex;
      gap: 0.4rem;
      margin-bottom: 0.55rem;
    }
    .ms-list {
      max-height: 190px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .ms-option {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.35rem 0.45rem;
      border-radius: 7px;
      cursor: pointer;
      font-size: 0.87rem;
    }
    .ms-option:hover {
      background: var(--grafia-surface-alt);
    }
    .ms-empty {
      padding: 0.75rem;
      text-align: center;
      color: var(--grafia-ink-muted);
      font-size: 0.84rem;
    }
  `,
})
export class GrafiaMultiSelectComponent implements ControlValueAccessor {
  readonly options = input<Record<string, unknown>[]>([]);
  readonly optionLabel = input<string>('label');
  readonly optionValue = input<string>('id');
  readonly placeholder = input<string>('Seleccionar...');

  readonly open = signal(false);
  readonly filterText = signal('');
  readonly selectedIds = signal<string[]>([]);
  readonly selectedSet = computed(() => new Set(this.selectedIds()));

  readonly normalizedOptions = computed(() => {
    const labelKey = this.optionLabel();
    const valKey = this.optionValue();
    return this.options().map((opt) => ({
      label: String(opt[labelKey] ?? ''),
      value: String(opt[valKey] ?? ''),
    }));
  });

  readonly filteredOptions = computed(() => {
    const q = this.filterText().trim().toLowerCase();
    if (!q) return this.normalizedOptions();
    return this.normalizedOptions().filter((o) => o.label.toLowerCase().includes(q));
  });

  private onChange: (val: string[]) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string[] | null): void {
    this.selectedIds.set(Array.isArray(value) ? value : []);
  }

  registerOnChange(fn: (val: string[]) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  toggle(value: string): void {
    const next = new Set(this.selectedIds());
    if (next.has(value)) next.delete(value);
    else next.add(value);
    const arr = Array.from(next);
    this.selectedIds.set(arr);
    this.onChange(arr);
    this.onTouched();
  }

  selectAll(): void {
    const arr = this.filteredOptions().map((o) => o.value);
    this.selectedIds.set(arr);
    this.onChange(arr);
    this.onTouched();
  }

  clearAll(): void {
    this.selectedIds.set([]);
    this.onChange([]);
    this.onTouched();
  }
}
