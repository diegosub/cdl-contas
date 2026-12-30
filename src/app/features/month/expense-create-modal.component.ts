import {
  Component,
  ElementRef,
  OnInit,
  afterNextRender,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Category, ExpenseType } from '../../../../shared/models';
import { CategoriesApi } from '../../core/api/categories.api';
import { ExpensesApi } from '../../core/api/expenses.api';
import { ROW_BG_COLOR_PALETTE } from '../../shared/color-palette';
import { parseExpenseAmount } from '../../../../shared/expense-amount';

export type ExpenseModalMode = 'simple' | 'card';

export type ExpenseModalDraft = {
  id: string;
  date: string;
  description: string;
  amount: number;
  categoryId: string;
  paid: boolean;
  recurring: boolean;
  rowColor?: string | null;
};

@Component({
  selector: 'app-expense-create-modal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="backdrop" (click)="cancel()" role="presentation"></div>
    <div
      class="dialog"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="title()"
      (click)="$event.stopPropagation()"
    >
      <header class="dialog-head">
        <h3>{{ title() }}</h3>
        <button type="button" class="close" (click)="cancel()" aria-label="Fechar">×</button>
      </header>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (mode() === 'card' && cardName()) {
        <p class="hint">Cartão: <strong>{{ cardName() }}</strong></p>
      }

      <form class="form" (ngSubmit)="save(false)">
        @if (mode() === 'simple') {
          <label>
            Data
            <input name="date" type="date" [(ngModel)]="date" required />
          </label>
        }
        <label>
          Descrição
          <input
            #descriptionInput
            name="description"
            [(ngModel)]="description"
            required
          />
        </label>
        <label>
          Valor
          <input
            name="amount"
            [type]="isSimpleCreate() ? 'text' : 'number'"
            [attr.inputmode]="isSimpleCreate() ? 'decimal' : null"
            step="0.01"
            min="0.01"
            [(ngModel)]="amount"
            required
          />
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

        @if (mode() === 'simple') {
          <label class="checkbox">
            <input name="paid" type="checkbox" [(ngModel)]="paid" />
            Paga?
          </label>
        }

        <label class="checkbox">
          <input name="recurring" type="checkbox" [(ngModel)]="recurring" />
          Recorrente
        </label>

        @if (mode() === 'card') {
          <fieldset class="color-field">
            <legend>Cor da linha (opcional)</legend>
            <div class="palette" role="listbox" aria-label="Cores de fundo da linha">
              <button
                type="button"
                class="swatch-btn none"
                role="option"
                [attr.aria-selected]="rowColor === ''"
                [class.selected]="rowColor === ''"
                title="Sem cor"
                (click)="selectRowColor('')"
              >
                <span class="slash" aria-hidden="true"></span>
              </button>
              @for (c of rowColors; track c) {
                <button
                  type="button"
                  class="swatch-btn"
                  role="option"
                  [attr.aria-selected]="rowColor === c"
                  [class.selected]="rowColor === c"
                  [style.background]="c"
                  [title]="c"
                  (click)="selectRowColor(c)"
                ></button>
              }
            </div>
          </fieldset>
        }

        <div class="actions">
          <button type="submit" class="primary" [disabled]="saving()">
            {{ isEdit() ? 'Salvar' : 'Criar' }}
          </button>
          @if (!isEdit()) {
            <button
              type="button"
              class="secondary"
              [disabled]="saving()"
              (click)="save(true)"
            >
              Salvar e novo
            </button>
          }
          <button type="button" (click)="cancel()">Cancelar</button>
        </div>
      </form>
    </div>
  `,
  styles: `
    :host {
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
      width: min(28rem, 100%);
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
      align-items: center;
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
    .hint {
      margin: 0 0 0.9rem;
      padding: 0.55rem 0.7rem;
      font-size: 0.88rem;
      color: var(--ink-soft);
      border-radius: 10px;
      background: rgba(15, 124, 120, 0.08);
      border: 1px solid rgba(15, 124, 120, 0.16);
    }
    .hint strong {
      color: var(--teal-deep);
    }
    .dialog .form {
      padding: 0;
      margin: 0;
      border: none;
      border-radius: 0;
      background: transparent;
      box-shadow: none;
      backdrop-filter: none;
    }
    .dialog .form input,
    .dialog .form select {
      background: #fff;
      border-color: rgba(16, 42, 67, 0.18);
    }
    .dialog .actions {
      margin-top: 0.35rem;
      padding-top: 0.85rem;
      border-top: 1px solid rgba(16, 42, 67, 0.08);
      flex-wrap: wrap;
    }
    .dialog .actions .secondary {
      background: rgba(15, 124, 120, 0.1);
      color: var(--teal-deep);
      border-color: rgba(15, 124, 120, 0.28);
    }
    .dialog .error {
      margin-bottom: 0.75rem;
    }
    .color-field {
      margin: 0.1rem 0 0;
      padding: 0;
      border: none;
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
    }
    .color-field legend {
      padding: 0;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--ink-soft);
    }
    .palette {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      max-width: 100%;
    }
    .swatch-btn {
      width: 1.45rem;
      height: 1.45rem;
      min-height: 0;
      padding: 0;
      border-radius: 5px;
      border: 1.5px solid transparent;
      box-shadow: inset 0 0 0 1px rgba(16, 42, 67, 0.16);
      cursor: pointer;
      flex-shrink: 0;
    }
    .swatch-btn.selected {
      border-color: var(--ink);
      box-shadow:
        0 0 0 1px rgba(255, 255, 255, 0.95),
        0 0 0 2px rgba(16, 42, 67, 0.35);
    }
    .swatch-btn.none {
      position: relative;
      background: #fff;
      overflow: hidden;
    }
    .swatch-btn.none .slash {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top right,
        transparent calc(50% - 1px),
        #c62828 50%,
        transparent calc(50% + 1px)
      );
    }
  `,
})
export class ExpenseCreateModalComponent implements OnInit {
  readonly mode = input.required<ExpenseModalMode>();
  readonly yearMonth = input.required<string>();
  readonly cardId = input<string | null>(null);
  readonly cardName = input<string | null>(null);
  readonly draft = input<ExpenseModalDraft | null>(null);

  readonly closed = output<void>();
  readonly saved = output<void>();
  readonly savedAndContinue = output<void>();

  readonly categories = signal<Category[]>([]);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);
  readonly rowColors = ROW_BG_COLOR_PALETTE;

  private readonly descriptionInput =
    viewChild<ElementRef<HTMLInputElement>>('descriptionInput');

  date = '';
  description = '';
  amount: number | string = 0;
  categoryId = '';
  paid = false;
  recurring = false;
  rowColor = '';

  constructor(
    private readonly expensesApi: ExpensesApi,
    private readonly categoriesApi: CategoriesApi,
  ) {
    afterNextRender(() => this.focusDescription());
  }

  isEdit(): boolean {
    return this.draft() != null;
  }

  isSimpleCreate(): boolean {
    return this.mode() === 'simple' && !this.isEdit();
  }

  title(): string {
    if (this.isEdit()) {
      return this.mode() === 'simple' ? 'Editar despesa simples' : 'Editar despesa no cartão';
    }
    return this.mode() === 'simple' ? 'Nova despesa simples' : 'Nova despesa no cartão';
  }

  ngOnInit(): void {
    this.applyDraftOrDefaults();
    void this.loadPickers();
  }

  cancel(): void {
    this.closed.emit();
  }

  async loadPickers(): Promise<void> {
    const cats = await this.categoriesApi.list();
    if (cats.ok) this.categories.set(cats.data);
  }

  selectRowColor(value: string): void {
    this.rowColor = value;
  }

  private rowColorPayload(): string | null {
    return this.rowColor.trim() === '' ? null : this.rowColor.trim();
  }

  async save(andContinue: boolean): Promise<void> {
    this.error.set(null);
    const type: ExpenseType = this.mode();
    const simpleCreateAmount = this.isSimpleCreate()
      ? parseExpenseAmount(String(this.amount))
      : null;
    if (
      this.isSimpleCreate() &&
      (simpleCreateAmount === null || simpleCreateAmount <= 0)
    ) {
      this.error.set('O valor deve ser um número maior que zero');
      return;
    }
    if (type === 'card' && !this.cardId() && !this.isEdit()) {
      this.error.set('Cartão não selecionado');
      return;
    }

    this.saving.set(true);
    const draft = this.draft();
    let ok = false;

    if (draft) {
      const result = await this.expensesApi.update(draft.id, {
        date: type === 'simple' ? this.date : undefined,
        categoryId: this.categoryId,
        description: this.description.trim(),
        amount: Number(this.amount),
        recurring: this.recurring,
        ...(type === 'card' ? { rowColor: this.rowColorPayload() } : {}),
      });
      ok = result.ok;
      if (!result.ok) this.error.set(result.error.message);
      else if (type === 'simple' && this.paid !== draft.paid) {
        const paidResult = await this.expensesApi.markPaid({ id: draft.id, paid: this.paid });
        if (!paidResult.ok) {
          this.error.set(paidResult.error.message);
          ok = false;
        }
      }
    } else {
      const result = await this.expensesApi.create(
        type === 'card'
          ? {
              yearMonth: this.yearMonth(),
              categoryId: this.categoryId,
              description: this.description.trim(),
              amount: Number(this.amount),
              recurring: this.recurring,
              paid: false,
              type: 'card',
              cardId: this.cardId(),
              rowColor: this.rowColorPayload(),
            }
          : {
              date: this.date,
              categoryId: this.categoryId,
              description: this.description.trim(),
              amount: simpleCreateAmount ?? Number(this.amount),
              recurring: this.recurring,
              paid: this.paid,
              type: 'simple',
            },
      );
      ok = result.ok;
      if (!result.ok) this.error.set(result.error.message);
    }

    this.saving.set(false);
    if (!ok) return;

    if (andContinue && !this.isEdit()) {
      this.resetForNew();
      this.savedAndContinue.emit();
      queueMicrotask(() => this.focusDescription());
      return;
    }

    this.saved.emit();
  }

  private applyDraftOrDefaults(): void {
    const draft = this.draft();
    if (draft) {
      this.date = draft.date;
      this.description = draft.description;
      this.amount = draft.amount;
      this.categoryId = draft.categoryId;
      this.paid = draft.paid;
      this.recurring = draft.recurring;
      this.rowColor = draft.rowColor ?? '';
      return;
    }
    this.date = defaultDateForMonth(this.yearMonth());
    this.description = '';
    this.amount = this.isSimpleCreate() ? '' : 0;
    this.categoryId = '';
    this.paid = false;
    this.recurring = false;
    this.rowColor = '';
  }

  private resetForNew(): void {
    this.date = defaultDateForMonth(this.yearMonth());
    this.description = '';
    this.amount = this.isSimpleCreate() ? '' : 0;
    this.categoryId = '';
    this.paid = false;
    this.recurring = false;
    this.rowColor = '';
    this.error.set(null);
  }

  private focusDescription(): void {
    const el = this.descriptionInput()?.nativeElement;
    el?.focus();
    el?.select();
  }
}

function defaultDateForMonth(yearMonth: string): string {
  const now = new Date();
  const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (yearMonth === current) {
    return now.toISOString().slice(0, 10);
  }
  return `${yearMonth}-01`;
}
