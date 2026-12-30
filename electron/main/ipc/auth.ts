import { ipcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import type { AuthService } from '../services/auth.service';

export function registerAuthIpc(auth: AuthService): void {
  ipcMain.handle(IpcChannels.auth.login, (_event, input: { username: string; password: string }) => {
    try {
      const result = auth.login(input);
      return ok(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha no login';
      return fail('AUTH_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.auth.logout, () => {
    if (!auth.isAuthenticated()) {
      return fail('AUTH_REQUIRED', 'Autenticação necessária');
    }
    try {
      return ok(auth.logout());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha no logout';
      return fail('AUTH_ERROR', message);
    }
  });
}
