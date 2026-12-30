import { ipcMain } from 'electron';
import type {
  ExpenseCreateInput,
  ExpenseListFilter,
  ExpenseMarkPaidInput,
  ExpenseUpdateInput,
} from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import { DomainError } from '../domain/errors';
import type { AuthService } from '../services/auth.service';
import type { ExpenseService } from '../services/expense.service';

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

export function registerExpensesIpc(auth: AuthService, expenses: ExpenseService): void {
  ipcMain.handle(IpcChannels.expenses.list, (_event, filter?: ExpenseListFilter) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(expenses.list(filter));
    } catch (err) {
      return toFail(err, 'EXPENSES_ERROR', 'Falha ao listar despesas');
    }
  });

  ipcMain.handle(IpcChannels.expenses.create, (_event, input: ExpenseCreateInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(expenses.create(input));
    } catch (err) {
      return toFail(err, 'EXPENSES_ERROR', 'Falha ao criar despesa');
    }
  });

  ipcMain.handle(
    IpcChannels.expenses.update,
    (_event, id: string, input: ExpenseUpdateInput) => {
      const denied = requireAuth(auth);
      if (denied) return fail('AUTH_REQUIRED', denied);
      try {
        return ok(expenses.update(id, input));
      } catch (err) {
        return toFail(err, 'EXPENSES_ERROR', 'Falha ao atualizar despesa');
      }
    },
  );

  ipcMain.handle(IpcChannels.expenses.delete, (_event, id: string) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      expenses.delete(id);
      return ok(undefined);
    } catch (err) {
      return toFail(err, 'EXPENSES_ERROR', 'Falha ao excluir despesa');
    }
  });

  ipcMain.handle(IpcChannels.expenses.markPaid, (_event, input: ExpenseMarkPaidInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(expenses.markPaid(input));
    } catch (err) {
      return toFail(err, 'EXPENSES_ERROR', 'Falha ao marcar despesa como paga');
    }
  });
}
