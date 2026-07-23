import type {
  Account,
  Card,
  CardInvoice,
  CardStatement,
  Category,
  DashboardCategoryTotal,
  DashboardMonthTotal,
  Expense,
  LedgerEntry,
  MonthSummary,
  Settings,
} from '../models';
import type { IpcResult } from './result';

export type AuthLoginInput = { username: string; password: string };
export type AuthLoginData = { ok: boolean };

export type CategoryCreateInput = { name: string; color?: string | null };
export type CategoryUpdateInput = { name?: string; color?: string | null };

export type AccountCreateInput = { name: string; balance: number };
export type AccountUpdateInput = { name: string };

export type CardCreateInput = {
  name: string;
  invoiceLimit: number;
  dueDay: number;
  closingDay: number;
};
export type CardUpdateInput = {
  name?: string;
  invoiceLimit?: number;
  dueDay?: number;
  closingDay?: number;
};

export type ExpenseCreateInput = {
  date: string;
  categoryId: string;
  description: string;
  amount: number;
  recurring: boolean;
  paid?: boolean;
  type: 'simple' | 'card';
  cardId?: string | null;
  accountId?: string | null;
  recurrenceRule?: string | null;
};

export type ExpenseUpdateInput = {
  date?: string;
  categoryId?: string;
  description?: string;
  amount?: number;
  recurring?: boolean;
  type?: 'simple' | 'card';
  cardId?: string | null;
  accountId?: string | null;
  recurrenceRule?: string | null;
};

export type ExpenseListFilter = { yearMonth?: string };
export type ExpenseMarkPaidInput = { id: string; paid: boolean };

export type SettingsUpdateInput = {
  spendingLimit?: number;
  income?: number;
  dueAlertDays?: number;
};

export type MonthSummaryGetInput = { yearMonth: string };

export type CardStatementInput = { cardId: string; yearMonth: string };
export type CardPayInvoiceInput = { cardId: string; yearMonth: string; accountId: string };
export type CardUnpayInvoiceInput = { cardId: string; yearMonth: string };

export type DashboardLastSixMonthsInput = { asOf?: string };
export type DashboardCategoriesByMonthInput = { yearMonth: string };

/** Typed surface exposed as window.syscongApi (via preload). */
export interface SyscongApi {
  auth: {
    login(input: AuthLoginInput): Promise<IpcResult<AuthLoginData>>;
    logout(): Promise<IpcResult<{ ok: true }>>;
  };
  categories: {
    list(): Promise<IpcResult<Category[]>>;
    create(input: CategoryCreateInput): Promise<IpcResult<Category>>;
    update(id: string, input: CategoryUpdateInput): Promise<IpcResult<Category>>;
    delete(id: string): Promise<IpcResult<void>>;
  };
  accounts: {
    list(): Promise<IpcResult<Account[]>>;
    create(input: AccountCreateInput): Promise<IpcResult<Account>>;
    update(id: string, input: AccountUpdateInput): Promise<IpcResult<Account>>;
    delete(id: string): Promise<IpcResult<void>>;
    getLedger(accountId: string): Promise<IpcResult<LedgerEntry[]>>;
  };
  cards: {
    list(): Promise<IpcResult<Card[]>>;
    create(input: CardCreateInput): Promise<IpcResult<Card>>;
    update(id: string, input: CardUpdateInput): Promise<IpcResult<Card>>;
    delete(id: string): Promise<IpcResult<void>>;
    getStatement(input: CardStatementInput): Promise<IpcResult<CardStatement>>;
    payInvoice(input: CardPayInvoiceInput): Promise<IpcResult<CardInvoice>>;
    unpayInvoice(input: CardUnpayInvoiceInput): Promise<IpcResult<CardInvoice | void>>;
  };
  expenses: {
    list(filter?: ExpenseListFilter): Promise<IpcResult<Expense[]>>;
    create(input: ExpenseCreateInput): Promise<IpcResult<Expense>>;
    update(id: string, input: ExpenseUpdateInput): Promise<IpcResult<Expense>>;
    delete(id: string): Promise<IpcResult<void>>;
    markPaid(input: ExpenseMarkPaidInput): Promise<IpcResult<Expense>>;
  };
  settings: {
    get(): Promise<IpcResult<Settings>>;
    update(input: SettingsUpdateInput): Promise<IpcResult<Settings>>;
  };
  monthSummary: {
    get(input: MonthSummaryGetInput): Promise<IpcResult<MonthSummary>>;
  };
  dashboard: {
    lastSixMonths(input?: DashboardLastSixMonthsInput): Promise<IpcResult<DashboardMonthTotal[]>>;
    categoriesByMonth(
      input: DashboardCategoriesByMonthInput,
    ): Promise<IpcResult<DashboardCategoryTotal[]>>;
  };
}

/** IPC channel name constants (main ↔ preload). */
export const IpcChannels = {
  auth: {
    login: 'auth.login',
    logout: 'auth.logout',
  },
  categories: {
    list: 'categories.list',
    create: 'categories.create',
    update: 'categories.update',
    delete: 'categories.delete',
  },
  accounts: {
    list: 'accounts.list',
    create: 'accounts.create',
    update: 'accounts.update',
    delete: 'accounts.delete',
    getLedger: 'accounts.getLedger',
  },
  cards: {
    list: 'cards.list',
    create: 'cards.create',
    update: 'cards.update',
    delete: 'cards.delete',
    getStatement: 'cards.getStatement',
    payInvoice: 'cards.payInvoice',
    unpayInvoice: 'cards.unpayInvoice',
  },
  expenses: {
    list: 'expenses.list',
    create: 'expenses.create',
    update: 'expenses.update',
    delete: 'expenses.delete',
    markPaid: 'expenses.markPaid',
  },
  settings: {
    get: 'settings.get',
    update: 'settings.update',
  },
  monthSummary: {
    get: 'monthSummary.get',
  },
  dashboard: {
    lastSixMonths: 'dashboard.lastSixMonths',
    categoriesByMonth: 'dashboard.categoriesByMonth',
  },
} as const;
