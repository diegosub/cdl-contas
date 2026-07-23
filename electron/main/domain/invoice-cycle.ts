/** Pure helpers for card invoice windows (TDD decisão #1). */

export type PurchaseWindow = {
  start: Date;
  end: Date;
};

export type OpenCycle = PurchaseWindow & {
  yearMonth: string;
};

/** Last valid day-of-month for `day` in `year`/`month` (1–12). */
export function clampDay(year: number, month: number, day: number): number {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Math.min(Math.max(1, day), lastDay);
}

function makeUtcDate(year: number, month: number, day: number): Date {
  const d = clampDay(year, month, day);
  return new Date(Date.UTC(year, month - 1, d, 12, 0, 0));
}

function parseYearMonth(yearMonth: string): { year: number; month: number } {
  const [year, month] = yearMonth.split('-').map(Number);
  return { year, month };
}

function formatYearMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
  const idx = year * 12 + (month - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/**
 * Purchase window for the invoice that closes in `yearMonth`:
 * start = day after previous close; end = closingDay of M (clamped).
 */
export function purchaseWindow(yearMonth: string, closingDay: number): PurchaseWindow {
  const { year, month } = parseYearMonth(yearMonth);
  const end = makeUtcDate(year, month, closingDay);
  const prev = addMonths(year, month, -1);
  const prevEnd = makeUtcDate(prev.year, prev.month, closingDay);
  const start = new Date(prevEnd);
  start.setUTCDate(start.getUTCDate() + 1);
  start.setUTCHours(12, 0, 0, 0);
  return { start, end };
}

/**
 * Due date for the invoice closing in `yearMonth`:
 * D > C → day D of M; D ≤ C → day D of M+1.
 */
export function invoiceDueDate(
  yearMonth: string,
  closingDay: number,
  dueDay: number,
): Date {
  const { year, month } = parseYearMonth(yearMonth);
  if (dueDay > closingDay) {
    return makeUtcDate(year, month, dueDay);
  }
  const next = addMonths(year, month, 1);
  return makeUtcDate(next.year, next.month, dueDay);
}

/** Current open invoice cycle relative to `today` (UTC calendar day). */
export function currentOpenCycle(today: Date, closingDay: number): OpenCycle {
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth() + 1;
  const day = today.getUTCDate();
  const endDay = clampDay(year, month, closingDay);

  let yearMonth: string;
  if (day <= endDay) {
    yearMonth = formatYearMonth(year, month);
  } else {
    const next = addMonths(year, month, 1);
    yearMonth = formatYearMonth(next.year, next.month);
  }

  const window = purchaseWindow(yearMonth, closingDay);
  return { yearMonth, start: window.start, end: window.end };
}
