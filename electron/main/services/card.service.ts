import { v4 as uuidv4 } from 'uuid';
import type {
  CardCreateInput,
  CardPayInvoiceInput,
  CardStatementInput,
  CardUnpayInvoiceInput,
  CardUpdateInput,
} from '../../../shared/ipc/contracts';
import type { Card, CardInvoice, CardStatement, Expense } from '../../../shared/models';
import { DomainError } from '../domain/errors';
import {
  currentOpenCycle,
  invoiceDueDate,
  purchaseWindow,
} from '../domain/invoice-cycle';
import type { DatabaseGateway } from '../db/database-gateway';
import type { AccountService } from './account.service';

type CardRow = {
  id: string;
  name: string;
  invoiceLimit: number;
  dueDay: number;
  closingDay: number;
  spentAmount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

type InvoiceRow = {
  id: string;
  cardId: string;
  yearMonth: string;
  total: number;
  paid: number;
  paidAt: string | null;
  accountId: string | null;
  createdAt: string;
  updatedAt: string;
};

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

function mapRow(row: CardRow): Card {
  return {
    id: row.id,
    name: row.name,
    invoiceLimit: row.invoiceLimit,
    dueDay: row.dueDay,
    closingDay: row.closingDay,
    spentAmount: row.spentAmount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

function mapInvoice(row: InvoiceRow): CardInvoice {
  return {
    id: row.id,
    cardId: row.cardId,
    yearMonth: row.yearMonth,
    total: row.total,
    paid: row.paid === 1,
    paidAt: row.paidAt,
    accountId: row.accountId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapExpense(row: ExpenseRow): Expense {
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

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function assertDayInRange(field: 'dueDay' | 'closingDay', value: number): void {
  if (!Number.isInteger(value) || value < 1 || value > 31) {
    throw new DomainError(
      'VALIDATION_CARD_DAY',
      `${field} must be an integer between 1 and 31`,
    );
  }
}

function assertYearMonth(yearMonth: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
    throw new DomainError(
      'VALIDATION_YEAR_MONTH',
      `yearMonth must be YYYY-MM, got: ${yearMonth}`,
    );
  }
}

export class CardService {
  constructor(
    private readonly db: DatabaseGateway,
    private readonly accounts: AccountService,
  ) {}

  list(): Card[] {
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt, deletedAt
         FROM cards WHERE deletedAt IS NULL ORDER BY name COLLATE NOCASE`,
      )
      .all() as CardRow[];
    return rows.map(mapRow);
  }

  getById(id: string, opts?: { includeDeleted?: boolean }): Card | null {
    const includeDeleted = opts?.includeDeleted === true;
    const row = (
      includeDeleted
        ? this.db
            .getDb()
            .prepare(
              `SELECT id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt, deletedAt
               FROM cards WHERE id = ?`,
            )
            .get(id)
        : this.db
            .getDb()
            .prepare(
              `SELECT id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt, deletedAt
               FROM cards WHERE id = ? AND deletedAt IS NULL`,
            )
            .get(id)
    ) as CardRow | undefined;
    return row ? mapRow(row) : null;
  }

  create(input: CardCreateInput): Card {
    assertDayInRange('dueDay', input.dueDay);
    assertDayInRange('closingDay', input.closingDay);
    const now = new Date().toISOString();
    const id = uuidv4();
    this.db
      .getDb()
      .prepare(
        `INSERT INTO cards
         (id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt, deletedAt)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL)`,
      )
      .run(id, input.name, input.invoiceLimit, input.dueDay, input.closingDay, now, now);
    return this.getById(id)!;
  }

  update(id: string, input: CardUpdateInput): Card {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Card not found: ${id}`);
    }
    const dueDay = input.dueDay ?? existing.dueDay;
    const closingDay = input.closingDay ?? existing.closingDay;
    assertDayInRange('dueDay', dueDay);
    assertDayInRange('closingDay', closingDay);
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(
        `UPDATE cards SET name = ?, invoiceLimit = ?, dueDay = ?, closingDay = ?, updatedAt = ?
         WHERE id = ? AND deletedAt IS NULL`,
      )
      .run(
        input.name ?? existing.name,
        input.invoiceLimit ?? existing.invoiceLimit,
        dueDay,
        closingDay,
        now,
        id,
      );
    return this.getById(id)!;
  }

  delete(id: string): void {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Card not found: ${id}`);
    }
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE cards SET deletedAt = ?, updatedAt = ? WHERE id = ? AND deletedAt IS NULL`)
      .run(now, now, id);
  }

  /**
   * Sum card expenses in the current open invoice cycle and persist spentAmount.
   * `asOf` is injectable for tests; production callers omit it (uses now).
   */
  recalculateSpentAmount(cardId: string, asOf: Date = new Date()): number {
    const card = this.getById(cardId, { includeDeleted: true });
    if (!card) {
      throw new Error(`Card not found: ${cardId}`);
    }

    const cycle = currentOpenCycle(asOf, card.closingDay);
    const start = toDateString(cycle.start);
    const end = toDateString(cycle.end);

    const row = this.db
      .getDb()
      .prepare(
        `SELECT COALESCE(SUM(amount), 0) AS total
         FROM expenses
         WHERE type = 'card' AND cardId = ? AND date >= ? AND date <= ?`,
      )
      .get(cardId, start, end) as { total: number };

    const spentAmount = row.total;
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE cards SET spentAmount = ?, updatedAt = ? WHERE id = ?`)
      .run(spentAmount, now, cardId);

    return spentAmount;
  }

  getStatement(input: CardStatementInput): CardStatement {
    assertYearMonth(input.yearMonth);
    const card = this.getById(input.cardId);
    if (!card) {
      throw new DomainError('CARD_NOT_FOUND', `Card not found: ${input.cardId}`);
    }

    const expenses = this.cycleExpenses(card.id, card.closingDay, input.yearMonth);
    const invoiceTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
    const invoice = this.getInvoice(card.id, input.yearMonth);
    const due = invoiceDueDate(input.yearMonth, card.closingDay, card.dueDay);

    return {
      cardId: card.id,
      cardName: card.name,
      yearMonth: input.yearMonth,
      dueDate: toDateString(due),
      invoiceTotal,
      invoicePaid: invoice?.paid === true,
      expenses,
      invoice,
    };
  }

  payInvoice(input: CardPayInvoiceInput): CardInvoice {
    assertYearMonth(input.yearMonth);
    const card = this.getById(input.cardId);
    if (!card) {
      throw new DomainError('CARD_NOT_FOUND', `Card not found: ${input.cardId}`);
    }

    const account = this.accounts.getById(input.accountId);
    if (!account) {
      throw new DomainError('ACCOUNT_NOT_FOUND', `Account not found: ${input.accountId}`);
    }

    const existing = this.getInvoice(card.id, input.yearMonth);
    if (existing?.paid) {
      throw new DomainError('INVOICE_ALREADY_PAID', 'Invoice is already paid');
    }

    const expenses = this.cycleExpenses(card.id, card.closingDay, input.yearMonth);
    const invoiceTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
    if (invoiceTotal <= 0) {
      throw new DomainError('INVOICE_EMPTY', 'Cannot pay an empty invoice (total is 0)');
    }

    if (account.balance < invoiceTotal) {
      throw new DomainError(
        'INVOICE_INSUFFICIENT_BALANCE',
        'INVOICE_INSUFFICIENT_BALANCE: account balance is insufficient',
      );
    }

    const now = new Date().toISOString();
    const due = invoiceDueDate(input.yearMonth, card.closingDay, card.dueDay);
    const entryDate = toDateString(due);

    return this.db.transaction(() => {
      const invoiceId = existing?.id ?? uuidv4();
      if (existing) {
        this.db
          .getDb()
          .prepare(
            `UPDATE card_invoices
             SET total = ?, paid = 1, paidAt = ?, accountId = ?, updatedAt = ?
             WHERE id = ?`,
          )
          .run(invoiceTotal, now, input.accountId, now, invoiceId);
      } else {
        this.db
          .getDb()
          .prepare(
            `INSERT INTO card_invoices
             (id, cardId, yearMonth, total, paid, paidAt, accountId, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`,
          )
          .run(
            invoiceId,
            card.id,
            input.yearMonth,
            invoiceTotal,
            now,
            input.accountId,
            now,
            now,
          );
      }

      this.accounts.applyInvoicePayment({
        accountId: input.accountId,
        invoiceId,
        amount: invoiceTotal,
        description: `Fatura ${card.name} ${input.yearMonth}`,
        entryDate,
      });

      return this.getInvoice(card.id, input.yearMonth)!;
    });
  }

  unpayInvoice(input: CardUnpayInvoiceInput): CardInvoice | void {
    assertYearMonth(input.yearMonth);
    const card = this.getById(input.cardId);
    if (!card) {
      throw new DomainError('CARD_NOT_FOUND', `Card not found: ${input.cardId}`);
    }

    const existing = this.getInvoice(card.id, input.yearMonth);
    if (!existing || !existing.paid) {
      return;
    }

    const now = new Date().toISOString();
    return this.db.transaction(() => {
      this.accounts.reverseInvoicePayment({ invoiceId: existing.id });
      this.db
        .getDb()
        .prepare(
          `UPDATE card_invoices
           SET paid = 0, paidAt = NULL, accountId = NULL, updatedAt = ?
           WHERE id = ?`,
        )
        .run(now, existing.id);
      return this.getInvoice(card.id, input.yearMonth)!;
    });
  }

  private getInvoice(cardId: string, yearMonth: string): CardInvoice | null {
    const row = this.db
      .getDb()
      .prepare(
        `SELECT id, cardId, yearMonth, total, paid, paidAt, accountId, createdAt, updatedAt
         FROM card_invoices WHERE cardId = ? AND yearMonth = ?`,
      )
      .get(cardId, yearMonth) as InvoiceRow | undefined;
    return row ? mapInvoice(row) : null;
  }

  private cycleExpenses(cardId: string, closingDay: number, yearMonth: string): Expense[] {
    const window = purchaseWindow(yearMonth, closingDay);
    const start = toDateString(window.start);
    const end = toDateString(window.end);
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, date, categoryId, description, amount, recurring, paid, type,
                cardId, accountId, recurrenceRule, parentExpenseId, createdAt, updatedAt
         FROM expenses
         WHERE type = 'card' AND cardId = ? AND date >= ? AND date <= ?
         ORDER BY date ASC, createdAt ASC`,
      )
      .all(cardId, start, end) as ExpenseRow[];
    return rows.map(mapExpense);
  }
}

