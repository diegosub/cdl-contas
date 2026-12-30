import { Injectable } from '@angular/core';
import type {
  ExpenseCreateInput,
  ExpenseListFilter,
  ExpenseMarkPaidInput,
  ExpenseUpdateInput,
} from '../../../../shared/ipc/contracts';
import type { Expense } from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class ExpensesApi {
  list(filter?: ExpenseListFilter): Promise<IpcResult<Expense[]>> {
    return window.scongApi.expenses.list(filter);
  }

  create(input: ExpenseCreateInput): Promise<IpcResult<Expense>> {
    return window.scongApi.expenses.create(input);
  }

  update(id: string, input: ExpenseUpdateInput): Promise<IpcResult<Expense>> {
    return window.scongApi.expenses.update(id, input);
  }

  delete(id: string): Promise<IpcResult<void>> {
    return window.scongApi.expenses.delete(id);
  }

  markPaid(input: ExpenseMarkPaidInput): Promise<IpcResult<Expense>> {
    return window.scongApi.expenses.markPaid(input);
  }
}
