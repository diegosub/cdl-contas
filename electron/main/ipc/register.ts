import { ipcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail } from '../../../shared/ipc/result';
import type { AccountService } from '../services/account.service';
import type { AuthService } from '../services/auth.service';
import type { CardService } from '../services/card.service';
import type { CategoryService } from '../services/category.service';
import { registerAccountsIpc } from './accounts';
import { registerAuthIpc } from './auth';
import { registerCardsIpc } from './cards';
import { registerCategoriesIpc } from './categories';

const PUBLIC_CHANNELS = new Set<string>([IpcChannels.auth.login]);

export type IpcDeps = {
  auth: AuthService;
  categories: CategoryService;
  accounts: AccountService;
  cards: CardService;
};

/** Reject mutating/authenticated IPC when session is missing (except auth.login). */
export function registerIpcHandlers(deps: IpcDeps): void {
  registerAuthIpc(deps.auth);
  registerCategoriesIpc(deps.auth, deps.categories);
  registerAccountsIpc(deps.auth, deps.accounts);
  registerCardsIpc(deps.auth, deps.cards);

  // Expenses remain stubs until Phase 3.
  const gated = [
    IpcChannels.expenses.list,
    IpcChannels.expenses.create,
    IpcChannels.expenses.update,
    IpcChannels.expenses.delete,
    IpcChannels.expenses.markPaid,
  ];

  for (const channel of gated) {
    ipcMain.handle(channel, () => {
      if (!deps.auth.isAuthenticated()) {
        return fail('AUTH_REQUIRED', 'Authentication required');
      }
      return fail('NOT_IMPLEMENTED', `Handler not implemented: ${channel}`);
    });
  }
}

export function isPublicChannel(channel: string): boolean {
  return PUBLIC_CHANNELS.has(channel);
}
