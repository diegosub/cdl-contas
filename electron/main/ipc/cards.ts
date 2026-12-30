import { ipcMain } from 'electron';
import type {
  CardCreateInput,
  CardImportInvoiceInput,
  CardPayInvoiceInput,
  CardReorderExpensesInput,
  CardStatementInput,
  CardUnpayInvoiceInput,
  CardUpdateInput,
} from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import { DomainError } from '../domain/errors';
import type { AuthService } from '../services/auth.service';
import type { CardService } from '../services/card.service';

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
  return fail(fallbackCode, message);
}

export function registerCardsIpc(auth: AuthService, cards: CardService): void {
  ipcMain.handle(IpcChannels.cards.list, () => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.list());
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao listar cartões');
    }
  });

  ipcMain.handle(IpcChannels.cards.create, (_event, input: CardCreateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.create(input));
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao criar cartão');
    }
  });

  ipcMain.handle(IpcChannels.cards.update, (_event, id: string, input: CardUpdateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.update(id, input));
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao atualizar cartão');
    }
  });

  ipcMain.handle(IpcChannels.cards.delete, (_event, id: string) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      cards.delete(id);
      return ok(undefined);
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao excluir cartão');
    }
  });

  ipcMain.handle(IpcChannels.cards.getStatement, (_event, input: CardStatementInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.getStatement(input));
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao obter extrato');
    }
  });

  ipcMain.handle(IpcChannels.cards.payInvoice, (_event, input: CardPayInvoiceInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.payInvoice(input));
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao pagar fatura');
    }
  });

  ipcMain.handle(IpcChannels.cards.unpayInvoice, (_event, input: CardUnpayInvoiceInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.unpayInvoice(input));
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao desmarcar fatura');
    }
  });

  ipcMain.handle(IpcChannels.cards.reorderExpenses, (_event, input: CardReorderExpensesInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.reorderExpenses(input));
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao reordenar despesas');
    }
  });

  ipcMain.handle(IpcChannels.cards.importInvoicePreview, (_event, input: CardImportInvoiceInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.importInvoicePreview(input));
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha na prévia da importação');
    }
  });

  ipcMain.handle(IpcChannels.cards.importInvoiceCommit, (_event, input: CardImportInvoiceInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(cards.importInvoiceCommit(input));
    } catch (err) {
      return toFail(err, 'CARDS_ERROR', 'Falha ao importar fatura');
    }
  });
}
