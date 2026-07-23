import { Component, Input } from '@angular/core';
import type { DashboardMonthTotal } from '../../../../shared/models';

@Component({
  selector: 'app-svg-bar-chart',
  standalone: true,
  template: `
    <svg
      class="chart"
      [attr.viewBox]="'0 0 ' + width + ' ' + height"
      role="img"
      [attr.aria-label]="'Gastos dos últimos 6 meses'"
    >
      @for (bar of bars; track bar.yearMonth; let i = $index) {
        <rect
          [attr.x]="bar.x"
          [attr.y]="bar.y"
          [attr.width]="barWidth"
          [attr.height]="bar.h"
          class="bar"
        />
        <text
          [attr.x]="bar.x + barWidth / 2"
          [attr.y]="height - 4"
          text-anchor="middle"
          class="label"
        >
          {{ bar.yearMonth }}
        </text>
      }
    </svg>
  `,
  styles: `
    .chart {
      width: 100%;
      max-width: 640px;
      height: auto;
      display: block;
    }
    .bar {
      fill: var(--teal);
    }
    .label {
      font-size: 10px;
      font-family: var(--font-body);
      fill: var(--ink-muted);
    }
  `,
})
export class SvgBarChartComponent {
  @Input({ required: true }) points: DashboardMonthTotal[] = [];

  readonly width = 640;
  readonly height = 220;
  readonly padBottom = 28;
  readonly padTop = 12;
  readonly gap = 12;

  get barWidth(): number {
    const n = Math.max(this.points.length, 1);
    return (this.width - this.gap * (n + 1)) / n;
  }

  get bars(): { yearMonth: string; x: number; y: number; h: number }[] {
    const max = Math.max(...this.points.map((p) => p.total), 0);
    const chartH = this.height - this.padBottom - this.padTop;
    return this.points.map((p, i) => {
      const h = max <= 0 ? 0 : (p.total / max) * chartH;
      return {
        yearMonth: p.yearMonth,
        x: this.gap + i * (this.barWidth + this.gap),
        y: this.padTop + (chartH - h),
        h,
      };
    });
  }
}
