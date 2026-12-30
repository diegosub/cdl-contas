import { Injectable } from '@angular/core';
import type {
  CardCreateInput,
  CardImportInvoiceInput,
  CardPayInvoiceInput,
  CardReorderExpensesInput,
  CardStatementInput,
  CardUnpayInvoiceInput,
  CardUpdateInput,
} from '../../../../shared/ipc/contracts';
import type { Card, CardInvoice, CardStatement, InvoiceImportPreview } from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class CardsApi {
  list(): Promise<IpcResult<Card[]>> {
    return window.scongApi.cards.list();
  }

  create(input: CardCreateInput): Promise<IpcResult<Card>> {
    return window.scongApi.cards.create(input);
  }

  update(id: string, input: CardUpdateInput): Promise<IpcResult<Card>> {
    return window.scongApi.cards.update(id, input);
  }

  delete(id: string): Promise<IpcResult<void>> {
    return window.scongApi.cards.delete(id);
  }

  getStatement(input: CardStatementInput): Promise<IpcResult<CardStatement>> {
    return window.scongApi.cards.getStatement(input);
  }

  payInvoice(input: CardPayInvoiceInput): Promise<IpcResult<CardInvoice>> {
    return window.scongApi.cards.payInvoice(input);
  }

  unpayInvoice(input: CardUnpayInvoiceInput): Promise<IpcResult<CardInvoice | void>> {
    return window.scongApi.cards.unpayInvoice(input);
  }

  reorderExpenses(input: CardReorderExpensesInput): Promise<IpcResult<CardStatement>> {
    return window.scongApi.cards.reorderExpenses(input);
  }

  importInvoicePreview(input: CardImportInvoiceInput): Promise<IpcResult<InvoiceImportPreview>> {
    return window.scongApi.cards.importInvoicePreview(input);
  }

  importInvoiceCommit(input: CardImportInvoiceInput): Promise<IpcResult<CardStatement>> {
    return window.scongApi.cards.importInvoiceCommit(input);
  }
}
