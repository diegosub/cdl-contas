import { Component, OnInit, signal } from '@angular/core';
import type {
  DashboardCategoryExpense,
  DashboardCategoryTotal,
  DashboardMonthTotal,
} from '../../../../shared/models';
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

type CategoryModalState = {
  name: string;
  total: number;
  items: DashboardCategoryExpense[];
};

@Component({
  selector: 'app-dashboards-page',
  standalone: true,
  imports: [SvgBarChartComponent],
  template: `
    <section class="page dashboards-page">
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
            <li class="clickable" (click)="openCategoryExpenses(row)">
              <span>{{ row.name }}</span>
              <strong>{{ formatMoney(row.total) }}</strong>
            </li>
          } @empty {
            <li class="empty">Sem despesas neste mês</li>
          }
        </ul>
      </section>
    </section>

    @if (categoryModal(); as modal) {
      <div class="modal-host">
        <div class="backdrop" (click)="closeCategoryModal()" role="presentation"></div>
        <div
          class="dialog"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="'Despesas de ' + modal.name"
          (click)="$event.stopPropagation()"
        >
          <header class="dialog-head">
            <div>
              <h3>{{ modal.name }}</h3>
              <p class="meta">{{ categoryYearMonth() }} · {{ formatMoney(modal.total) }}</p>
            </div>
            <button type="button" class="close" (click)="closeCategoryModal()" aria-label="Fechar">
              ×
            </button>
          </header>

          <ul class="expense-list">
            @for (item of modal.items; track item.id) {
              <li>
                <span class="desc">{{ item.description }}</span>
                <span class="date">{{ item.date }}</span>
                <strong>{{ formatMoney(item.amount) }}</strong>
              </li>
            } @empty {
              <li class="empty">Nenhuma despesa nesta categoria</li>
            }
          </ul>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .dashboards-page {
      max-width: none;
      width: 100%;
      animation: none;
    }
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
    .list > li.clickable {
      cursor: pointer;
      transition: background 0.14s var(--ease);
    }
    .list > li.clickable:hover {
      background: rgba(15, 124, 120, 0.06);
    }
    .list > li strong {
      font-variant-numeric: tabular-nums;
      color: var(--teal-deep);
    }

    .modal-host {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: grid;
      place-items: center;
      padding: 1.25rem;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgba(16, 42, 67, 0.62);
    }
    .dialog {
      position: relative;
      z-index: 1;
      width: min(32rem, 100%);
      max-height: min(90vh, 42rem);
      overflow: auto;
      padding: 1.35rem 1.4rem 1.4rem;
      border-radius: 16px;
      background: #ffffff;
      border: 1px solid rgba(16, 42, 67, 0.1);
      box-shadow:
        0 24px 48px rgba(16, 42, 67, 0.22),
        0 2px 8px rgba(16, 42, 67, 0.08);
      color: var(--ink);
    }
    .dialog-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1rem;
      padding-bottom: 0.85rem;
      border-bottom: 1px solid rgba(16, 42, 67, 0.08);
    }
    .dialog-head h3 {
      margin: 0;
      font-family: var(--font-display);
      font-size: 1.25rem;
      letter-spacing: -0.02em;
      color: var(--ink);
    }
    .meta {
      margin: 0.25rem 0 0;
      font-size: 0.82rem;
      color: var(--ink-muted);
    }
    .close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 2.1rem;
      height: 2.1rem;
      padding: 0;
      font-size: 1.4rem;
      line-height: 1;
      border: 1px solid transparent;
      border-radius: 10px;
      background: rgba(16, 42, 67, 0.04);
      color: var(--ink-muted);
      cursor: pointer;
    }
    .close:hover {
      background: rgba(16, 42, 67, 0.08);
      color: var(--ink);
      border-color: rgba(16, 42, 67, 0.1);
    }
    .expense-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0;
    }
    .expense-list > li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 5.5rem 5.75rem;
      gap: 0.5rem;
      align-items: center;
      padding: 0.45rem 0;
      border-bottom: 1px solid rgba(16, 42, 67, 0.08);
      font-size: 0.85rem;
    }
    .expense-list > li:last-child {
      border-bottom: none;
    }
    .expense-list .desc {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .expense-list .date {
      color: var(--ink-muted);
      font-size: 0.78rem;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
    .expense-list strong {
      text-align: right;
      font-variant-numeric: tabular-nums;
      color: var(--teal-deep);
    }
    .expense-list > li.empty {
      display: block;
      padding: 0.75rem 0;
      color: var(--ink-muted);
    }
  `,
})
export class DashboardsPageComponent implements OnInit {
  readonly months = signal<DashboardMonthTotal[]>([]);
  readonly categories = signal<DashboardCategoryTotal[]>([]);
  readonly categoryYearMonth = signal(currentYearMonth());
  readonly error = signal<string | null>(null);
  readonly categoryModal = signal<CategoryModalState | null>(null);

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

  closeCategoryModal(): void {
    this.categoryModal.set(null);
  }

  async openCategoryExpenses(row: DashboardCategoryTotal): Promise<void> {
    this.error.set(null);
    const result = await this.dashboardApi.expensesByCategory({
      yearMonth: this.categoryYearMonth(),
      categoryId: row.categoryId,
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.categoryModal.set({
      name: row.name,
      total: row.total,
      items: result.data,
    });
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
