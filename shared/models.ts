/** Domain models shared by Electron main and Angular renderer. */

export interface Category {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Account {
  id: string;
  name: string;
  balance: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LedgerEntry {
  id: string;
  accountId: string;
  expenseId: string | null;
  invoiceId: string | null;
  description: string;
  amount: number;
  entryDate: string;
  direction: 'in' | 'out';
}

export interface Card {
  id: string;
  name: string;
  invoiceLimit: number;
  dueDay: number;
  closingDay: number;
  spentAmount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type ExpenseType = 'simple' | 'card';

export interface Expense {
  id: string;
  date: string;
  categoryId: string;
  description: string;
  amount: number;
  recurring: boolean;
  paid: boolean;
  type: ExpenseType;
  cardId: string | null;
  accountId: string | null;
  recurrenceRule: string | null;
  parentExpenseId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  username: string;
  password: string;
  createdAt: string;
}
