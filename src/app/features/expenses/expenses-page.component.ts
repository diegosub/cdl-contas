import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Account, Card, Category, Expense, ExpenseType } from '../../../../shared/models';
import { AccountsApi } from '../../core/api/accounts.api';
import { CardsApi } from '../../core/api/cards.api';
import { CategoriesApi } from '../../core/api/categories.api';
import { ExpensesApi } from '../../core/api/expenses.api';

@Component({
  selector: 'app-expenses-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page">
      <h2>Despesas</h2>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <div class="filter">
        <label>
          Mês (YYYY-MM)
          <input
            name="yearMonth"
            [(ngModel)]="yearMonth"
            placeholder="ex.: 2026-07"
            pattern="\\d{4}-\\d{2}"
          />
        </label>
        <button type="button" (click)="applyFilter()">Filtrar</button>
        <button type="button" (click)="clearFilter()">Todos</button>
      </div>

      <form class="form" (ngSubmit)="save()">
        <label>
          Data
          <input name="date" type="date" [(ngModel)]="date" required />
        </label>
        <label>
          Descrição
          <input name="description" [(ngModel)]="description" required />
        </label>
        <label>
          Valor
          <input name="amount" type="number" step="0.01" min="0.01" [(ngModel)]="amount" required />
        </label>
        <label>
          Categoria
          <select name="categoryId" [(ngModel)]="categoryId" required>
            <option value="" disabled>Selecione</option>
            @for (cat of categories(); track cat.id) {
              <option [value]="cat.id">{{ cat.name }}</option>
            }
          </select>
        </label>
        <label>
          Tipo
          <select name="type" [(ngModel)]="type" (ngModelChange)="onTypeChange()">
            <option value="simple">Simples</option>
            <option value="card">Cartão</option>
          </select>
        </label>

        @if (type === 'simple') {
          <label>
            Conta (opcional)
            <select name="accountId" [(ngModel)]="accountId">
              <option value="">Nenhuma</option>
              @for (acc of accounts(); track acc.id) {
                <option [value]="acc.id">{{ acc.name }}</option>
              }
            </select>
          </label>
          @if (!editingId) {
            <label class="checkbox">
              <input name="paid" type="checkbox" [(ngModel)]="paid" />
              Paga?
            </label>
          }
        } @else {
          <label>
            Cartão
            <select name="cardId" [(ngModel)]="cardId" required>
              <option value="" disabled>Selecione</option>
              @for (card of cards(); track card.id) {
                <option [value]="card.id">{{ card.name }}</option>
              }
            </select>
          </label>
        }

        <label class="checkbox">
          <input name="recurring" type="checkbox" [(ngModel)]="recurring" />
          Recorrente
        </label>

        <div class="actions">
          <button type="submit">{{ editingId ? 'Salvar' : 'Criar' }}</button>
          @if (editingId) {
            <button type="button" (click)="cancelEdit()">Cancelar</button>
          }
        </div>
      </form>

      <ul class="list">
        @for (exp of items(); track exp.id) {
          <li>
            <div class="info">
              <strong>{{ exp.description }}</strong>
              <span>{{ exp.date }} · {{ formatMoney(exp.amount) }}</span>
              <span>{{ exp.type === 'card' ? 'Cartão' : 'Simples' }}</span>
              @if (exp.type === 'simple') {
                <span>{{ exp.paid ? 'Paga' : 'Em aberto' }}</span>
              }
              @if (exp.recurring) {
                <span>Recorrente (template)</span>
              }
              @if (exp.parentExpenseId) {
                <span>Ocorrência</span>
              }
            </div>
            <div class="row-actions">
              @if (exp.type === 'simple') {
                <label class="checkbox inline">
                  <input
                    type="checkbox"
                    [checked]="exp.paid"
                    (change)="togglePaid(exp, $event)"
                  />
                  Paga?
                </label>
              }
              <button type="button" (click)="startEdit(exp)">Editar</button>
              <button type="button" (click)="remove(exp)">Excluir</button>
            </div>
          </li>
        } @empty {
          <li class="empty">Nenhuma despesa encontrada.</li>
        }
      </ul>
    </section>
  `,
  styles: `
    .page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 720px;
    }
    .form,
    .filter {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .filter {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: end;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.9rem;
    }
    label.checkbox {
      flex-direction: row;
      align-items: center;
      gap: 0.5rem;
    }
    label.checkbox.inline {
      font-size: 0.85rem;
    }
    input,
    select {
      padding: 0.5rem;
      font-size: 1rem;
    }
    .actions,
    .row-actions {
      display: flex;
      gap: 0.5rem;
      flex-wrap: wrap;
      align-items: center;
    }
    button {
      cursor: pointer;
      padding: 0.4rem 0.75rem;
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
    .info {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      flex: 1;
      min-width: 12rem;
    }
    .empty {
      color: #666;
      border: none;
    }
    .error {
      color: #b00020;
      margin: 0;
    }
  `,
})
export class ExpensesPageComponent implements OnInit {
  readonly items = signal<Expense[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly error = signal<string | null>(null);

  yearMonth = '';
  activeFilter: string | undefined;

  date = '';
  description = '';
  amount = 0;
  categoryId = '';
  type: ExpenseType = 'simple';
  accountId = '';
  cardId = '';
  paid = false;
  recurring = false;
  editingId: string | null = null;

  constructor(
    private readonly api: ExpensesApi,
    private readonly categoriesApi: CategoriesApi,
    private readonly accountsApi: AccountsApi,
    private readonly cardsApi: CardsApi,
  ) {}

  ngOnInit(): void {
    void this.loadPickers();
    void this.refresh();
  }

  formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  onTypeChange(): void {
    if (this.type === 'simple') {
      this.cardId = '';
    } else {
      this.accountId = '';
      this.paid = false;
    }
  }

  applyFilter(): void {
    const value = this.yearMonth.trim();
    this.activeFilter = value === '' ? undefined : value;
    void this.refresh();
  }

  clearFilter(): void {
    this.yearMonth = '';
    this.activeFilter = undefined;
    void this.refresh();
  }

  async loadPickers(): Promise<void> {
    const [cats, accs, cardList] = await Promise.all([
      this.categoriesApi.list(),
      this.accountsApi.list(),
      this.cardsApi.list(),
    ]);
    if (cats.ok) this.categories.set(cats.data);
    if (accs.ok) this.accounts.set(accs.data);
    if (cardList.ok) this.cards.set(cardList.data);
  }

  async refresh(): Promise<void> {
    this.error.set(null);
    const filter = this.activeFilter ? { yearMonth: this.activeFilter } : undefined;
    const result = await this.api.list(filter);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.items.set(result.data);
  }

  startEdit(exp: Expense): void {
    this.editingId = exp.id;
    this.date = exp.date;
    this.description = exp.description;
    this.amount = exp.amount;
    this.categoryId = exp.categoryId;
    this.type = exp.type;
    this.accountId = exp.accountId ?? '';
    this.cardId = exp.cardId ?? '';
    this.paid = exp.paid;
    this.recurring = exp.recurring;
  }

  cancelEdit(): void {
    this.editingId = null;
    this.date = '';
    this.description = '';
    this.amount = 0;
    this.categoryId = '';
    this.type = 'simple';
    this.accountId = '';
    this.cardId = '';
    this.paid = false;
    this.recurring = false;
  }

  async save(): Promise<void> {
    this.error.set(null);

    if (this.editingId) {
      const result = await this.api.update(this.editingId, {
        date: this.date,
        categoryId: this.categoryId,
        description: this.description.trim(),
        amount: Number(this.amount),
        recurring: this.recurring,
        type: this.type,
        cardId: this.type === 'card' ? this.cardId || null : null,
        accountId: this.type === 'simple' ? this.accountId || null : null,
      });
      if (!result.ok) {
        this.error.set(result.error.message);
        return;
      }
    } else {
      const result = await this.api.create({
        date: this.date,
        categoryId: this.categoryId,
        description: this.description.trim(),
        amount: Number(this.amount),
        recurring: this.recurring,
        paid: this.type === 'simple' ? this.paid : false,
        type: this.type,
        cardId: this.type === 'card' ? this.cardId || null : null,
        accountId: this.type === 'simple' ? this.accountId || null : null,
      });
      if (!result.ok) {
        this.error.set(result.error.message);
        return;
      }
    }

    this.cancelEdit();
    await this.refresh();
  }

  async togglePaid(exp: Expense, event: Event): Promise<void> {
    const checked = (event.target as HTMLInputElement).checked;
    this.error.set(null);
    const result = await this.api.markPaid({ id: exp.id, paid: checked });
    if (!result.ok) {
      this.error.set(result.error.message);
      (event.target as HTMLInputElement).checked = exp.paid;
      return;
    }
    await this.refresh();
  }

  async remove(exp: Expense): Promise<void> {
    this.error.set(null);
    const result = await this.api.delete(exp.id);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    if (this.editingId === exp.id) {
      this.cancelEdit();
    }
    await this.refresh();
  }
}
