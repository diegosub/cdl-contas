import { ipcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail } from '../../../shared/ipc/result';
import type { AuthService } from '../services/auth.service';
import { registerAuthIpc } from './auth';

const PUBLIC_CHANNELS = new Set<string>([IpcChannels.auth.login]);

export type IpcDeps = {
  auth: AuthService;
};

/** Reject mutating/authenticated IPC when session is missing (except auth.login). */
export function registerIpcHandlers(deps: IpcDeps): void {
  registerAuthIpc(deps.auth);

  // Session gate: wrap future domain handlers via requireAuth helper.
  // Placeholder stubs reject with AUTH_REQUIRED when unauthenticated;
  // authenticated calls return NOT_IMPLEMENTED until later tasks.
  const gated = [
    IpcChannels.categories.list,
    IpcChannels.categories.create,
    IpcChannels.categories.update,
    IpcChannels.categories.delete,
    IpcChannels.accounts.list,
    IpcChannels.accounts.create,
    IpcChannels.accounts.update,
    IpcChannels.accounts.delete,
    IpcChannels.accounts.getLedger,
    IpcChannels.cards.list,
    IpcChannels.cards.create,
    IpcChannels.cards.update,
    IpcChannels.cards.delete,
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
