import { Injectable } from '@angular/core';
import type { MonthSummaryGetInput } from '../../../../shared/ipc/contracts';
import type { MonthSummary } from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class MonthSummaryApi {
  get(input: MonthSummaryGetInput): Promise<IpcResult<MonthSummary>> {
    return window.syscongApi.monthSummary.get(input);
  }
}
