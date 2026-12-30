import { ipcMain } from 'electron';
import type { SettingsUpdateInput } from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import { DomainError } from '../domain/errors';
import type { AuthService } from '../services/auth.service';
import type { SettingsService } from '../services/settings.service';

function requireAuth(auth: AuthService): string | null {
  if (!auth.isAuthenticated()) {
    return 'Autenticação necessária';
  }
  return null;
}

function toFail(err: unknown, fallbackCode: string, fallbackMessage: string) {
  if (err instanceof DomainError) {
    return fail(err.code, err.message);
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  const code =
    typeof message === 'string' && message.startsWith('VALIDATION_SETTINGS')
      ? 'VALIDATION_SETTINGS'
      : fallbackCode;
  return fail(code, message);
}

export function registerSettingsIpc(auth: AuthService, settings: SettingsService): void {
  ipcMain.handle(IpcChannels.settings.get, () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(settings.get());
    } catch (err) {
      return toFail(err, 'SETTINGS_ERROR', 'Falha ao obter configurações');
    }
  });

  ipcMain.handle(IpcChannels.settings.update, (_event, input: SettingsUpdateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(settings.update(input));
    } catch (err) {
      return toFail(err, 'SETTINGS_ERROR', 'Falha ao atualizar configurações');
    }
  });
}
