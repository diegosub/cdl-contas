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

  reorderExpenses(input: CardReorderExpensesInput): Promise<IpcResult<CardStatement>> {
    return window.syscongApi.cards.reorderExpenses(input);
  }

  importInvoicePreview(input: CardImportInvoiceInput): Promise<IpcResult<InvoiceImportPreview>> {
    return window.syscongApi.cards.importInvoicePreview(input);
  }

  importInvoiceCommit(input: CardImportInvoiceInput): Promise<IpcResult<CardStatement>> {
    return window.syscongApi.cards.importInvoiceCommit(input);
  }
}
