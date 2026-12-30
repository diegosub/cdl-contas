import { ipcMain } from 'electron';
import type { MonthSummaryGetInput } from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import { DomainError } from '../domain/errors';
import type { AuthService } from '../services/auth.service';
import type { MonthSummaryService } from '../services/month-summary.service';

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

export function registerMonthSummaryIpc(
  auth: AuthService,
  monthSummary: MonthSummaryService,
): void {
  ipcMain.handle(IpcChannels.monthSummary.get, (_event, input: MonthSummaryGetInput) => {
    const denied = requireAuth(auth);
    if (denied) return fail('AUTH_REQUIRED', denied);
    try {
      return ok(monthSummary.get(input.yearMonth));
    } catch (err) {
      return toFail(err, 'MONTH_SUMMARY_ERROR', 'Falha ao obter resumo do mês');
    }
  });
}
