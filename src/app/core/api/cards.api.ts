import { Injectable } from '@angular/core';
import type {
  CardCreateInput,
  CardPayInvoiceInput,
  CardStatementInput,
  CardUnpayInvoiceInput,
  CardUpdateInput,
} from '../../../../shared/ipc/contracts';
import type { Card, CardInvoice, CardStatement } from '../../../../shared/models';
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

  getStatement(input: CardStatementInput): Promise<IpcResult<CardStatement>> {
    return window.syscongApi.cards.getStatement(input);
  }

  payInvoice(input: CardPayInvoiceInput): Promise<IpcResult<CardInvoice>> {
    return window.syscongApi.cards.payInvoice(input);
  }

  unpayInvoice(input: CardUnpayInvoiceInput): Promise<IpcResult<CardInvoice | void>> {
    return window.syscongApi.cards.unpayInvoice(input);
  }
}
