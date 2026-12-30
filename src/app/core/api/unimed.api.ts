import { Injectable } from '@angular/core';
import type { UnimedReceiptReport } from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class UnimedApi {
  ensure(): Promise<IpcResult<UnimedReceiptReport>> {
    return window.scongApi.unimed.ensure();
  }

  list(): Promise<IpcResult<UnimedReceiptReport[]>> {
    return window.scongApi.unimed.list();
  }

  inform(id: string): Promise<IpcResult<UnimedReceiptReport>> {
    return window.scongApi.unimed.inform({ id });
  }

  undo(id: string): Promise<IpcResult<UnimedReceiptReport>> {
    return window.scongApi.unimed.undo({ id });
  }
}
