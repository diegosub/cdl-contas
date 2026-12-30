import type {
  Card,
  CardInvoice,
  CardStatement,
  Category,
  DashboardCategoryExpense,
  DashboardCategoryTotal,
  DashboardMonthTotal,
  Expense,
  InvoiceImportPreview,
  MonthSummary,
  Settings,
  UnimedReceiptReport,
} from '../models';
import type { IpcResult } from './result';

export type AuthLoginInput = { username: string; password: string };
export type AuthLoginData = { ok: boolean };

export type CategoryCreateInput = { name: string; color?: string | null };
export type CategoryUpdateInput = { name?: string; color?: string | null };

export type CardCreateInput = {
  name: string;
  invoiceLimit: number;
  dueDay: number;
  closingDay: number;
  color?: string | null;
};
export type CardUpdateInput = {
  name?: string;
  invoiceLimit?: number;
  dueDay?: number;
  closingDay?: number;
  color?: string | null;
};

export type ExpenseCreateInput = {
  date?: string;
  yearMonth?: string;
  categoryId: string;
  description: string;
  amount: number;
  recurring: boolean;
  paid?: boolean;
  type: 'simple' | 'card';
  cardId?: string | null;
  recurrenceRule?: string | null;
  rowColor?: string | null;
};

export type ExpenseUpdateInput = {
  date?: string;
  categoryId?: string;
  description?: string;
  amount?: number;
  recurring?: boolean;
  type?: 'simple' | 'card';
  cardId?: string | null;
  recurrenceRule?: string | null;
  rowColor?: string | null;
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
export type CardPayInvoiceInput = { cardId: string; yearMonth: string };
export type CardUnpayInvoiceInput = { cardId: string; yearMonth: string };
export type CardReorderExpensesInput = { cardId: string; yearMonth: string; expenseIds: string[] };

export type CardImportInvoiceInput = { cardId: string; yearMonth: string; csvText: string };

export type DashboardLastSixMonthsInput = { asOf?: string };
export type DashboardCategoriesByMonthInput = { yearMonth: string };
export type DashboardExpensesByCategoryInput = { yearMonth: string; categoryId: string };

export type BackupStatus = {
  backupFolderPath: string | null;
  lastBackupAt: string | null;
};

export type BackupCreateResult = {
  fileName: string;
  filePath: string;
};

export type BackupChooseFolderResult =
  | { canceled: true }
  | { canceled: false; status: BackupStatus };

export type BackupChooseRestoreFileResult =
  | { canceled: true }
  | { canceled: false; filePath: string };

export type BackupRestoreInput = { filePath: string };

export type UnimedInformInput = { id: string };
export type UnimedUndoInput = { id: string };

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
  cards: {
    list(): Promise<IpcResult<Card[]>>;
    create(input: CardCreateInput): Promise<IpcResult<Card>>;
    update(id: string, input: CardUpdateInput): Promise<IpcResult<Card>>;
    delete(id: string): Promise<IpcResult<void>>;
    getStatement(input: CardStatementInput): Promise<IpcResult<CardStatement>>;
    payInvoice(input: CardPayInvoiceInput): Promise<IpcResult<CardInvoice>>;
    unpayInvoice(input: CardUnpayInvoiceInput): Promise<IpcResult<CardInvoice | void>>;
    reorderExpenses(input: CardReorderExpensesInput): Promise<IpcResult<CardStatement>>;
    importInvoicePreview(input: CardImportInvoiceInput): Promise<IpcResult<InvoiceImportPreview>>;
    importInvoiceCommit(input: CardImportInvoiceInput): Promise<IpcResult<CardStatement>>;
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
    expensesByCategory(
      input: DashboardExpensesByCategoryInput,
    ): Promise<IpcResult<DashboardCategoryExpense[]>>;
  };
  backup: {
    getStatus(): Promise<IpcResult<BackupStatus>>;
    chooseFolder(): Promise<IpcResult<BackupChooseFolderResult>>;
    createBackup(): Promise<IpcResult<BackupCreateResult>>;
    chooseRestoreFile(): Promise<IpcResult<BackupChooseRestoreFileResult>>;
    executeRestore(input: BackupRestoreInput): Promise<IpcResult<{ ok: true }>>;
    openBackupFolder(): Promise<IpcResult<{ ok: true }>>;
  };
  unimed: {
    ensure(): Promise<IpcResult<UnimedReceiptReport>>;
    list(): Promise<IpcResult<UnimedReceiptReport[]>>;
    inform(input: UnimedInformInput): Promise<IpcResult<UnimedReceiptReport>>;
    undo(input: UnimedUndoInput): Promise<IpcResult<UnimedReceiptReport>>;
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
  cards: {
    list: 'cards.list',
    create: 'cards.create',
    update: 'cards.update',
    delete: 'cards.delete',
    getStatement: 'cards.getStatement',
    payInvoice: 'cards.payInvoice',
    unpayInvoice: 'cards.unpayInvoice',
    reorderExpenses: 'cards.reorderExpenses',
    importInvoicePreview: 'cards.importInvoicePreview',
    importInvoiceCommit: 'cards.importInvoiceCommit',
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
    expensesByCategory: 'dashboard.expensesByCategory',
  },
  backup: {
    getStatus: 'backup.getStatus',
    chooseFolder: 'backup.chooseFolder',
    createBackup: 'backup.createBackup',
    chooseRestoreFile: 'backup.chooseRestoreFile',
    executeRestore: 'backup.executeRestore',
    openBackupFolder: 'backup.openBackupFolder',
  },
  unimed: {
    ensure: 'unimed.ensure',
    list: 'unimed.list',
    inform: 'unimed.inform',
    undo: 'unimed.undo',
  },
} as const;
