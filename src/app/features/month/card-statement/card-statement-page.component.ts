import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { Account, CardStatement } from '../../../../../shared/models';
import { AccountsApi } from '../../../core/api/accounts.api';
import { CardsApi } from '../../../core/api/cards.api';

function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

@Component({
  selector: 'app-card-statement-page',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="page">
      <p>
        <a [routerLink]="['/month']" [queryParams]="{ yearMonth }">← Voltar ao mês</a>
      </p>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (statement(); as st) {
        <header>
          <h2>{{ st.cardName }}</h2>
          <p class="meta">
            Ciclo {{ st.yearMonth }} · Total {{ formatMoney(st.invoiceTotal) }} ·
            {{ st.invoicePaid ? 'Paga' : 'Em aberto' }} · Venc. {{ st.dueDate }}
          </p>
        </header>

        <ul class="list">
          @for (exp of st.expenses; track exp.id) {
            <li>
              <div class="info">
                <strong>{{ exp.description }}</strong>
                <span>{{ exp.date }} · {{ formatMoney(exp.amount) }}</span>
              </div>
            </li>
          } @empty {
            <li class="empty">Nenhuma despesa neste ciclo</li>
          }
        </ul>

        <div class="actions">
          @if (!st.invoicePaid) {
            <label>
              Conta
              <select name="accountId" [(ngModel)]="accountId">
                <option value="" disabled>Selecione</option>
                @for (acc of accounts(); track acc.id) {
                  <option [value]="acc.id">{{ acc.name }} ({{ formatMoney(acc.balance) }})</option>
                }
              </select>
            </label>
            <button type="button" [disabled]="!accountId" (click)="pay()">Pagar fatura</button>
          } @else {
            <button type="button" (click)="unpay()">Estornar</button>
          }
        </div>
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
    h2 {
      margin: 0;
    }
    .meta {
      margin: 0.35rem 0 0;
      color: #555;
    }
    a {
      color: #333;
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
      border-bottom: 1px solid #eee;
      padding-bottom: 0.75rem;
    }
    .info {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .empty {
      color: #666;
      border: none;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: end;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.9rem;
    }
    select {
      padding: 0.5rem;
      font-size: 1rem;
      min-width: 14rem;
    }
    button {
      cursor: pointer;
      padding: 0.4rem 0.75rem;
    }
    button:disabled {
      cursor: not-allowed;
      opacity: 0.6;
    }
    .error {
      color: #b00020;
      margin: 0;
    }
  `,
})
export class CardStatementPageComponent implements OnInit {
  readonly statement = signal<CardStatement | null>(null);
  readonly accounts = signal<Account[]>([]);
  readonly error = signal<string | null>(null);

  cardId = '';
  yearMonth = currentYearMonth();
  accountId = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly cardsApi: CardsApi,
    private readonly accountsApi: AccountsApi,
  ) {}

  ngOnInit(): void {
    this.cardId = this.route.snapshot.paramMap.get('cardId') ?? '';
    this.yearMonth = this.route.snapshot.queryParamMap.get('yearMonth') ?? currentYearMonth();
    void this.loadAccounts();
    void this.refresh();
  }

  formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  async loadAccounts(): Promise<void> {
    const result = await this.accountsApi.list();
    if (result.ok) {
      this.accounts.set(result.data);
    }
  }

  async refresh(): Promise<void> {
    this.error.set(null);
    if (!this.cardId) {
      this.error.set('Cartão inválido');
      return;
    }
    const result = await this.cardsApi.getStatement({
      cardId: this.cardId,
      yearMonth: this.yearMonth,
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      this.statement.set(null);
      return;
    }
    this.statement.set(result.data);
  }

  async pay(): Promise<void> {
    this.error.set(null);
    if (!this.accountId) {
      this.error.set('Selecione uma conta');
      return;
    }
    const result = await this.cardsApi.payInvoice({
      cardId: this.cardId,
      yearMonth: this.yearMonth,
      accountId: this.accountId,
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.refresh();
    await this.loadAccounts();
  }

  async unpay(): Promise<void> {
    this.error.set(null);
    const result = await this.cardsApi.unpayInvoice({
      cardId: this.cardId,
      yearMonth: this.yearMonth,
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.refresh();
    await this.loadAccounts();
  }
}
