import { Injectable } from '@angular/core';
import type { CardCreateInput, CardUpdateInput } from '../../../../shared/ipc/contracts';
import type { Card } from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class CardsApi {
  list(): Promise<IpcResult<Card[]>> {
    return window.syscongApi.cards.list();
  }

  create(input: CardCreateInput): Promise<IpcResult<Card>> {
    return window.syscongApi.cards.create(input);
  }

  update(id: string, input: CardUpdateInput): Promise<IpcResult<Card>> {
    return window.syscongApi.cards.update(id, input);
  }

  delete(id: string): Promise<IpcResult<void>> {
    return window.syscongApi.cards.delete(id);
  }
}
