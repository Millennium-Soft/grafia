import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { GrafiaIconComponent } from '../components/grafia-icon.component';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [GrafiaIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="g-modal-backdrop" (click)="visibleChange.emit(false)" (keydown.escape)="visibleChange.emit(false)">
        <div
          class="g-modal-dialog"
          [style.width]="width()"
          role="dialog"
          aria-modal="true"
          (click)="$event.stopPropagation()"
        >
          <div class="g-modal-header">
            <h3>{{ header() }}</h3>
            <button
              type="button"
              class="modal-x"
              (click)="visibleChange.emit(false)"
              aria-label="Cerrar diálogo"
            >
              <app-icon name="X" [size]="18" />
            </button>
          </div>
          <div class="g-modal-body">
            <ng-content />
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .modal-x {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      border: 1px solid var(--grafia-border);
      background: #ffffff;
      color: var(--grafia-ink-muted);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
  `,
})
export class GrafiaModalComponent {
  readonly visible = input<boolean>(false);
  readonly header = input<string>('');
  readonly width = input<string>('min(680px, 95vw)');
  readonly visibleChange = output<boolean>();
}
