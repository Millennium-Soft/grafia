import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  viewChild,
} from '@angular/core';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  ChartType,
  DoughnutController,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PieController,
  PointElement,
  Tooltip,
} from 'chart.js';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  DoughnutController,
  PieController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
);

@Component({
  selector: 'app-chart-canvas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="chart-wrapper" [style.height.px]="height()">
      <canvas #canvasRef></canvas>
    </div>
  `,
  styles: `
    .chart-wrapper {
      position: relative;
      width: 100%;
    }
  `,
})
export class ChartCanvasComponent implements OnDestroy {
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvasRef');
  private chartInstance: Chart | null = null;

  readonly type = input.required<ChartType>();
  readonly data = input.required<ChartConfiguration['data']>();
  readonly options = input<ChartConfiguration['options']>({});
  readonly height = input<number>(260);

  constructor() {
    effect(() => {
      const canvas = this.canvasRef().nativeElement;
      const type = this.type();
      const data = this.data();
      const options = this.options();

      this.chartInstance?.destroy();
      this.chartInstance = new Chart(canvas, {
        type,
        data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: { boxWidth: 12, padding: 14 },
            },
          },
          ...options,
        },
      });
    });
  }

  ngOnDestroy(): void {
    this.chartInstance?.destroy();
  }
}
