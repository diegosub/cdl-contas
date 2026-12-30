import type { DashboardCategoryExpense, DashboardCategoryTotal, DashboardMonthTotal } from '../../../shared/models';
import { DomainError } from '../domain/errors';
import {
  belongsToYearMonth,
  lastSixYearMonths,
  sumAttributedTotal,
  type AttributableExpense,
  type CardCycleDays,
} from '../domain/month-attribution';
import type { DatabaseGateway } from '../db/database-gateway';
import type { CardService } from './card.service';

function assertYearMonth(yearMonth: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
    throw new DomainError(
      'VALIDATION_YEAR_MONTH',
      `yearMonth deve estar no formato AAAA-MM, recebido: ${yearMonth}`,
    );
  }
}

type ExpenseRow = {
  id: string;
  type: 'simple' | 'card';
  date: string;
  amount: number;
  cardId: string | null;
  categoryId: string;
  description: string;
};

type CategoryNameRow = {
  id: string;
  name: string;
};

export class DashboardService {
  constructor(
    private readonly db: DatabaseGateway,
    private readonly cards: CardService,
  ) {}

  lastSixMonths(asOf: Date = new Date()): DashboardMonthTotal[] {
    const months = lastSixYearMonths(asOf);
    const expenses = this.loadExpenses();
    const cardsById = this.cardsById();
    return months.map((yearMonth) => ({
      yearMonth,
      total: sumAttributedTotal(expenses, yearMonth, cardsById),
    }));
  }

  categoriesByMonth(yearMonth: string): DashboardCategoryTotal[] {
    assertYearMonth(yearMonth);
    const expenses = this.loadExpenses();
    const cardsById = this.cardsById();
    const totals = new Map<string, number>();

    for (const e of expenses) {
      if (!belongsToYearMonth(e, yearMonth, cardsById)) continue;
      totals.set(e.categoryId, (totals.get(e.categoryId) ?? 0) + e.amount);
    }

    const names = this.categoryNames([...totals.keys()]);
    const rows: DashboardCategoryTotal[] = [];
    for (const [categoryId, total] of totals) {
      if (total <= 0) continue;
      rows.push({
        categoryId,
        name: names.get(categoryId) ?? categoryId,
        total,
      });
    }
    rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
    return rows;
  }

  expensesByCategory(yearMonth: string, categoryId: string): DashboardCategoryExpense[] {
    assertYearMonth(yearMonth);
    const cardsById = this.cardsById();
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, type, date, amount, cardId, categoryId, description
         FROM expenses
         WHERE categoryId = ?
           AND NOT (recurring = 1 AND parentExpenseId IS NULL)`,
      )
      .all(categoryId) as ExpenseRow[];

    const filtered = rows
      .filter((e) => belongsToYearMonth(e, yearMonth, cardsById))
      .sort((a, b) => b.date.localeCompare(a.date));

    return filtered.map((e) => ({
      id: e.id,
      description: e.description,
      amount: e.amount,
      date: e.date,
      cardId: e.cardId,
    }));
  }

  private loadExpenses(): AttributableExpense[] {
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT type, date, amount, cardId, categoryId
         FROM expenses
         WHERE NOT (recurring = 1 AND parentExpenseId IS NULL)`,
      )
      .all() as ExpenseRow[];
    return rows;
  }

  private cardsById(): Map<string, CardCycleDays> {
    // Include soft-deleted so historical card expenses still attribute correctly
    const rows = this.db
      .getDb()
      .prepare(`SELECT id, closingDay FROM cards`)
      .all() as CardCycleDays[];
    return new Map(rows.map((c) => [c.id, c]));
  }

  private categoryNames(ids: string[]): Map<string, string> {
    if (ids.length === 0) return new Map();
    const placeholders = ids.map(() => '?').join(',');
    const rows = this.db
      .getDb()
      .prepare(`SELECT id, name FROM categories WHERE id IN (${placeholders})`)
      .all(...ids) as CategoryNameRow[];
    return new Map(rows.map((r) => [r.id, r.name]));
  }
}
