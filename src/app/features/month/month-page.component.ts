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
    .month-nav {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .month-nav h2 {
      margin: 0;
      min-width: 7rem;
      text-align: center;
      font-size: 1.85rem;
    }
    .indicators {
      display: flex;
      flex-wrap: wrap;
      gap: 0.85rem;
      align-items: end;
      padding: 1.1rem 1.15rem;
      border-radius: var(--radius);
      background: var(--surface);
      border: 1px solid var(--line);
      backdrop-filter: blur(10px);
      box-shadow: var(--shadow-soft);
    }
    .stat {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      min-width: 5.8rem;
      padding-right: 0.5rem;
    }
    .stat .label {
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--ink-muted);
    }
    .stat strong {
      font-family: var(--font-display);
      font-size: 1.15rem;
      letter-spacing: -0.02em;
    }
    .inline-field {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--ink-soft);
    }
    .inline-field.small {
      max-width: 6rem;
    }
    .inline-field input {
      width: 7rem;
    }
    .inline-field.small input {
      width: 4.5rem;
    }
    .alerts-summary {
      list-style: none;
      margin: 0;
      padding: 0.7rem 0.9rem;
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      font-size: 0.88rem;
      border-radius: var(--radius-sm);
      background: rgba(16, 42, 67, 0.04);
      border: 1px dashed var(--line-strong);
    }
    .alerts-summary .warning {
      color: var(--warning);
    }
    .alerts-summary .critical {
      color: var(--critical);
      font-weight: 600;
    }
    .block h3 {
      margin: 0 0 0.55rem;
      font-size: 1.15rem;
    }
    .list > li.clickable {
      cursor: pointer;
    }
    .list > li.clickable:hover {
      transform: translateY(-1px);
      border-color: rgba(15, 124, 120, 0.45);
    }
    .badge {
      display: inline-block;
      margin-left: 0.4rem;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .badge.warning {
      color: var(--warning);
    }
    .badge.critical {
      color: var(--critical);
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
