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
    .page {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      max-width: 720px;
    }
    h2,
    h3 {
      margin: 0;
    }
    .block {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .month-nav {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .month-nav h3 {
      min-width: 6rem;
      text-align: center;
    }
    .list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      border-bottom: 1px solid #eee;
      padding-bottom: 0.5rem;
    }
    .empty {
      color: #666;
      border: none;
    }
    .error {
      color: #b00020;
      margin: 0;
    }
    button {
      cursor: pointer;
      padding: 0.4rem 0.75rem;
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
