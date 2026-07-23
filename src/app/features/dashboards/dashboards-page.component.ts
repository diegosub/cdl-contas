import { Component, OnInit, signal } from '@angular/core';
import type { DashboardCategoryTotal, DashboardMonthTotal } from '../../../../shared/models';
import { DashboardApi } from '../../core/api/dashboard.api';
import { SvgBarChartComponent } from './svg-bar-chart.component';

function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

@Component({
  selector: 'app-dashboards-page',
  standalone: true,
  imports: [SvgBarChartComponent],
  template: `
    <section class="page">
      <h2>Dashboards</h2>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <section class="block">
        <h3>Últimos 6 meses</h3>
        @if (months().length > 0) {
          <app-svg-bar-chart [points]="months()" />
        }
      </section>

      <section class="block">
        <header class="month-nav">
          <button type="button" (click)="prevMonth()" aria-label="Mês anterior">‹</button>
          <h3>{{ categoryYearMonth() }}</h3>
          <button type="button" (click)="nextMonth()" aria-label="Próximo mês">›</button>
        </header>

        <ul class="list">
          @for (row of categories(); track row.categoryId) {
            <li>
              <span>{{ row.name }}</span>
              <strong>{{ formatMoney(row.total) }}</strong>
            </li>
          } @empty {
            <li class="empty">Sem despesas neste mês</li>
          }
        </ul>
      </section>
    </section>
  `,
  styles: `
    .block {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding: 1.1rem 1.15rem;
      border-radius: var(--radius);
      background: var(--surface);
      border: 1px solid var(--line);
      backdrop-filter: blur(8px);
      box-shadow: var(--shadow-soft);
    }
    .block h3 {
      font-size: 1.15rem;
    }
    .month-nav {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .month-nav h3 {
      min-width: 7rem;
      text-align: center;
      margin: 0;
    }
    .list > li {
      justify-content: space-between;
    }
    .list > li strong {
      font-variant-numeric: tabular-nums;
      color: var(--teal-deep);
    }
  `,
})
export class DashboardsPageComponent implements OnInit {
  readonly months = signal<DashboardMonthTotal[]>([]);
  readonly categories = signal<DashboardCategoryTotal[]>([]);
  readonly categoryYearMonth = signal(currentYearMonth());
  readonly error = signal<string | null>(null);

  constructor(private readonly dashboardApi: DashboardApi) {}

  ngOnInit(): void {
    void this.loadMonths();
    void this.loadCategories();
  }

  formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  prevMonth(): void {
    this.categoryYearMonth.set(shiftYearMonth(this.categoryYearMonth(), -1));
    void this.loadCategories();
  }

  nextMonth(): void {
    this.categoryYearMonth.set(shiftYearMonth(this.categoryYearMonth(), 1));
    void this.loadCategories();
  }

  async loadMonths(): Promise<void> {
    this.error.set(null);
    const result = await this.dashboardApi.lastSixMonths();
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.months.set(result.data);
  }

  async loadCategories(): Promise<void> {
    this.error.set(null);
    const result = await this.dashboardApi.categoriesByMonth({
      yearMonth: this.categoryYearMonth(),
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.categories.set(result.data);
  }
}
