import { v4 as uuidv4 } from 'uuid';
import type {
  ExpenseCreateInput,
  ExpenseListFilter,
  ExpenseMarkPaidInput,
  ExpenseUpdateInput,
} from '../../../shared/ipc/contracts';
import type { Expense } from '../../../shared/models';
import { DomainError } from '../domain/errors';
import type { DatabaseGateway } from '../db/database-gateway';
import type { AccountService } from './account.service';
import type { CardService } from './card.service';

type ExpenseRow = {
  id: string;
  date: string;
  categoryId: string;
  description: string;
  amount: number;
  recurring: number;
  paid: number;
  type: 'simple' | 'card';
  cardId: string | null;
  accountId: string | null;
  recurrenceRule: string | null;
  parentExpenseId: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapRow(row: ExpenseRow): Expense {
  return {
    id: row.id,
    date: row.date,
    categoryId: row.categoryId,
    description: row.description,
    amount: row.amount,
    recurring: row.recurring === 1,
    paid: row.paid === 1,
    type: row.type,
    cardId: row.cardId,
    accountId: row.accountId,
    recurrenceRule: row.recurrenceRule,
    parentExpenseId: row.parentExpenseId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class ExpenseService {
  constructor(
    private readonly db: DatabaseGateway,
    private readonly accounts: AccountService,
    private readonly cards: CardService,
  ) {}

  list(filter?: ExpenseListFilter): Expense[] {
    if (filter?.yearMonth) {
      const rows = this.db
        .getDb()
        .prepare(
          `SELECT id, date, categoryId, description, amount, recurring, paid, type,
                  cardId, accountId, recurrenceRule, parentExpenseId, createdAt, updatedAt
           FROM expenses
           WHERE strftime('%Y-%m', date) = ?
           ORDER BY date ASC, createdAt ASC`,
        )
        .all(filter.yearMonth) as ExpenseRow[];
      return rows.map(mapRow);
    }

    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, date, categoryId, description, amount, recurring, paid, type,
                cardId, accountId, recurrenceRule, parentExpenseId, createdAt, updatedAt
         FROM expenses
         ORDER BY date ASC, createdAt ASC`,
      )
      .all() as ExpenseRow[];
    return rows.map(mapRow);
  }

  getById(id: string): Expense | null {
    const row = this.db
      .getDb()
      .prepare(
        `SELECT id, date, categoryId, description, amount, recurring, paid, type,
                cardId, accountId, recurrenceRule, parentExpenseId, createdAt, updatedAt
         FROM expenses WHERE id = ?`,
      )
      .get(id) as ExpenseRow | undefined;
    return row ? mapRow(row) : null;
  }

  create(input: ExpenseCreateInput): Expense {
    this.validateAmount(input.amount);
    const normalized = this.normalizeTypeFields(input.type, input.cardId, input.accountId);
    this.assertCategoryExists(input.categoryId);
    if (normalized.cardId) this.assertCardExists(normalized.cardId);
    if (normalized.accountId) this.assertAccountExists(normalized.accountId);

    const paid = input.type === 'simple' ? input.paid === true : false;
    const id = uuidv4();
    const now = new Date().toISOString();

    this.db.transaction(() => {
      this.db
        .getDb()
        .prepare(
          `INSERT INTO expenses
           (id, date, categoryId, description, amount, recurring, paid, type,
            cardId, accountId, recurrenceRule, parentExpenseId, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
        )
        .run(
          id,
          input.date,
          input.categoryId,
          input.description,
          input.amount,
          input.recurring ? 1 : 0,
          paid ? 1 : 0,
          input.type,
          normalized.cardId,
          normalized.accountId,
          input.recurrenceRule ?? null,
          now,
          now,
        );

      if (paid && normalized.accountId) {
        this.accounts.applyExpensePayment({
          accountId: normalized.accountId,
          expenseId: id,
          amount: input.amount,
          description: input.description,
          entryDate: input.date,
        });
      }

      if (input.type === 'card' && normalized.cardId) {
        this.cards.recalculateSpentAmount(normalized.cardId);
      }
    });

    return this.getById(id)!;
  }

  update(id: string, input: ExpenseUpdateInput): Expense {
    const existing = this.getById(id);
    if (!existing) {
      throw new DomainError('EXPENSE_NOT_FOUND', `Expense not found: ${id}`);
    }

    const type = input.type ?? existing.type;
    const amount = input.amount ?? existing.amount;
    this.validateAmount(amount);

    const cardId = input.cardId !== undefined ? input.cardId : existing.cardId;
    const accountId = input.accountId !== undefined ? input.accountId : existing.accountId;
    const normalized = this.normalizeTypeFields(type, cardId, accountId);

    const categoryId = input.categoryId ?? existing.categoryId;
    this.assertCategoryExists(categoryId);
    if (normalized.cardId) this.assertCardExists(normalized.cardId);
    if (normalized.accountId) this.assertAccountExists(normalized.accountId);

    const date = input.date ?? existing.date;
    const description = input.description ?? existing.description;
    const recurring = input.recurring ?? existing.recurring;
    const recurrenceRule =
      input.recurrenceRule !== undefined ? input.recurrenceRule : existing.recurrenceRule;
    const now = new Date().toISOString();

    const amountOrAccountChanged =
      existing.type === 'simple' &&
      existing.paid &&
      (amount !== existing.amount || normalized.accountId !== existing.accountId);

    this.db.transaction(() => {
      if (amountOrAccountChanged && existing.accountId) {
        this.accounts.reverseExpensePayment({
          accountId: existing.accountId,
          expenseId: id,
        });
      }

      this.db
        .getDb()
        .prepare(
          `UPDATE expenses SET
             date = ?, categoryId = ?, description = ?, amount = ?, recurring = ?,
             type = ?, cardId = ?, accountId = ?, recurrenceRule = ?, updatedAt = ?
           WHERE id = ?`,
        )
        .run(
          date,
          categoryId,
          description,
          amount,
          recurring ? 1 : 0,
          type,
          normalized.cardId,
          normalized.accountId,
          recurrenceRule,
          now,
          id,
        );

      if (amountOrAccountChanged && normalized.accountId) {
        this.accounts.applyExpensePayment({
          accountId: normalized.accountId,
          expenseId: id,
          amount,
          description,
          entryDate: date,
        });
      }

      const cardsToRecalc = new Set<string>();
      if (existing.type === 'card' && existing.cardId) cardsToRecalc.add(existing.cardId);
      if (type === 'card' && normalized.cardId) cardsToRecalc.add(normalized.cardId);
      for (const cid of cardsToRecalc) {
        this.cards.recalculateSpentAmount(cid);
      }
    });

    return this.getById(id)!;
  }

  delete(id: string): void {
    const existing = this.getById(id);
    if (!existing) {
      throw new DomainError('EXPENSE_NOT_FOUND', `Expense not found: ${id}`);
    }

    this.db.transaction(() => {
      if (existing.type === 'simple' && existing.paid && existing.accountId) {
        this.accounts.reverseExpensePayment({
          accountId: existing.accountId,
          expenseId: id,
        });
      }

      this.db.getDb().prepare(`DELETE FROM expenses WHERE id = ?`).run(id);

      if (existing.type === 'card' && existing.cardId) {
        this.cards.recalculateSpentAmount(existing.cardId);
      }
    });
  }

  markPaid(input: ExpenseMarkPaidInput): Expense {
    const existing = this.getById(input.id);
    if (!existing) {
      throw new DomainError('EXPENSE_NOT_FOUND', `Expense not found: ${input.id}`);
    }

    if (existing.type === 'card') {
      throw new DomainError(
        'EXPENSE_CARD_MARK_PAID_FORBIDDEN',
        'Não é permitido marcar despesa de cartão como paga item a item; o pagamento é feito na fatura.',
      );
    }

    if (existing.paid === input.paid) {
      return existing;
    }

    const now = new Date().toISOString();

    this.db.transaction(() => {
      if (input.paid) {
        if (existing.accountId) {
          this.accounts.applyExpensePayment({
            accountId: existing.accountId,
            expenseId: existing.id,
            amount: existing.amount,
            description: existing.description,
            entryDate: existing.date,
          });
        }
        this.db
          .getDb()
          .prepare(`UPDATE expenses SET paid = 1, updatedAt = ? WHERE id = ?`)
          .run(now, existing.id);
      } else {
        if (existing.accountId) {
          this.accounts.reverseExpensePayment({
            accountId: existing.accountId,
            expenseId: existing.id,
          });
        }
        this.db
          .getDb()
          .prepare(`UPDATE expenses SET paid = 0, updatedAt = ? WHERE id = ?`)
          .run(now, existing.id);
      }
    });

    return this.getById(existing.id)!;
  }

  private validateAmount(amount: number): void {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      throw new DomainError('VALIDATION_AMOUNT', 'amount must be a number greater than 0');
    }
  }

  private normalizeTypeFields(
    type: 'simple' | 'card',
    cardId: string | null | undefined,
    accountId: string | null | undefined,
  ): { cardId: string | null; accountId: string | null } {
    if (type === 'card') {
      if (!cardId) {
        throw new DomainError(
          'VALIDATION_CARD_ID',
          'cardId is required when type is card',
        );
      }
      if (accountId) {
        throw new DomainError(
          'VALIDATION_ACCOUNT_ID',
          'accountId must be null when type is card',
        );
      }
      return { cardId, accountId: null };
    }

    if (cardId) {
      throw new DomainError(
        'VALIDATION_CARD_ID',
        'cardId must be null/absent when type is simple',
      );
    }
    return { cardId: null, accountId: accountId ?? null };
  }

  private assertCategoryExists(categoryId: string): void {
    const row = this.db
      .getDb()
      .prepare(`SELECT id FROM categories WHERE id = ? AND deletedAt IS NULL`)
      .get(categoryId) as { id: string } | undefined;
    if (!row) {
      throw new DomainError('VALIDATION_CATEGORY', `Category not found: ${categoryId}`);
    }
  }

  private assertCardExists(cardId: string): void {
    if (!this.cards.getById(cardId)) {
      throw new DomainError('VALIDATION_CARD', `Card not found: ${cardId}`);
    }
  }

  private assertAccountExists(accountId: string): void {
    if (!this.accounts.getById(accountId)) {
      throw new DomainError('VALIDATION_ACCOUNT', `Account not found: ${accountId}`);
    }
  }
}
