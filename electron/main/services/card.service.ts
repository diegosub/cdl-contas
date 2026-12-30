import { v4 as uuidv4 } from 'uuid';
import type {
  CardCreateInput,
  CardImportInvoiceInput,
  CardPayInvoiceInput,
  CardReorderExpensesInput,
  CardStatementInput,
  CardUnpayInvoiceInput,
  CardUpdateInput,
} from '../../../shared/ipc/contracts';
import type {
  Card,
  CardInvoice,
  CardStatement,
  Expense,
  InvoiceImportPreview,
  InvoiceImportRow,
} from '../../../shared/models';
import { parseInvoiceCsv, validateCsvRows } from '../domain/invoice-csv';
import { DomainError } from '../domain/errors';
import {
  currentOpenCycle,
  invoiceDueDate,
  purchaseWindow,
} from '../domain/invoice-cycle';
import type { DatabaseGateway } from '../db/database-gateway';
import type { CategoryService } from './category.service';

type CardRow = {
  id: string;
  name: string;
  invoiceLimit: number;
  dueDay: number;
  closingDay: number;
  spentAmount: number;
  color: string | null;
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
  recurrenceRule: string | null;
  parentExpenseId: string | null;
  rowColor: string | null;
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
    color: row.color,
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
    recurrenceRule: row.recurrenceRule,
    parentExpenseId: row.parentExpenseId,
    rowColor: row.rowColor,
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
      `${field} deve ser um inteiro entre 1 e 31`,
    );
  }
}

function assertYearMonth(yearMonth: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
    throw new DomainError(
      'VALIDATION_YEAR_MONTH',
      `yearMonth deve estar no formato AAAA-MM, recebido: ${yearMonth}`,
    );
  }
}

const CARD_SELECT = `id, name, invoiceLimit, dueDay, closingDay, spentAmount, color, createdAt, updatedAt, deletedAt`;

export class CardService {
  constructor(
    private readonly db: DatabaseGateway,
    private readonly categories: CategoryService,
  ) {}

  list(): Card[] {
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT ${CARD_SELECT}
         FROM cards WHERE deletedAt IS NULL ORDER BY name COLLATE NOCASE`,
      )
      .all() as CardRow[];
    return rows.map((row) => {
      this.recalculateSpentAmount(row.id);
      return this.getById(row.id)!;
    });
  }

  getById(id: string, opts?: { includeDeleted?: boolean }): Card | null {
    const includeDeleted = opts?.includeDeleted === true;
    const row = (
      includeDeleted
        ? this.db
            .getDb()
            .prepare(`SELECT ${CARD_SELECT} FROM cards WHERE id = ?`)
            .get(id)
        : this.db
            .getDb()
            .prepare(
              `SELECT ${CARD_SELECT}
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
    const color = input.color ?? null;
    this.db
      .getDb()
      .prepare(
        `INSERT INTO cards
         (id, name, invoiceLimit, dueDay, closingDay, spentAmount, color, createdAt, updatedAt, deletedAt)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, NULL)`,
      )
      .run(id, input.name, input.invoiceLimit, input.dueDay, input.closingDay, color, now, now);
    return this.getById(id)!;
  }

  update(id: string, input: CardUpdateInput): Card {
    const existing = this.getById(id);
    if (!existing) {
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${id}`);
    }
    const dueDay = input.dueDay ?? existing.dueDay;
    const closingDay = input.closingDay ?? existing.closingDay;
    assertDayInRange('dueDay', dueDay);
    assertDayInRange('closingDay', closingDay);
    const color = input.color !== undefined ? input.color : existing.color;
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(
        `UPDATE cards SET name = ?, invoiceLimit = ?, dueDay = ?, closingDay = ?, color = ?, updatedAt = ?
         WHERE id = ? AND deletedAt IS NULL`,
      )
      .run(
        input.name ?? existing.name,
        input.invoiceLimit ?? existing.invoiceLimit,
        dueDay,
        closingDay,
        color,
        now,
        id,
      );
    return this.getById(id)!;
  }

  delete(id: string): void {
    const existing = this.getById(id);
    if (!existing) {
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${id}`);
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
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${cardId}`);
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
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${input.cardId}`);
    }

    const expenses = this.cycleExpenses(card.id, card.closingDay, input.yearMonth);
    const invoiceTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
    const invoice = this.getInvoice(card.id, input.yearMonth);
    const due = invoiceDueDate(input.yearMonth, card.closingDay, card.dueDay);

    return {
      cardId: card.id,
      cardName: card.name,
      cardColor: card.color,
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
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${input.cardId}`);
    }

    const existing = this.getInvoice(card.id, input.yearMonth);
    if (existing?.paid) {
      throw new DomainError('INVOICE_ALREADY_PAID', 'Fatura já está paga');
    }

    const expenses = this.cycleExpenses(card.id, card.closingDay, input.yearMonth);
    const invoiceTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
    if (invoiceTotal <= 0) {
      throw new DomainError('INVOICE_EMPTY', 'Não é possível pagar uma fatura vazia (total é 0)');
    }

    const now = new Date().toISOString();

    return this.db.transaction(() => {
      const invoiceId = existing?.id ?? uuidv4();
      if (existing) {
        this.db
          .getDb()
          .prepare(
            `UPDATE card_invoices
             SET total = ?, paid = 1, paidAt = ?, updatedAt = ?
             WHERE id = ?`,
          )
          .run(invoiceTotal, now, now, invoiceId);
      } else {
        this.db
          .getDb()
          .prepare(
            `INSERT INTO card_invoices
             (id, cardId, yearMonth, total, paid, paidAt, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, 1, ?, ?, ?)`,
          )
          .run(invoiceId, card.id, input.yearMonth, invoiceTotal, now, now, now);
      }

      return this.getInvoice(card.id, input.yearMonth)!;
    });
  }

  unpayInvoice(input: CardUnpayInvoiceInput): CardInvoice | void {
    assertYearMonth(input.yearMonth);
    const card = this.getById(input.cardId);
    if (!card) {
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${input.cardId}`);
    }

    const existing = this.getInvoice(card.id, input.yearMonth);
    if (!existing || !existing.paid) {
      return;
    }

    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(
        `UPDATE card_invoices
         SET paid = 0, paidAt = NULL, updatedAt = ?
         WHERE id = ?`,
      )
      .run(now, existing.id);
    return this.getInvoice(card.id, input.yearMonth)!;
  }

  reorderExpenses(input: CardReorderExpensesInput): CardStatement {
    assertYearMonth(input.yearMonth);
    const card = this.getById(input.cardId);
    if (!card) {
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${input.cardId}`);
    }

    const current = this.cycleExpenses(card.id, card.closingDay, input.yearMonth);
    const currentIds = new Set(current.map((e) => e.id));
    const incomingIds = input.expenseIds;

    if (
      incomingIds.length !== currentIds.size ||
      incomingIds.some((id) => !currentIds.has(id)) ||
      new Set(incomingIds).size !== incomingIds.length
    ) {
      throw new DomainError(
        'EXPENSE_REORDER_MISMATCH',
        'A lista de despesas enviada não corresponde ao ciclo da fatura',
      );
    }

    const now = new Date().toISOString();
    const updateStmt = this.db
      .getDb()
      .prepare(`UPDATE expenses SET sortOrder = ?, updatedAt = ? WHERE id = ?`);

    this.db.transaction(() => {
      for (let i = 0; i < incomingIds.length; i++) {
        updateStmt.run(i, now, incomingIds[i]);
      }
    });

    return this.getStatement({ cardId: card.id, yearMonth: input.yearMonth });
  }

  importInvoicePreview(input: CardImportInvoiceInput): InvoiceImportPreview {
    return this.buildInvoiceImportPreview(input);
  }

  importInvoiceCommit(input: CardImportInvoiceInput): CardStatement {
    const preview = this.buildInvoiceImportPreview(input);
    if (!preview.canCommit) {
      throw new DomainError(
        'INVOICE_IMPORT_INVALID',
        'Corrija os erros do CSV antes de concluir a importação',
      );
    }
    if (preview.invoicePaid) {
      throw new DomainError(
        'INVOICE_IMPORT_PAID',
        'Não é possível importar CSV em uma fatura já paga',
      );
    }

    const card = this.getById(input.cardId);
    if (!card) {
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${input.cardId}`);
    }
    const window = purchaseWindow(input.yearMonth, card.closingDay);
    const start = toDateString(window.start);
    const end = toDateString(window.end);

    this.db.transaction(() => {
      const { category: others } = this.categories.ensureOthersCategory();

      this.db
        .getDb()
        .prepare(
          `DELETE FROM expenses
           WHERE type = 'card' AND cardId = ? AND date >= ? AND date <= ?
             AND NOT (recurring = 1 AND parentExpenseId IS NULL)`,
        )
        .run(card.id, start, end);

      const insertStmt = this.db.getDb().prepare(
        `INSERT INTO expenses
         (id, date, categoryId, description, amount, recurring, paid, type,
          cardId, recurrenceRule, parentExpenseId, sortOrder, rowColor, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 0, 0, 'card', ?, NULL, NULL, ?, NULL, ?, ?)`,
      );

      const now = new Date().toISOString();
      preview.rows.forEach((row, index) => {
        const categoryId = this.resolveCategoryIdForImport(row.categoryInformed, others.id);
        insertStmt.run(
          uuidv4(),
          row.date,
          categoryId,
          row.description,
          row.amount,
          card.id,
          index,
          now,
          now,
        );
      });

      const invoice = this.getInvoice(card.id, input.yearMonth);
      if (invoice) {
        const total = this.cycleExpenses(card.id, card.closingDay, input.yearMonth).reduce(
          (sum, e) => sum + e.amount,
          0,
        );
        this.db
          .getDb()
          .prepare(`UPDATE card_invoices SET total = ?, updatedAt = ? WHERE id = ?`)
          .run(total, now, invoice.id);
      }

      this.recalculateSpentAmount(card.id);
    });

    return this.getStatement({ cardId: card.id, yearMonth: input.yearMonth });
  }

  private buildInvoiceImportPreview(input: CardImportInvoiceInput): InvoiceImportPreview {
    assertYearMonth(input.yearMonth);
    const card = this.getById(input.cardId);
    if (!card) {
      throw new DomainError('CARD_NOT_FOUND', `Cartão não encontrado: ${input.cardId}`);
    }

    const window = purchaseWindow(input.yearMonth, card.closingDay);
    const periodStart = toDateString(window.start);
    const periodEnd = toDateString(window.end);
    const invoice = this.getInvoice(card.id, input.yearMonth);
    const invoicePaid = invoice?.paid === true;

    const { raw, errors: parseErrors } = parseInvoiceCsv(input.csvText);
    const { rows: parsed, errors: rowErrors } = validateCsvRows(raw, periodStart, periodEnd);
    const errors = [...parseErrors, ...rowErrors];

    const cycleRows = this.cycleExpenseRows(card.id, card.closingDay, input.yearMonth);
    let willDeleteCount = 0;
    let willDeleteTotal = 0;
    let keptCount = 0;
    let keptTotal = 0;
    for (const row of cycleRows) {
      const isTemplate = row.recurring === 1 && row.parentExpenseId === null;
      if (isTemplate) {
        keptCount += 1;
        keptTotal += row.amount;
      } else {
        willDeleteCount += 1;
        willDeleteTotal += row.amount;
      }
    }

    const othersExists = this.categories.findOthersCategory() != null;
    let needsOthers = false;
    const previewRows: InvoiceImportRow[] = parsed.map((line) => {
      const matched = this.categories.findByLooseName(line.categoryName);
      let categoryName: string;
      let categoryColor: string | null;
      let fellBackToOthers = false;
      if (matched) {
        categoryName = matched.name;
        categoryColor = matched.color;
      } else {
        fellBackToOthers = true;
        needsOthers = true;
        const others = this.categories.findOthersCategory();
        categoryName = others?.name ?? 'OUTROS';
        categoryColor = others?.color ?? '#757575';
      }
      return {
        line: line.line,
        date: line.date,
        description: line.description,
        categoryInformed: line.categoryName,
        categoryName,
        categoryColor,
        fellBackToOthers,
        amount: line.amount,
      };
    });

    const csvTotal = previewRows.reduce((sum, r) => sum + r.amount, 0);
    const finalTotal = csvTotal + keptTotal;
    const hasErrors = errors.length > 0;
    const canCommit = !hasErrors && !invoicePaid && previewRows.length > 0;

    return {
      cardId: card.id,
      cardName: card.name,
      yearMonth: input.yearMonth,
      periodStart,
      periodEnd,
      rows: previewRows,
      errors,
      csvTotal,
      willDeleteCount,
      willDeleteTotal,
      keptCount,
      keptTotal,
      finalTotal,
      willCreateOthersCategory: needsOthers && !othersExists,
      invoicePaid,
      canCommit,
    };
  }

  private resolveCategoryIdForImport(categoryInformed: string, othersId: string): string {
    const matched = this.categories.findByLooseName(categoryInformed);
    return matched?.id ?? othersId;
  }

  private cycleExpenseRows(
    cardId: string,
    closingDay: number,
    yearMonth: string,
  ): ExpenseRow[] {
    const window = purchaseWindow(yearMonth, closingDay);
    const start = toDateString(window.start);
    const end = toDateString(window.end);
    return this.db
      .getDb()
      .prepare(
        `SELECT id, date, categoryId, description, amount, recurring, paid, type,
                cardId, recurrenceRule, parentExpenseId, rowColor, createdAt, updatedAt
         FROM expenses
         WHERE type = 'card' AND cardId = ? AND date >= ? AND date <= ?`,
      )
      .all(cardId, start, end) as ExpenseRow[];
  }

  private getInvoice(cardId: string, yearMonth: string): CardInvoice | null {
    const row = this.db
      .getDb()
      .prepare(
        `SELECT id, cardId, yearMonth, total, paid, paidAt, createdAt, updatedAt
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
                cardId, recurrenceRule, parentExpenseId, rowColor, createdAt, updatedAt
         FROM expenses
         WHERE type = 'card' AND cardId = ? AND date >= ? AND date <= ?
         ORDER BY CASE WHEN sortOrder IS NULL THEN 1 ELSE 0 END,
                  sortOrder ASC, date DESC, createdAt DESC`,
      )
      .all(cardId, start, end) as ExpenseRow[];
    return rows.map(mapExpense);
  }
}
