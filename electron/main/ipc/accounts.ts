import { ipcMain } from 'electron';
import type {
  AccountCreateInput,
  AccountUpdateInput,
} from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import type { AccountService } from '../services/account.service';
import type { AuthService } from '../services/auth.service';

function requireAuth(auth: AuthService): string | null {
  if (!auth.isAuthenticated()) {
    return 'Authentication required';
  }
  return null;
}

export function registerAccountsIpc(auth: AuthService, accounts: AccountService): void {
  ipcMain.handle(IpcChannels.accounts.list, () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(accounts.list());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'List accounts failed';
      return fail('ACCOUNTS_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.accounts.create, (_event, input: AccountCreateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(accounts.create(input));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Create account failed';
      return fail('ACCOUNTS_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.accounts.update, (_event, id: string, input: AccountUpdateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(accounts.update(id, input));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Update account failed';
      return fail('ACCOUNTS_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.accounts.delete, (_event, id: string) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      accounts.delete(id);
      return ok(undefined);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Delete account failed';
      return fail('ACCOUNTS_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.accounts.getLedger, (_event, accountId: string) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(accounts.getLedger(accountId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Get ledger failed';
      return fail('ACCOUNTS_ERROR', message);
    }
  });
}
