/** Domain models shared by Electron main and Angular renderer. */

export interface Category {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Card {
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
  recurrenceRule: string | null;
  parentExpenseId: string | null;
  rowColor: string | null;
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
  createdAt: string;
  updatedAt: string;
}

export interface CardStatement {
  cardId: string;
  cardName: string;
  cardColor: string | null;
  yearMonth: string;
  dueDate: string;
  invoiceTotal: number;
  invoicePaid: boolean;
  expenses: Expense[];
  invoice: CardInvoice | null;
}

/** One valid CSV line, already resolved against the categories table. */
export interface InvoiceImportRow {
  line: number;
  date: string;
  description: string;
  /** Category text exactly as informed in the CSV. */
  categoryInformed: string;
  /** Category that will be used (matched, or OUTROS when unknown). */
  categoryName: string;
  categoryColor: string | null;
  /** True when the CSV category does not exist and was replaced by OUTROS. */
  fellBackToOthers: boolean;
  amount: number;
}

export interface InvoiceImportError {
  /** 1-based CSV line (header = line 1); 0 for file-level errors. */
  line: number;
  message: string;
}

export interface InvoiceImportPreview {
  cardId: string;
  cardName: string;
  yearMonth: string;
  periodStart: string;
  periodEnd: string;
  rows: InvoiceImportRow[];
  errors: InvoiceImportError[];
  csvTotal: number;
  /** Existing records of this invoice that will be deleted on commit. */
  willDeleteCount: number;
  willDeleteTotal: number;
  /** Recurring templates dated inside the period; they are preserved. */
  keptCount: number;
  keptTotal: number;
  /** invoice total after commit = csvTotal + keptTotal */
  finalTotal: number;
  /** True when OUTROS does not exist yet and will be created on commit. */
  willCreateOthersCategory: boolean;
  invoicePaid: boolean;
  canCommit: boolean;
}

export interface CardGroup {
  cardId: string;
  cardName: string;
  cardColor: string | null;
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
  categoryId: string;
  recurring: boolean;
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
  monthSurplus: number;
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

export interface DashboardCategoryExpense {
  id: string;
  description: string;
  amount: number;
  date: string;
  cardId: string | null;
}

export type UnimedReceiptStatus = 'pending' | 'informed' | 'not_informed';

export interface UnimedReceiptReport {
  id: string;
  yearMonth: string;
  status: UnimedReceiptStatus;
  informedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
