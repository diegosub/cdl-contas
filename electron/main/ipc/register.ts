import { IpcChannels } from '../../../shared/ipc/contracts';
import type { AuthService } from '../services/auth.service';
import type { CardService } from '../services/card.service';
import type { CategoryService } from '../services/category.service';
import type { DashboardService } from '../services/dashboard.service';
import type { ExpenseService } from '../services/expense.service';
import type { MonthSummaryService } from '../services/month-summary.service';
import type { SettingsService } from '../services/settings.service';
import type { UnimedReceiptService } from '../services/unimed-receipt.service';
import type { BackupService } from '../backup/backup.service';
import { registerAuthIpc } from './auth';
import { registerBackupIpc } from './backup';
import { registerCardsIpc } from './cards';
import { registerCategoriesIpc } from './categories';
import { registerDashboardIpc } from './dashboard';
import { registerExpensesIpc } from './expenses';
import { registerMonthSummaryIpc } from './month-summary';
import { registerSettingsIpc } from './settings';
import { registerUnimedIpc } from './unimed';

const PUBLIC_CHANNELS = new Set<string>([IpcChannels.auth.login]);

export type IpcDeps = {
  auth: AuthService;
  categories: CategoryService;
  cards: CardService;
  expenses: ExpenseService;
  settings: SettingsService;
  monthSummary: MonthSummaryService;
  dashboard: DashboardService;
  backup: BackupService;
  unimed: UnimedReceiptService;
};

/** Reject mutating/authenticated IPC when session is missing (except auth.login). */
export function registerIpcHandlers(deps: IpcDeps): void {
  registerAuthIpc(deps.auth);
  registerCategoriesIpc(deps.auth, deps.categories);
  registerCardsIpc(deps.auth, deps.cards);
  registerExpensesIpc(deps.auth, deps.expenses);
  registerSettingsIpc(deps.auth, deps.settings);
  registerMonthSummaryIpc(deps.auth, deps.monthSummary);
  registerDashboardIpc(deps.auth, deps.dashboard);
  registerBackupIpc(deps.auth, deps.backup);
  registerUnimedIpc(deps.auth, deps.unimed);
}

export function isPublicChannel(channel: string): boolean {
  return PUBLIC_CHANNELS.has(channel);
}
