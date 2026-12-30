import { ipcMain } from 'electron';
import type {
  DashboardCategoriesByMonthInput,
  DashboardExpensesByCategoryInput,
  DashboardLastSixMonthsInput,
} from '../../../shared/ipc/contracts';
import { IpcChannels } from '../../../shared/ipc/contracts';
import { fail, ok } from '../../../shared/ipc/result';
import { DomainError } from '../domain/errors';
import type { AuthService } from '../services/auth.service';
import type { DashboardService } from '../services/dashboard.service';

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

function parseAsOf(input?: DashboardLastSixMonthsInput): Date {
  if (!input?.asOf) return new Date();
  const d = new Date(input.asOf);
  if (Number.isNaN(d.getTime())) {
    throw new DomainError('VALIDATION_AS_OF', `Data asOf inválida: ${input.asOf}`);
  }
  return d;
}

export function registerDashboardIpc(auth: AuthService, dashboard: DashboardService): void {
  ipcMain.handle(
    IpcChannels.dashboard.lastSixMonths,
    (_event, input?: DashboardLastSixMonthsInput) => {
      const denied = requireAuth(auth);
      if (denied) return fail('AUTH_REQUIRED', denied);
      try {
        return ok(dashboard.lastSixMonths(parseAsOf(input)));
      } catch (err) {
        return toFail(err, 'DASHBOARD_ERROR', 'Falha ao obter últimos seis meses');
      }
    },
  );

  ipcMain.handle(
    IpcChannels.dashboard.categoriesByMonth,
    (_event, input: DashboardCategoriesByMonthInput) => {
      const denied = requireAuth(auth);
      if (denied) return fail('AUTH_REQUIRED', denied);
      try {
        return ok(dashboard.categoriesByMonth(input.yearMonth));
      } catch (err) {
        return toFail(err, 'DASHBOARD_ERROR', 'Falha ao obter categorias do mês');
      }
    },
  );

  ipcMain.handle(
    IpcChannels.dashboard.expensesByCategory,
    (_event, input: DashboardExpensesByCategoryInput) => {
      const denied = requireAuth(auth);
      if (denied) return fail('AUTH_REQUIRED', denied);
      try {
        return ok(dashboard.expensesByCategory(input.yearMonth, input.categoryId));
      } catch (err) {
        return toFail(err, 'DASHBOARD_ERROR', 'Falha ao obter despesas da categoria');
      }
    },
  );
}
