import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { DomainError } from '../domain/errors';
import { DatabaseGateway } from '../db/database-gateway';
import { AccountService } from './account.service';
import { CardService } from './card.service';
import { CategoryService } from './category.service';

describe('CardService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;
  let accounts: AccountService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-card-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    accounts = new AccountService(gateway);
    cards = new CardService(gateway, accounts);
    categories = new CategoryService(gateway);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  function insertCardExpense(opts: {
    cardId: string;
    categoryId: string;
    amount: number;
    date: string;
  }): void {
    const now = new Date().toISOString();
    gateway
      .getDb()
      .prepare(
        `INSERT INTO expenses
         (id, date, categoryId, description, amount, recurring, paid, type, cardId, accountId,
          recurrenceRule, parentExpenseId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 0, 0, 'card', ?, NULL, NULL, NULL, ?, ?)`,
      )
      .run(uuidv4(), opts.date, opts.categoryId, 'Gasto', opts.amount, opts.cardId, now, now);
  }

  it('creates a card with metadata and spentAmount 0', () => {
    const created = cards.create({
      name: 'Nubank',
      invoiceLimit: 5000,
      dueDay: 15,
      closingDay: 10,
    });
    expect(created.name).toBe('Nubank');
    expect(created.invoiceLimit).toBe(5000);
    expect(created.dueDay).toBe(15);
    expect(created.closingDay).toBe(10);
    expect(created.spentAmount).toBe(0);
    expect(created.deletedAt).toBeNull();
  });

  it('updates card name, limit and cycle days', () => {
    const created = cards.create({
      name: 'Old',
      invoiceLimit: 1000,
      dueDay: 5,
      closingDay: 1,
    });
    const updated = cards.update(created.id, {
      name: 'New',
      invoiceLimit: 2500,
      dueDay: 20,
      closingDay: 15,
    });
    expect(updated.name).toBe('New');
    expect(updated.invoiceLimit).toBe(2500);
    expect(updated.dueDay).toBe(20);
    expect(updated.closingDay).toBe(15);
    expect(cards.getById(created.id)).toEqual(updated);
  });

  it('rejects dueDay and closingDay outside 1–31 on create and update', () => {
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 0, closingDay: 10 }),
    ).toThrow(DomainError);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 32, closingDay: 10 }),
    ).toThrow(/dueDay/i);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 10, closingDay: 0 }),
    ).toThrow(/closingDay/i);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 10, closingDay: 32 }),
    ).toThrow(DomainError);

    const created = cards.create({
      name: 'Ok',
      invoiceLimit: 100,
      dueDay: 10,
      closingDay: 5,
    });
    expect(() => cards.update(created.id, { dueDay: 0 })).toThrow(/dueDay/i);
    expect(() => cards.update(created.id, { closingDay: 31.5 })).toThrow(/closingDay/i);
  });

  it('list omits soft-deleted cards', () => {
    const a = cards.create({ name: 'A', invoiceLimit: 1, dueDay: 5, closingDay: 1 });
    const b = cards.create({ name: 'B', invoiceLimit: 2, dueDay: 5, closingDay: 1 });
    cards.delete(a.id);
    expect(cards.list().map((c) => c.id)).toEqual([b.id]);
  });

  it('soft-delete sets deletedAt and hides from list', () => {
    const created = cards.create({ name: 'Temp', invoiceLimit: 100, dueDay: 20, closingDay: 10 });
    cards.delete(created.id);
    expect(cards.list()).toHaveLength(0);
    const resolved = cards.getById(created.id, { includeDeleted: true });
    expect(resolved!.deletedAt).not.toBeNull();
    expect(resolved!.name).toBe('Temp');
  });

  it('recalculateSpentAmount sums card expenses in the current open cycle', () => {
    const category = categories.create({ name: 'Casa' });
    const card = cards.create({
      name: 'Ciclo',
      invoiceLimit: 3000,
      dueDay: 15,
      closingDay: 10,
    });

    // Fix "today" via recalculate with asOf: 2026-07-15 → open cycle is Aug (Jul 11–Aug 10)
    insertCardExpense({
      cardId: card.id,
      categoryId: category.id,
      amount: 100,
      date: '2026-07-12', // in Aug cycle
    });
    insertCardExpense({
      cardId: card.id,
      categoryId: category.id,
      amount: 50,
      date: '2026-07-05', // in Jul cycle — excluded
    });
    insertCardExpense({
      cardId: card.id,
      categoryId: category.id,
      amount: 25,
      date: '2026-08-10', // last day of Aug cycle
    });

    const spent = cards.recalculateSpentAmount(card.id, new Date(Date.UTC(2026, 6, 15, 12)));
    expect(spent).toBe(125);
    expect(cards.getById(card.id)!.spentAmount).toBe(125);
  });

  describe('statement / payInvoice / unpayInvoice', () => {
    /** closingDay=10, dueDay=15 → Jul cycle purchases Jun 11–Jul 10, due 2026-07-15 */
    const YEAR_MONTH = '2026-07';

    function seedCardAndCategory() {
      const category = categories.create({ name: 'Mercado' });
      const card = cards.create({
        name: 'Nubank',
        invoiceLimit: 5000,
        dueDay: 15,
        closingDay: 10,
      });
      return { category, card };
    }

    it('getStatement lists cycle expenses with total, dueDate and unpaid status', () => {
      const { category, card } = seedCardAndCategory();
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 100,
        date: '2026-06-15', // in Jul window
      });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 40,
        date: '2026-07-10', // last day of Jul window
      });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 999,
        date: '2026-06-10', // previous cycle — excluded
      });

      const statement = cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(statement.cardId).toBe(card.id);
      expect(statement.cardName).toBe('Nubank');
      expect(statement.yearMonth).toBe(YEAR_MONTH);
      expect(statement.dueDate).toBe('2026-07-15');
      expect(statement.invoiceTotal).toBe(140);
      expect(statement.invoicePaid).toBe(false);
      expect(statement.invoice).toBeNull();
      expect(statement.expenses).toHaveLength(2);
      expect(statement.expenses.map((e) => e.amount).sort((a, b) => a - b)).toEqual([40, 100]);
    });

    it('payInvoice marks invoice paid and writes one ledger out', () => {
      const { category, card } = seedCardAndCategory();
      const account = accounts.create({ name: 'Corrente', balance: 500 });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 120,
        date: '2026-06-20',
      });

      const invoice = cards.payInvoice({
        cardId: card.id,
        yearMonth: YEAR_MONTH,
        accountId: account.id,
      });
      expect(invoice.paid).toBe(true);
      expect(invoice.total).toBe(120);
      expect(invoice.accountId).toBe(account.id);
      expect(invoice.paidAt).not.toBeNull();

      const statement = cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(statement.invoicePaid).toBe(true);
      expect(statement.invoice?.id).toBe(invoice.id);

      expect(accounts.getById(account.id)!.balance).toBe(380);
      const outs = accounts.getLedger(account.id).filter((e) => e.invoiceId === invoice.id);
      expect(outs).toHaveLength(1);
      expect(outs[0]).toMatchObject({ direction: 'out', amount: 120 });
    });

    it('payInvoice rejects insufficient balance without side effects', () => {
      const { category, card } = seedCardAndCategory();
      const account = accounts.create({ name: 'Curta', balance: 50 });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 100,
        date: '2026-06-20',
      });
      const ledgerBefore = accounts.getLedger(account.id);

      try {
        cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH, accountId: account.id });
        expect.unreachable('expected payInvoice to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(DomainError);
        expect((err as DomainError).code).toBe('INVOICE_INSUFFICIENT_BALANCE');
      }

      expect(accounts.getById(account.id)!.balance).toBe(50);
      expect(accounts.getLedger(account.id)).toEqual(ledgerBefore);
      expect(cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH }).invoicePaid).toBe(
        false,
      );
    });

    it('payInvoice rejects soft-deleted account', () => {
      const { category, card } = seedCardAndCategory();
      const account = accounts.create({ name: 'Apagada', balance: 500 });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 40,
        date: '2026-06-20',
      });
      accounts.delete(account.id);

      expect(() =>
        cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH, accountId: account.id }),
      ).toThrow(DomainError);
      expect(() =>
        cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH, accountId: account.id }),
      ).toThrow(/not found|deleted|ACCOUNT_NOT_FOUND/i);
      expect(cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH }).invoicePaid).toBe(
        false,
      );
    });

    it('payInvoice rejects when invoice is already paid', () => {
      const { category, card } = seedCardAndCategory();
      const account = accounts.create({ name: 'Ok', balance: 300 });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 80,
        date: '2026-06-20',
      });
      cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH, accountId: account.id });

      expect(() =>
        cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH, accountId: account.id }),
      ).toThrow(DomainError);
      expect(() =>
        cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH, accountId: account.id }),
      ).toThrow(/already|ALREADY_PAID/i);
      expect(accounts.getById(account.id)!.balance).toBe(220);
    });

    it('payInvoice rejects empty invoice (total 0)', () => {
      const { card } = seedCardAndCategory();
      const account = accounts.create({ name: 'Ok', balance: 100 });

      expect(() =>
        cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH, accountId: account.id }),
      ).toThrow(/empty|INVOICE_EMPTY|total/i);
      expect(accounts.getById(account.id)!.balance).toBe(100);
    });

    it('unpayInvoice reverses payment and credits account', () => {
      const { category, card } = seedCardAndCategory();
      const account = accounts.create({ name: 'Ok', balance: 200 });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 60,
        date: '2026-06-20',
      });
      const paid = cards.payInvoice({
        cardId: card.id,
        yearMonth: YEAR_MONTH,
        accountId: account.id,
      });

      const result = cards.unpayInvoice({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(result).toMatchObject({ id: paid.id, paid: false, accountId: null });
      expect(accounts.getById(account.id)!.balance).toBe(200);
      expect(
        accounts.getLedger(account.id).filter((e) => e.invoiceId === paid.id),
      ).toHaveLength(0);
      expect(cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH }).invoicePaid).toBe(
        false,
      );
    });

    it('unpayInvoice is a safe no-op when invoice is not paid', () => {
      const { category, card } = seedCardAndCategory();
      const account = accounts.create({ name: 'Ok', balance: 150 });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 30,
        date: '2026-06-20',
      });
      const ledgerBefore = accounts.getLedger(account.id);

      const result = cards.unpayInvoice({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(result).toBeUndefined();
      expect(accounts.getById(account.id)!.balance).toBe(150);
      expect(accounts.getLedger(account.id)).toEqual(ledgerBefore);
    });

    it('getStatement and payInvoice reject soft-deleted card', () => {
      const { category, card } = seedCardAndCategory();
      const account = accounts.create({ name: 'Ok', balance: 200 });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 50,
        date: '2026-06-20',
      });
      cards.delete(card.id);

      expect(() => cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH })).toThrow(
        /not found|deleted|soft/i,
      );
      expect(() =>
        cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH, accountId: account.id }),
      ).toThrow(/not found|deleted|soft/i);
    });
  });
});
