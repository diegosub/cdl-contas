import { ipcMain } from 'electron';
import type { CardCreateInput, CardUpdateInput } from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import type { AuthService } from '../services/auth.service';
import type { CardService } from '../services/card.service';

function requireAuth(auth: AuthService): string | null {
  if (!auth.isAuthenticated()) {
    return 'Authentication required';
  }
  return null;
}

export function registerCardsIpc(auth: AuthService, cards: CardService): void {
  ipcMain.handle(IpcChannels.cards.list, () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.list());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'List cards failed';
      return fail('CARDS_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.cards.create, (_event, input: CardCreateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.create(input));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Create card failed';
      return fail('CARDS_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.cards.update, (_event, id: string, input: CardUpdateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.update(id, input));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Update card failed';
      return fail('CARDS_ERROR', message);
    }
  });

  ipcMain.handle(IpcChannels.cards.delete, (_event, id: string) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      cards.delete(id);
      return ok(undefined);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Delete card failed';
      return fail('CARDS_ERROR', message);
    }
  });
}
