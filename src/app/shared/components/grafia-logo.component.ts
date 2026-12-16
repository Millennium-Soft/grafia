import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-grafia-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="grafia-brand" [class.compact]="variant() === 'compact'" [class.dark]="surface() === 'dark'">
      <img
        [src]="src()"
        [alt]="variant() === 'compact' ? 'Grafía' : 'Grafía — El arte de escribir correctamente'"
        [style.height.px]="height()"
      />
    </span>
  `,
  styles: `
    .grafia-brand {
      display: inline-flex;
      align-items: center;
      user-select: none;
    }
    .grafia-brand img {
      display: block;
      width: auto;
      object-fit: contain;
    }
  `,
})
export class GrafiaLogoComponent {
  readonly variant = input<'horizontal' | 'compact' | 'mono'>('horizontal');
  readonly surface = input<'light' | 'dark'>('light');
  readonly height = input<number>(38);

  readonly src = computed(() => {
    const v = this.variant();
    const dark = this.surface() === 'dark';
    if (v === 'mono') return 'assets/brand/grafia-isotipo-mono.svg';
    if (v === 'compact') {
      return dark ? 'assets/brand/grafia-isotipo-dark.svg' : 'assets/brand/grafia-isotipo.svg';
    }
    return dark ? 'assets/brand/grafia-horizontal-dark.svg' : 'assets/brand/grafia-horizontal.svg';
  });
}
