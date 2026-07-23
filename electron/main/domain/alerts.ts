import type { MonthAlert } from '../../../shared/models';

export type AlertSimpleInput = {
  id: string;
  description: string;
  date: string;
  paid: boolean;
};

export type AlertCardGroupInput = {
  cardId: string;
  cardName: string;
  dueDate: string;
  invoicePaid: boolean;
};

export type BuildMonthAlertsInput = {
  asOf: Date;
  dueAlertDays: number;
  simples: AlertSimpleInput[];
  cardGroups: AlertCardGroupInput[];
};

/** Parse YYYY-MM-DD as UTC noon (same calendar convention as invoice-cycle). */
function parseUtcDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function utcCalendarDaysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const b = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.round((b - a) / 86_400_000);
}

function severityFor(daysUntil: number, dueAlertDays: number): 'warning' | 'critical' | null {
  if (daysUntil <= 0) return 'critical';
  if (daysUntil <= dueAlertDays) return 'warning';
  return null;
}

/**
 * Build month alerts for unpaid simples (by expense.date) and unpaid invoices (by dueDate).
 * Rules: 0 < daysUntil ≤ dueAlertDays → warning; daysUntil ≤ 0 → critical; paid omitted.
 */
export function buildMonthAlerts(input: BuildMonthAlertsInput): MonthAlert[] {
  const { asOf, dueAlertDays, simples, cardGroups } = input;
  const alerts: MonthAlert[] = [];

  for (const s of simples) {
    if (s.paid) continue;
    const daysUntil = utcCalendarDaysBetween(asOf, parseUtcDate(s.date));
    const severity = severityFor(daysUntil, dueAlertDays);
    if (!severity) continue;
    alerts.push({
      kind: 'simple',
      expenseId: s.id,
      date: s.date,
      daysUntil,
      severity,
      label: s.description,
    });
  }

  for (const g of cardGroups) {
    if (g.invoicePaid) continue;
    const daysUntil = utcCalendarDaysBetween(asOf, parseUtcDate(g.dueDate));
    const severity = severityFor(daysUntil, dueAlertDays);
    if (!severity) continue;
    alerts.push({
      kind: 'invoice',
      cardId: g.cardId,
      date: g.dueDate,
      daysUntil,
      severity,
      label: g.cardName,
    });
  }

  return alerts;
}
