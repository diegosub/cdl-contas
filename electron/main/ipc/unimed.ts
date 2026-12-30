import { ipcMain } from 'electron';
import type { UnimedInformInput, UnimedUndoInput } from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import { DomainError } from '../domain/errors';
import type { AuthService } from '../services/auth.service';
import type { UnimedReceiptService } from '../services/unimed-receipt.service';

function requireAuth(auth: AuthService): string | null {
  if (!auth.isAuthenticated()) {
    return 'Autenticação necessária';
  }
  return null;
}

function toFail(err: unknown, fallbackMessage: string) {
  if (err instanceof DomainError) {
    return fail(err.code, err.message);
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  return fail('UNIMED_ERROR', message);
}

export function registerUnimedIpc(auth: AuthService, unimed: UnimedReceiptService): void {
  ipcMain.handle(IpcChannels.unimed.ensure, () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(unimed.ensure());
    } catch (err) {
      return toFail(err, 'Falha ao garantir o informe Unimed do mês');
    }
  });

  ipcMain.handle(IpcChannels.unimed.list, () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(unimed.list());
    } catch (err) {
      return toFail(err, 'Falha ao listar informes Unimed');
    }
  });

  ipcMain.handle(IpcChannels.unimed.inform, (_event, input: UnimedInformInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(unimed.inform(input.id));
    } catch (err) {
      return toFail(err, 'Falha ao marcar o informe Unimed');
    }
  });

  ipcMain.handle(IpcChannels.unimed.undo, (_event, input: UnimedUndoInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(unimed.undo(input.id));
    } catch (err) {
      return toFail(err, 'Falha ao desfazer o informe Unimed');
    }
  });
}
