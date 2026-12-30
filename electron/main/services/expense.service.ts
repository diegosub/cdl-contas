import { v4 as uuidv4 } from 'uuid';
import type {
  ExpenseCreateInput,
  ExpenseListFilter,
  ExpenseMarkPaidInput,
  ExpenseUpdateInput,
} from '../../../shared/ipc/contracts';
import type { Expense } from '../../../shared/models';
import { DomainError } from '../domain/errors';
import { clampDay, purchaseWindow } from '../domain/invoice-cycle';
import type { DatabaseGateway } from '../db/database-gateway';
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
  recurrenceRule: string | null;
  parentExpenseId: string | null;
  rowColor: string | null;
  createdAt: string;
  updatedAt: string;
};

const EXPENSE_SELECT = `id, date, categoryId, description, amount, recurring, paid, type,
                cardId, recurrenceRule, parentExpenseId, rowColor, createdAt, updatedAt`;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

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
    recurrenceRule: row.recurrenceRule,
    parentExpenseId: row.parentExpenseId,
    rowColor: row.rowColor,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function parseYearMonth(yearMonth: string): { year: number; month: number } {
  const [year, month] = yearMonth.split('-').map(Number);
  return { year, month };
}

function occurrenceDate(yearMonth: string, templateDay: number): string {
  const { year, month } = parseYearMonth(yearMonth);
  const day = clampDay(year, month, templateDay);
  return `${yearMonth}-${String(day).padStart(2, '0')}`;
}

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const idx = year * 12 + (month - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

function formatYearMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export class ExpenseService {
  constructor(
    private readonly db: DatabaseGateway,
    private readonly cards: CardService,
  ) {}

  list(filter?: ExpenseListFilter): Expense[] {
    if (filter?.yearMonth) {
      this.materializeRecurring(filter.yearMonth);
      const rows = this.db
        .getDb()
        .prepare(
          `SELECT ${EXPENSE_SELECT}
           FROM expenses
           WHERE strftime('%Y-%m', date) = ?
             AND NOT (recurring = 1 AND parentExpenseId IS NULL)
           ORDER BY date ASC, createdAt ASC`,
        )
        .all(filter.yearMonth) as ExpenseRow[];
      return rows.map(mapRow);
    }

    const rows = this.db
      .getDb()
      .prepare(
        `SELECT ${EXPENSE_SELECT}
         FROM expenses
         ORDER BY date ASC, createdAt ASC`,
      )
      .all() as ExpenseRow[];
    return rows.map(mapRow);
  }

  getById(id: string): Expense | null {
    const row = this.db
      .getDb()
      .prepare(`SELECT ${EXPENSE_SELECT} FROM expenses WHERE id = ?`)
      .get(id) as ExpenseRow | undefined;
    return row ? mapRow(row) : null;
  }

  create(input: ExpenseCreateInput): Expense {
    this.validateAmount(input.amount);
    const cardId = this.normalizeCardId(input.type, input.cardId);
    this.assertCategoryExists(input.categoryId);
    if (cardId) this.assertCardExists(cardId);

    const date = this.resolveCreateDate(input, cardId);
    const paid = input.type === 'simple' ? input.paid === true : false;
    const rowColor =
      input.type === 'card' ? this.normalizeRowColor(input.rowColor) : null;
    const id = uuidv4();
    const now = new Date().toISOString();
    const isCardInsert = input.type === 'card' && !!cardId;

    this.db.transaction(() => {
      if (isCardInsert) {
        this.bumpCycleSortOrders(cardId!, input, date);
      }

      this.db
        .getDb()
        .prepare(
          `INSERT INTO expenses
           (id, date, categoryId, description, amount, recurring, paid, type,
            cardId, recurrenceRule, parentExpenseId, sortOrder, rowColor, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
        )
        .run(
          id,
          date,
          input.categoryId,
          input.description,
          input.amount,
          input.recurring ? 1 : 0,
          paid ? 1 : 0,
          input.type,
          cardId,
          input.recurrenceRule ?? null,
          isCardInsert ? 0 : null,
          rowColor,
          now,
          now,
        );

      if (input.type === 'card' && cardId) {
        this.cards.recalculateSpentAmount(cardId);
      }
    });

    return this.getById(id)!;
  }

  update(id: string, input: ExpenseUpdateInput): Expense {
    const existing = this.getById(id);
    if (!existing) {
      throw new DomainError('EXPENSE_NOT_FOUND', `Despesa não encontrada: ${id}`);
    }

    const type = input.type ?? existing.type;
    const amount = input.amount ?? existing.amount;
    this.validateAmount(amount);

    const cardIdRaw = input.cardId !== undefined ? input.cardId : existing.cardId;
    const cardId = this.normalizeCardId(type, cardIdRaw);

    const categoryId = input.categoryId ?? existing.categoryId;
    this.assertCategoryExists(categoryId);
    if (cardId) this.assertCardExists(cardId);

    const date = input.date ?? existing.date;
    const description = input.description ?? existing.description;
    const recurring = input.recurring ?? existing.recurring;
    const recurrenceRule =
      input.recurrenceRule !== undefined ? input.recurrenceRule : existing.recurrenceRule;
    const rowColor =
      type === 'card'
        ? input.rowColor !== undefined
          ? this.normalizeRowColor(input.rowColor)
          : existing.rowColor
        : null;
    const now = new Date().toISOString();

    this.db.transaction(() => {
      this.db
        .getDb()
        .prepare(
          `UPDATE expenses SET
             date = ?, categoryId = ?, description = ?, amount = ?, recurring = ?,
             type = ?, cardId = ?, recurrenceRule = ?, rowColor = ?, updatedAt = ?
           WHERE id = ?`,
        )
        .run(
          date,
          categoryId,
          description,
          amount,
          recurring ? 1 : 0,
          type,
          cardId,
          recurrenceRule,
          rowColor,
          now,
          id,
        );

      const cardsToRecalc = new Set<string>();
      if (existing.type === 'card' && existing.cardId) cardsToRecalc.add(existing.cardId);
      if (type === 'card' && cardId) cardsToRecalc.add(cardId);
      for (const cid of cardsToRecalc) {
        this.cards.recalculateSpentAmount(cid);
      }
    });

    return this.getById(id)!;
  }

  delete(id: string): void {
    const existing = this.getById(id);
    if (!existing) {
      throw new DomainError('EXPENSE_NOT_FOUND', `Despesa não encontrada: ${id}`);
    }

    this.db.transaction(() => {
      this.db.getDb().prepare(`DELETE FROM expenses WHERE id = ?`).run(id);

      if (existing.type === 'card' && existing.cardId) {
        this.cards.recalculateSpentAmount(existing.cardId);
      }
    });
  }

  markPaid(input: ExpenseMarkPaidInput): Expense {
    const existing = this.getById(input.id);
    if (!existing) {
      throw new DomainError('EXPENSE_NOT_FOUND', `Despesa não encontrada: ${input.id}`);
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
    this.db
      .getDb()
      .prepare(`UPDATE expenses SET paid = ?, updatedAt = ? WHERE id = ?`)
      .run(input.paid ? 1 : 0, now, existing.id);

    return this.getById(existing.id)!;
  }

  materializeRecurring(yearMonth: string): void {
    const templates = this.db
      .getDb()
      .prepare(
        `SELECT ${EXPENSE_SELECT}
         FROM expenses
         WHERE recurring = 1 AND parentExpenseId IS NULL`,
      )
      .all() as ExpenseRow[];

    const existsStmt = this.db
      .getDb()
      .prepare(
        `SELECT 1 AS ok FROM expenses
         WHERE parentExpenseId = ? AND strftime('%Y-%m', date) = ?
         LIMIT 1`,
      );

    const insertStmt = this.db
      .getDb()
      .prepare(
        `INSERT INTO expenses
         (id, date, categoryId, description, amount, recurring, paid, type,
          cardId, recurrenceRule, parentExpenseId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?)`,
      );

    this.db.transaction(() => {
      const now = new Date().toISOString();
      const cardsToRecalc = new Set<string>();

      for (const template of templates) {
        const already = existsStmt.get(template.id, yearMonth) as { ok: number } | undefined;
        if (already) continue;

        const templateDay = Number(template.date.slice(8, 10));
        const date = occurrenceDate(yearMonth, templateDay);
        insertStmt.run(
          uuidv4(),
          date,
          template.categoryId,
          template.description,
          template.amount,
          template.type,
          template.cardId,
          template.recurrenceRule,
          template.id,
          now,
          now,
        );

        if (template.type === 'card' && template.cardId) {
          cardsToRecalc.add(template.cardId);
        }
      }

      for (const cid of cardsToRecalc) {
        this.cards.recalculateSpentAmount(cid);
      }
    });
  }

  private resolveCreateDate(input: ExpenseCreateInput, cardId: string | null): string {
    if (input.date) {
      return input.date;
    }

    if (input.type === 'card' && input.yearMonth && cardId) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.yearMonth)) {
        throw new DomainError(
          'VALIDATION_YEAR_MONTH',
          `yearMonth deve estar no formato AAAA-MM, recebido: ${input.yearMonth}`,
        );
      }
      const card = this.cards.getById(cardId);
      if (!card) {
        throw new DomainError('VALIDATION_CARD', `Cartão não encontrado: ${cardId}`);
      }
      return toDateString(purchaseWindow(input.yearMonth, card.closingDay).end);
    }

    throw new DomainError(
      'VALIDATION_DATE',
      'A data é obrigatória (ou yearMonth para despesa de cartão)',
    );
  }

  private validateAmount(amount: number): void {
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      throw new DomainError('VALIDATION_AMOUNT', 'O valor deve ser um número maior que zero');
    }
  }

  private normalizeCardId(
    type: 'simple' | 'card',
    cardId: string | null | undefined,
  ): string | null {
    if (type === 'card') {
      if (!cardId) {
        throw new DomainError(
          'VALIDATION_CARD_ID',
          'cardId é obrigatório quando o tipo é cartão',
        );
      }
      return cardId;
    }

    if (cardId) {
      throw new DomainError(
        'VALIDATION_CARD_ID',
        'cardId deve ser nulo/ausente quando o tipo é simples',
      );
    }
    return null;
  }

  private assertCategoryExists(categoryId: string): void {
    const row = this.db
      .getDb()
      .prepare(`SELECT id FROM categories WHERE id = ? AND deletedAt IS NULL`)
      .get(categoryId) as { id: string } | undefined;
    if (!row) {
      throw new DomainError('VALIDATION_CATEGORY', `Categoria não encontrada: ${categoryId}`);
    }
  }

  private assertCardExists(cardId: string): void {
    if (!this.cards.getById(cardId)) {
      throw new DomainError('VALIDATION_CARD', `Cartão não encontrado: ${cardId}`);
    }
  }

  private normalizeRowColor(color: string | null | undefined): string | null {
    if (color == null || color === '') return null;
    if (!HEX_COLOR_RE.test(color)) {
      throw new DomainError(
        'VALIDATION_ROW_COLOR',
        'rowColor deve ser um hex #rrggbb ou nulo',
      );
    }
    return color.toLowerCase();
  }

  private bumpCycleSortOrders(
    cardId: string,
    input: ExpenseCreateInput,
    date: string,
  ): void {
    const card = this.cards.getById(cardId);
    if (!card) return;

    const yearMonth = this.resolveCycleYearMonth(cardId, input, date);
    if (!yearMonth) return;

    const window = purchaseWindow(yearMonth, card.closingDay);
    const start = toDateString(window.start);
    const end = toDateString(window.end);
    const now = new Date().toISOString();

    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id
         FROM expenses
         WHERE type = 'card' AND cardId = ? AND date >= ? AND date <= ?
         ORDER BY CASE WHEN sortOrder IS NULL THEN 1 ELSE 0 END,
                  sortOrder ASC, date DESC, createdAt DESC`,
      )
      .all(cardId, start, end) as { id: string }[];

    const updateStmt = this.db
      .getDb()
      .prepare(`UPDATE expenses SET sortOrder = ?, updatedAt = ? WHERE id = ?`);

    for (let i = 0; i < rows.length; i++) {
      updateStmt.run(i + 1, now, rows[i].id);
    }
  }

  private resolveCycleYearMonth(
    cardId: string,
    input: ExpenseCreateInput,
    date: string,
  ): string | null {
    if (input.yearMonth) return input.yearMonth;

    const card = this.cards.getById(cardId);
    if (!card) return null;

    const [year, month] = date.split('-').map(Number);
    for (const delta of [0, -1, 1]) {
      const shifted = addMonths(year, month, delta);
      const yearMonth = formatYearMonth(shifted.year, shifted.month);
      const window = purchaseWindow(yearMonth, card.closingDay);
      if (date >= toDateString(window.start) && date <= toDateString(window.end)) {
        return yearMonth;
      }
    }
    return null;
  }
}
