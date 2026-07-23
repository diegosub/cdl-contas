import { Injectable } from '@angular/core';
import type {
  AccountCreateInput,
  AccountUpdateInput,
} from '../../../../shared/ipc/contracts';
import type { Account, LedgerEntry } from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class AccountsApi {
  list(): Promise<IpcResult<Account[]>> {
    return window.syscongApi.accounts.list();
  }

  create(input: AccountCreateInput): Promise<IpcResult<Account>> {
    return window.syscongApi.accounts.create(input);
  }

  update(id: string, input: AccountUpdateInput): Promise<IpcResult<Account>> {
    return window.syscongApi.accounts.update(id, input);
  }

  delete(id: string): Promise<IpcResult<void>> {
    return window.syscongApi.accounts.delete(id);
  }

  getLedger(accountId: string): Promise<IpcResult<LedgerEntry[]>> {
    return window.syscongApi.accounts.getLedger(accountId);
  }
}
