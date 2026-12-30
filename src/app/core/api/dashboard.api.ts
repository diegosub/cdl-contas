import { Injectable } from '@angular/core';
import type {
  DashboardCategoriesByMonthInput,
  DashboardExpensesByCategoryInput,
  DashboardLastSixMonthsInput,
} from '../../../../shared/ipc/contracts';
import type {
  DashboardCategoryExpense,
  DashboardCategoryTotal,
  DashboardMonthTotal,
} from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  lastSixMonths(
    input?: DashboardLastSixMonthsInput,
  ): Promise<IpcResult<DashboardMonthTotal[]>> {
    return window.scongApi.dashboard.lastSixMonths(input);
  }

  categoriesByMonth(
    input: DashboardCategoriesByMonthInput,
  ): Promise<IpcResult<DashboardCategoryTotal[]>> {
    return window.scongApi.dashboard.categoriesByMonth(input);
  }

  expensesByCategory(
    input: DashboardExpensesByCategoryInput,
  ): Promise<IpcResult<DashboardCategoryExpense[]>> {
    return window.scongApi.dashboard.expensesByCategory(input);
  }
}
