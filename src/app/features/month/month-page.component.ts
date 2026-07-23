import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { MonthSummary } from '../../../../shared/models';
import { ExpensesApi } from '../../core/api/expenses.api';
import { MonthSummaryApi } from '../../core/api/month-summary.api';
import { SettingsApi } from '../../core/api/settings.api';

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
  selector: 'app-month-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page">
      <header class="month-nav">
        <button type="button" (click)="prevMonth()" aria-label="Mês anterior">‹</button>
        <h2>{{ yearMonth() }}</h2>
        <button type="button" (click)="nextMonth()" aria-label="Próximo mês">›</button>
      </header>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (summary(); as s) {
        <div class="indicators">
          <div class="stat">
            <span class="label">Total</span>
            <strong>{{ formatMoney(s.totalExpenses) }}</strong>
          </div>
          <div class="stat">
            <span class="label">Pago</span>
            <strong>{{ formatMoney(s.totalPaid) }}</strong>
          </div>
          <div class="stat">
            <span class="label">Pendente</span>
            <strong>{{ formatMoney(s.totalPending) }}</strong>
          </div>
          <div class="stat">
            <span class="label">Restante</span>
            <strong>{{ formatMoney(s.remainingToSpend) }}</strong>
          </div>
          <label class="inline-field">
            Limite
            <input
              name="spendingLimit"
              type="number"
              step="0.01"
              min="0"
              [(ngModel)]="spendingLimit"
              (blur)="saveSettings()"
              (keydown.enter)="saveSettings()"
            />
          </label>
          <label class="inline-field">
            Entrada
            <input
              name="income"
              type="number"
              step="0.01"
              min="0"
              [(ngModel)]="income"
              (blur)="saveSettings()"
              (keydown.enter)="saveSettings()"
            />
          </label>
          <label class="inline-field small">
            Alerta (dias)
            <input
              name="dueAlertDays"
              type="number"
              step="1"
              min="0"
              [(ngModel)]="dueAlertDays"
              (blur)="saveSettings()"
              (keydown.enter)="saveSettings()"
            />
          </label>
        </div>

        @if (s.alerts.length > 0) {
          <ul class="alerts-summary" aria-label="Alertas do mês">
            @for (alert of s.alerts; track alert.label + alert.date) {
              <li [class]="alert.severity">{{ alert.label }}</li>
            }
          </ul>
        }

        <section class="block">
          <h3>Cartões</h3>
          <ul class="list">
            @for (card of s.cardGroups; track card.cardId) {
              <li class="clickable" (click)="openStatement(card.cardId)">
                <div class="info">
                  <strong>
                    {{ card.cardName }}
                    @if (card.alertSeverity) {
                      <span class="badge" [class]="card.alertSeverity">{{ card.alertSeverity }}</span>
                    }
                  </strong>
                  <span>{{ formatMoney(card.invoiceTotal) }} · venc. {{ card.dueDate }}</span>
                  <span>{{ card.invoicePaid ? 'Fatura paga' : 'Fatura em aberto' }} · {{ card.expenseCount }} item(ns)</span>
                </div>
              </li>
            }
          </ul>
        </section>

        <section class="block">
          <h3>Despesas simples</h3>
          <ul class="list">
            @for (exp of s.simpleExpenses; track exp.id) {
              <li>
                <div class="info">
                  <strong>
                    {{ exp.description }}
                    @if (exp.alertSeverity) {
                      <span class="badge" [class]="exp.alertSeverity">{{ exp.alertSeverity }}</span>
                    }
                  </strong>
                  <span>{{ exp.date }} · {{ formatMoney(exp.amount) }}</span>
                </div>
                <label class="checkbox inline">
                  <input
                    type="checkbox"
                    [checked]="exp.paid"
                    (change)="togglePaid(exp.id, exp.paid, $event)"
                  />
                  Paga?
                </label>
              </li>
            } @empty {
              <li class="empty">Nenhuma despesa simples neste mês</li>
            }
          </ul>
        </section>
      }
    </section>
  `,
  styles: `
    .page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 720px;
    }
    .month-nav {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .month-nav h2 {
      margin: 0;
      min-width: 6rem;
      text-align: center;
    }
    .indicators {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      align-items: end;
    }
    .stat {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      min-width: 5.5rem;
    }
    .stat .label {
      font-size: 0.8rem;
      color: #555;
    }
    .inline-field {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.9rem;
    }
    .inline-field.small {
      max-width: 6rem;
    }
    .inline-field input {
      padding: 0.4rem;
      font-size: 1rem;
      width: 7rem;
    }
    .inline-field.small input {
      width: 4.5rem;
    }
    .alerts-summary {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.85rem;
      color: #555;
    }
    .alerts-summary .warning {
      color: #9a6700;
    }
    .alerts-summary .critical {
      color: #b00020;
    }
    .block h3 {
      margin: 0 0 0.5rem;
    }
    .list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    li {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      border-bottom: 1px solid #eee;
      padding-bottom: 0.75rem;
    }
    li.clickable {
      cursor: pointer;
    }
    li.clickable:hover {
      background: #fafafa;
    }
    .info {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      flex: 1;
      min-width: 12rem;
    }
    .badge {
      display: inline-block;
      margin-left: 0.4rem;
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
    }
    .badge.warning {
      color: #9a6700;
    }
    .badge.critical {
      color: #b00020;
    }
    .checkbox.inline {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.85rem;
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
export class MonthPageComponent implements OnInit {
  readonly yearMonth = signal(currentYearMonth());
  readonly summary = signal<MonthSummary | null>(null);
  readonly error = signal<string | null>(null);

  spendingLimit = 0;
  income = 0;
  dueAlertDays = 0;

  constructor(
    private readonly monthSummaryApi: MonthSummaryApi,
    private readonly settingsApi: SettingsApi,
    private readonly expensesApi: ExpensesApi,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    const fromQuery = this.route.snapshot.queryParamMap.get('yearMonth');
    if (fromQuery && /^\d{4}-\d{2}$/.test(fromQuery)) {
      this.yearMonth.set(fromQuery);
    }
    void this.refresh();
  }

  formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  prevMonth(): void {
    this.yearMonth.set(shiftYearMonth(this.yearMonth(), -1));
    void this.refresh();
  }

  nextMonth(): void {
    this.yearMonth.set(shiftYearMonth(this.yearMonth(), 1));
    void this.refresh();
  }

  openStatement(cardId: string): void {
    void this.router.navigate(['/month/cards', cardId], {
      queryParams: { yearMonth: this.yearMonth() },
    });
  }

  async refresh(): Promise<void> {
    this.error.set(null);
    const result = await this.monthSummaryApi.get({ yearMonth: this.yearMonth() });
    if (!result.ok) {
      this.error.set(result.error.message);
      this.summary.set(null);
      return;
    }
    this.summary.set(result.data);
    this.spendingLimit = result.data.spendingLimit;
    this.income = result.data.income;
    const settings = await this.settingsApi.get();
    if (settings.ok) {
      this.dueAlertDays = settings.data.dueAlertDays;
      this.spendingLimit = settings.data.spendingLimit;
      this.income = settings.data.income;
    }
  }

  async saveSettings(): Promise<void> {
    this.error.set(null);
    const result = await this.settingsApi.update({
      spendingLimit: Number(this.spendingLimit),
      income: Number(this.income),
      dueAlertDays: Number(this.dueAlertDays),
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.refresh();
  }

  async togglePaid(id: string, currentPaid: boolean, event: Event): Promise<void> {
    const checked = (event.target as HTMLInputElement).checked;
    this.error.set(null);
    const result = await this.expensesApi.markPaid({ id, paid: checked });
    if (!result.ok) {
      this.error.set(result.error.message);
      (event.target as HTMLInputElement).checked = currentPaid;
      return;
    }
    await this.refresh();
  }
}
