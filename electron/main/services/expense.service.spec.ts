import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { AccountService } from './account.service';
import { CardService } from './card.service';
import { CategoryService } from './category.service';
import { DomainError } from '../domain/errors';
import { ExpenseService } from './expense.service';

describe('ExpenseService CRUD', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let accounts: AccountService;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let categoryId: string;
  let accountId: string;
  let cardId: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-exp-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    accounts = new AccountService(gateway);
    cards = new CardService(gateway, accounts);
    categories = new CategoryService(gateway);
    expenses = new ExpenseService(gateway, accounts, cards);

    categoryId = categories.create({ name: 'Moradia' }).id;
    accountId = accounts.create({ name: 'Corrente', balance: 500 }).id;
    cardId = cards.create({
      name: 'Nubank',
      invoiceLimit: 2000,
      dueDay: 10,
      closingDay: 3,
    }).id;
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('rejects card expense without cardId', () => {
    expect(() =>
      expenses.create({
        date: '2026-07-01',
        categoryId,
        description: 'Compra',
        amount: 50,
        recurring: false,
        type: 'card',
      }),
    ).toThrow(/cardId/i);
  });

  it('rejects simple expense that includes cardId', () => {
    expect(() =>
      expenses.create({
        date: '2026-07-01',
        categoryId,
        description: 'Aluguel',
        amount: 100,
        recurring: false,
        type: 'simple',
        cardId,
      }),
    ).toThrow(/cardId/i);
  });

  it('rejects amount less than or equal to zero', () => {
    expect(() =>
      expenses.create({
        date: '2026-07-01',
        categoryId,
        description: 'Zero',
        amount: 0,
        recurring: false,
        type: 'simple',
      }),
    ).toThrow(/amount/i);

    expect(() =>
      expenses.create({
        date: '2026-07-01',
        categoryId,
        description: 'Negativo',
        amount: -10,
        recurring: false,
        type: 'simple',
      }),
    ).toThrow(/amount/i);
  });

  it('creates paid simple expense with accountId writing ledger out and debiting balance', () => {
    const created = expenses.create({
      date: '2026-07-15',
      categoryId,
      description: 'Internet',
      amount: 100,
      recurring: false,
      paid: true,
      type: 'simple',
      accountId,
    });

    expect(created.paid).toBe(true);
    expect(accounts.getById(accountId)!.balance).toBe(400);

    const ledger = accounts.getLedger(accountId);
    const outs = ledger.filter((e) => e.expenseId === created.id && e.direction === 'out');
    expect(outs).toHaveLength(1);
    expect(outs[0].amount).toBe(100);
  });

  it('deletes paid simple expense reversing ledger and restoring balance', () => {
    const created = expenses.create({
      date: '2026-07-15',
      categoryId,
      description: 'Internet',
      amount: 80,
      recurring: false,
      paid: true,
      type: 'simple',
      accountId,
    });
    expect(accounts.getById(accountId)!.balance).toBe(420);

    expenses.delete(created.id);

    expect(expenses.list()).toHaveLength(0);
    expect(accounts.getById(accountId)!.balance).toBe(500);
    expect(accounts.getLedger(accountId).filter((e) => e.expenseId === created.id)).toHaveLength(0);
  });

  it('creates card expense requiring cardId and recalculates spentAmount', () => {
    const created = expenses.create({
      date: '2026-07-20',
      categoryId,
      description: 'Mercado',
      amount: 150,
      recurring: false,
      type: 'card',
      cardId,
    });

    expect(created.type).toBe('card');
    expect(created.cardId).toBe(cardId);
    expect(created.accountId).toBeNull();
    expect(cards.getById(cardId)!.spentAmount).toBe(150);
  });

  it('updates expense description and amount and persists', () => {
    const created = expenses.create({
      date: '2026-07-01',
      categoryId,
      description: 'Antes',
      amount: 40,
      recurring: false,
      type: 'simple',
      accountId,
    });

    const updated = expenses.update(created.id, {
      description: 'Depois',
      amount: 55,
    });
    expect(updated.description).toBe('Depois');
    expect(updated.amount).toBe(55);
    expect(expenses.getById(created.id)).toEqual(updated);
  });

  it('rejects nonexistent categoryId, cardId, and accountId on create', () => {
    const missing = '00000000-0000-4000-8000-000000000099';

    try {
      expenses.create({
        date: '2026-07-01',
        categoryId: missing,
        description: 'Sem categoria',
        amount: 10,
        recurring: false,
        type: 'simple',
      });
      expect.fail('expected category validation');
    } catch (err) {
      expect(err).toBeInstanceOf(DomainError);
      expect((err as DomainError).code).toBe('VALIDATION_CATEGORY');
      expect((err as DomainError).message).toMatch(/category/i);
    }

    try {
      expenses.create({
        date: '2026-07-01',
        categoryId,
        description: 'Sem cartão',
        amount: 10,
        recurring: false,
        type: 'card',
        cardId: missing,
      });
      expect.fail('expected card validation');
    } catch (err) {
      expect(err).toBeInstanceOf(DomainError);
      expect((err as DomainError).code).toBe('VALIDATION_CARD');
      expect((err as DomainError).message).toMatch(/card/i);
    }

    try {
      expenses.create({
        date: '2026-07-01',
        categoryId,
        description: 'Sem conta',
        amount: 10,
        recurring: false,
        paid: true,
        type: 'simple',
        accountId: missing,
      });
      expect.fail('expected account validation');
    } catch (err) {
      expect(err).toBeInstanceOf(DomainError);
      expect((err as DomainError).code).toBe('VALIDATION_ACCOUNT');
      expect((err as DomainError).message).toMatch(/account/i);
    }
  });
});

describe('ExpenseService markPaid', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let accounts: AccountService;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let categoryId: string;
  let accountId: string;
  let cardId: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-exp-pay-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    accounts = new AccountService(gateway);
    cards = new CardService(gateway, accounts);
    categories = new CategoryService(gateway);
    expenses = new ExpenseService(gateway, accounts, cards);

    categoryId = categories.create({ name: 'Moradia' }).id;
    accountId = accounts.create({ name: 'Corrente', balance: 500 }).id;
    cardId = cards.create({
      name: 'Nubank',
      invoiceLimit: 2000,
      dueDay: 10,
      closingDay: 3,
    }).id;
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('pays simple expense debiting balance and writing ledger out', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Luz',
      amount: 120,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId,
    });

    const paid = expenses.markPaid({ id: created.id, paid: true });
    expect(paid.paid).toBe(true);
    expect(accounts.getById(accountId)!.balance).toBe(380);
    const outs = accounts.getLedger(accountId).filter((e) => e.expenseId === created.id);
    expect(outs).toHaveLength(1);
    expect(outs[0].direction).toBe('out');
    expect(outs[0].amount).toBe(120);
  });

  it('unpays simple expense reversing ledger and restoring balance', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Luz',
      amount: 120,
      recurring: false,
      paid: true,
      type: 'simple',
      accountId,
    });
    expect(accounts.getById(accountId)!.balance).toBe(380);

    const unpaid = expenses.markPaid({ id: created.id, paid: false });
    expect(unpaid.paid).toBe(false);
    expect(accounts.getById(accountId)!.balance).toBe(500);
    expect(accounts.getLedger(accountId).filter((e) => e.expenseId === created.id)).toHaveLength(0);
  });

  it('is idempotent: paying already-paid does not duplicate ledger', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Luz',
      amount: 50,
      recurring: false,
      paid: true,
      type: 'simple',
      accountId,
    });

    expenses.markPaid({ id: created.id, paid: true });
    expenses.markPaid({ id: created.id, paid: true });

    expect(accounts.getById(accountId)!.balance).toBe(450);
    expect(accounts.getLedger(accountId).filter((e) => e.expenseId === created.id)).toHaveLength(1);
  });

  it('is a no-op: marking already-unpaid as unpaid does not reverse ledger', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Água',
      amount: 70,
      recurring: false,
      paid: false,
      type: 'simple',
      accountId,
    });
    const balanceBefore = accounts.getById(accountId)!.balance;
    const ledgerBefore = accounts.getLedger(accountId);

    const result = expenses.markPaid({ id: created.id, paid: false });
    expect(result.paid).toBe(false);
    expect(accounts.getById(accountId)!.balance).toBe(balanceBefore);
    expect(accounts.getLedger(accountId)).toEqual(ledgerBefore);
    expect(accounts.getLedger(accountId).filter((e) => e.expenseId === created.id)).toHaveLength(0);
  });

  it('pays simple without accountId setting paid without ledger', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Dinheiro',
      amount: 30,
      recurring: false,
      paid: false,
      type: 'simple',
    });

    const paid = expenses.markPaid({ id: created.id, paid: true });
    expect(paid.paid).toBe(true);
    expect(accounts.getById(accountId)!.balance).toBe(500);
    expect(accounts.getLedger(accountId).filter((e) => e.expenseId === created.id)).toHaveLength(0);
  });

  it('rejects markPaid on card with EXPENSE_CARD_MARK_PAID_FORBIDDEN', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Compra',
      amount: 40,
      recurring: false,
      type: 'card',
      cardId,
    });

    try {
      expenses.markPaid({ id: created.id, paid: true });
      expect.fail('expected markPaid to throw');
    } catch (err) {
      expect(err).toBeInstanceOf(DomainError);
      expect((err as DomainError).code).toBe('EXPENSE_CARD_MARK_PAID_FORBIDDEN');
      expect((err as DomainError).message).toMatch(/cartão|fatura/i);
    }
  });
});

describe('ExpenseService recurrence', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let accounts: AccountService;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let categoryId: string;
  let accountId: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-exp-rec-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    accounts = new AccountService(gateway);
    cards = new CardService(gateway, accounts);
    categories = new CategoryService(gateway);
    expenses = new ExpenseService(gateway, accounts, cards);

    categoryId = categories.create({ name: 'Moradia' }).id;
    accountId = accounts.create({ name: 'Corrente', balance: 500 }).id;
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('materializes one occurrence on first list and does not duplicate on second', () => {
    const template = expenses.create({
      date: '2026-01-15',
      categoryId,
      description: 'Aluguel',
      amount: 1500,
      recurring: true,
      type: 'simple',
      accountId,
    });

    const first = expenses.list({ yearMonth: '2026-07' });
    expect(first).toHaveLength(1);
    expect(first[0].parentExpenseId).toBe(template.id);
    expect(first[0].recurring).toBe(false);
    expect(first[0].date).toBe('2026-07-15');

    const second = expenses.list({ yearMonth: '2026-07' });
    expect(second).toHaveLength(1);
    expect(second[0].id).toBe(first[0].id);
  });

  it('clamps day 31 to last valid day of short months', () => {
    expenses.create({
      date: '2026-01-31',
      categoryId,
      description: 'Salário-dia',
      amount: 10,
      recurring: true,
      type: 'simple',
    });

    const feb = expenses.list({ yearMonth: '2026-02' });
    expect(feb).toHaveLength(1);
    expect(feb[0].date).toBe('2026-02-28');

    const apr = expenses.list({ yearMonth: '2026-04' });
    expect(apr).toHaveLength(1);
    expect(apr[0].date).toBe('2026-04-30');
  });

  it('only materializes the requested yearMonth, not other months', () => {
    const template = expenses.create({
      date: '2026-01-10',
      categoryId,
      description: 'Streaming',
      amount: 40,
      recurring: true,
      type: 'simple',
    });

    expenses.list({ yearMonth: '2026-07' });

    const all = expenses.list();
    const occurrences = all.filter((e) => e.parentExpenseId === template.id);
    expect(occurrences).toHaveLength(1);
    expect(occurrences[0].date.startsWith('2026-07')).toBe(true);

    const augustBefore = all.filter(
      (e) => e.parentExpenseId === template.id && e.date.startsWith('2026-08'),
    );
    expect(augustBefore).toHaveLength(0);
  });

  it('preserves type and links on materialized occurrence', () => {
    const cardId = cards.create({
      name: 'Visa',
      invoiceLimit: 1000,
      dueDay: 5,
      closingDay: 28,
    }).id;

    const template = expenses.create({
      date: '2026-03-12',
      categoryId,
      description: 'Assinatura card',
      amount: 55,
      recurring: true,
      type: 'card',
      cardId,
    });

    const listed = expenses.list({ yearMonth: '2026-08' });
    expect(listed).toHaveLength(1);
    expect(listed[0].type).toBe('card');
    expect(listed[0].cardId).toBe(cardId);
    expect(listed[0].categoryId).toBe(categoryId);
    expect(listed[0].parentExpenseId).toBe(template.id);
  });
});
