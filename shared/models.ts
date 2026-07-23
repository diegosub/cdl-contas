/** Domain models shared by Electron main and Angular renderer. */

export interface Category {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Account {
  id: string;
  name: string;
  balance: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LedgerEntry {
  id: string;
  accountId: string;
  expenseId: string | null;
  invoiceId: string | null;
  description: string;
  amount: number;
  entryDate: string;
  direction: 'in' | 'out';
}

export interface Card {
  id: string;
  name: string;
  invoiceLimit: number;
  dueDay: number;
  closingDay: number;
  spentAmount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type ExpenseType = 'simple' | 'card';

export interface Expense {
  id: string;
  date: string;
  categoryId: string;
  description: string;
  amount: number;
  recurring: boolean;
  paid: boolean;
  type: ExpenseType;
  cardId: string | null;
  accountId: string | null;
  recurrenceRule: string | null;
  parentExpenseId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  username: string;
  password: string;
  createdAt: string;
}

export interface Settings {
  spendingLimit: number;
  income: number;
  dueAlertDays: number;
}

export interface CardInvoice {
  id: string;
  cardId: string;
  yearMonth: string;
  total: number;
  paid: boolean;
  paidAt: string | null;
  accountId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CardStatement {
  cardId: string;
  cardName: string;
  yearMonth: string;
  dueDate: string;
  invoiceTotal: number;
  invoicePaid: boolean;
  expenses: Expense[];
  invoice: CardInvoice | null;
}

export interface CardGroup {
  cardId: string;
  cardName: string;
  invoiceTotal: number;
  expenseCount: number;
  invoicePaid: boolean;
  dueDate: string;
  alertSeverity?: 'warning' | 'critical';
}

export interface SimpleExpenseRow {
  id: string;
  description: string;
  amount: number;
  paid: boolean;
  date: string;
  alertSeverity?: 'warning' | 'critical';
}

export interface MonthAlert {
  kind: 'simple' | 'invoice';
  expenseId?: string;
  cardId?: string;
  date: string;
  daysUntil: number;
  severity: 'warning' | 'critical';
  label: string;
}

export interface MonthSummary {
  yearMonth: string;
  totalExpenses: number;
  totalPaid: number;
  totalPending: number;
  spendingLimit: number;
  income: number;
  remainingToSpend: number;
  alerts: MonthAlert[];
  cardGroups: CardGroup[];
  simpleExpenses: SimpleExpenseRow[];
}

export interface DashboardMonthTotal {
  yearMonth: string;
  total: number;
}

export interface DashboardCategoryTotal {
  categoryId: string;
  name: string;
  total: number;
}
