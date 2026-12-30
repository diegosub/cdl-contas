import type {
  CardGroup,
  MonthSummary,
  SimpleExpenseRow,
} from '../../../shared/models';
import { buildMonthAlerts } from '../domain/alerts';
import { DomainError } from '../domain/errors';
import { invoiceDueDate, purchaseWindow } from '../domain/invoice-cycle';
import type { DatabaseGateway } from '../db/database-gateway';
import type { CardService } from './card.service';
import type { ExpenseService } from './expense.service';
import type { SettingsService } from './settings.service';

function assertYearMonth(yearMonth: string): void {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(yearMonth)) {
    throw new DomainError(
      'VALIDATION_YEAR_MONTH',
      `yearMonth deve estar no formato AAAA-MM, recebido: ${yearMonth}`,
    );
  }
}

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

type SimpleRow = {
  id: string;
  description: string;
  amount: number;
  paid: number;
  date: string;
  categoryId: string;
  recurring: number;
};

type CardExpenseRow = {
  cardId: string;
  amount: number;
  date: string;
};

type InvoicePaidRow = {
  cardId: string;
  paid: number;
};

export class MonthSummaryService {
  constructor(
    private readonly db: DatabaseGateway,
    private readonly expenses: ExpenseService,
    private readonly cards: CardService,
    private readonly settings: SettingsService,
  ) {}

  get(yearMonth: string, asOf: Date = new Date()): MonthSummary {
    assertYearMonth(yearMonth);
    this.expenses.materializeRecurring(yearMonth);

    const settings = this.settings.get();
    const activeCards = this.cards.list();

    const simples = this.loadSimples(yearMonth);
    const cardExpenses = this.loadCardExpenses();
    const invoicePaidByCard = this.loadInvoicePaid(yearMonth);

    const cardGroups: CardGroup[] = activeCards.map((card) => {
      const window = purchaseWindow(yearMonth, card.closingDay);
      const start = toDateString(window.start);
      const end = toDateString(window.end);
      const inCycle = cardExpenses.filter(
        (e) => e.cardId === card.id && e.date >= start && e.date <= end,
      );
      const invoiceTotal = inCycle.reduce((sum, e) => sum + e.amount, 0);
      const due = invoiceDueDate(yearMonth, card.closingDay, card.dueDay);
      return {
        cardId: card.id,
        cardName: card.name,
        cardColor: card.color,
        invoiceTotal,
        expenseCount: inCycle.length,
        invoicePaid: invoicePaidByCard.get(card.id) === true,
        dueDate: toDateString(due),
      };
    });

    const simpleExpenses: SimpleExpenseRow[] = simples.map((s) => ({
      id: s.id,
      description: s.description,
      amount: s.amount,
      paid: s.paid === 1,
      date: s.date,
      categoryId: s.categoryId,
      recurring: s.recurring === 1,
    }));

    let totalPaid = 0;
    let totalPending = 0;
    for (const s of simpleExpenses) {
      if (s.paid) totalPaid += s.amount;
      else totalPending += s.amount;
    }
    for (const g of cardGroups) {
      if (g.invoicePaid) totalPaid += g.invoiceTotal;
      else totalPending += g.invoiceTotal;
    }

    const totalExpenses = totalPaid + totalPending;
    const remainingToSpend = settings.spendingLimit - totalExpenses;
    const monthSurplus = settings.income - totalExpenses;

    const alerts = buildMonthAlerts({
      asOf,
      dueAlertDays: settings.dueAlertDays,
      simples: simpleExpenses.map((s) => ({
        id: s.id,
        description: s.description,
        date: s.date,
        paid: s.paid,
      })),
      cardGroups: cardGroups.map((g) => ({
        cardId: g.cardId,
        cardName: g.cardName,
        dueDate: g.dueDate,
        invoicePaid: g.invoicePaid,
      })),
    });

    const simpleSeverity = new Map(
      alerts.filter((a) => a.kind === 'simple' && a.expenseId).map((a) => [a.expenseId!, a.severity]),
    );
    const invoiceSeverity = new Map(
      alerts.filter((a) => a.kind === 'invoice' && a.cardId).map((a) => [a.cardId!, a.severity]),
    );

    for (const s of simpleExpenses) {
      const sev = simpleSeverity.get(s.id);
      if (sev) s.alertSeverity = sev;
    }
    for (const g of cardGroups) {
      const sev = invoiceSeverity.get(g.cardId);
      if (sev) g.alertSeverity = sev;
    }

    return {
      yearMonth,
      totalExpenses,
      totalPaid,
      totalPending,
      spendingLimit: settings.spendingLimit,
      income: settings.income,
      remainingToSpend,
      monthSurplus,
      alerts,
      cardGroups,
      simpleExpenses,
    };
  }

  private loadSimples(yearMonth: string): SimpleRow[] {
    return this.db
      .getDb()
      .prepare(
        `SELECT id, description, amount, paid, date, categoryId, recurring
         FROM expenses
         WHERE type = 'simple'
           AND strftime('%Y-%m', date) = ?
           AND NOT (recurring = 1 AND parentExpenseId IS NULL)
         ORDER BY date ASC, createdAt ASC`,
      )
      .all(yearMonth) as SimpleRow[];
  }

  private loadCardExpenses(): CardExpenseRow[] {
    return this.db
      .getDb()
      .prepare(
        `SELECT cardId, amount, date
         FROM expenses
         WHERE type = 'card' AND cardId IS NOT NULL
           AND NOT (recurring = 1 AND parentExpenseId IS NULL)`,
      )
      .all() as CardExpenseRow[];
  }

  private loadInvoicePaid(yearMonth: string): Map<string, boolean> {
    const rows = this.db
      .getDb()
      .prepare(`SELECT cardId, paid FROM card_invoices WHERE yearMonth = ?`)
      .all(yearMonth) as InvoicePaidRow[];
    return new Map(rows.map((r) => [r.cardId, r.paid === 1]));
  }
}
