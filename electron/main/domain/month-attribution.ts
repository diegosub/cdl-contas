/** Shared month attribution: simples by calendar; cards by invoice purchase window (decisão #1). */

import { purchaseWindow } from './invoice-cycle';

export function formatYearMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function civilYearMonth(d: Date): string {
  return formatYearMonth(d.getUTCFullYear(), d.getUTCMonth() + 1);
}

export function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return formatYearMonth(Math.floor(idx / 12), (idx % 12) + 1);
}

/** Exactly 6 civil months ending at `asOf`'s month (inclusive). */
export function lastSixYearMonths(asOf: Date): string[] {
  const end = civilYearMonth(asOf);
  const months: string[] = [];
  for (let i = 5; i >= 0; i--) {
    months.push(shiftYearMonth(end, -i));
  }
  return months;
}

export function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export type AttributableExpense = {
  type: 'simple' | 'card';
  date: string;
  amount: number;
  cardId: string | null;
  categoryId: string;
};

export type CardCycleDays = {
  id: string;
  closingDay: number;
};

/**
 * Whether an expense belongs to `yearMonth` under month-summary attribution rules.
 * Templates (recurring parents) should be filtered out by the caller.
 */
export function belongsToYearMonth(
  expense: AttributableExpense,
  yearMonth: string,
  cardsById: Map<string, CardCycleDays>,
): boolean {
  if (expense.type === 'simple') {
    return expense.date.slice(0, 7) === yearMonth;
  }
  if (!expense.cardId) return false;
  const card = cardsById.get(expense.cardId);
  if (!card) return false;
  const window = purchaseWindow(yearMonth, card.closingDay);
  const start = toDateString(window.start);
  const end = toDateString(window.end);
  return expense.date >= start && expense.date <= end;
}

export function sumAttributedTotal(
  expenses: AttributableExpense[],
  yearMonth: string,
  cardsById: Map<string, CardCycleDays>,
): number {
  let total = 0;
  for (const e of expenses) {
    if (belongsToYearMonth(e, yearMonth, cardsById)) {
      total += e.amount;
    }
  }
  return total;
}
