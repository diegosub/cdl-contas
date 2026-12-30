import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { v4 as uuidv4 } from 'uuid';
import { DomainError } from '../domain/errors';
import { DatabaseGateway } from '../db/database-gateway';
import { CardService } from './card.service';
import { CategoryService } from './category.service';

describe('CardService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `scong-card-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
    cards = new CardService(gateway, categories);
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
    createdAt?: string;
  }): string {
    const now = opts.createdAt ?? new Date().toISOString();
    const id = uuidv4();
    gateway
      .getDb()
      .prepare(
        `INSERT INTO expenses
         (id, date, categoryId, description, amount, recurring, paid, type, cardId,
          recurrenceRule, parentExpenseId, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 0, 0, 'card', ?, NULL, NULL, ?, ?)`,
      )
      .run(id, opts.date, opts.categoryId, 'Gasto', opts.amount, opts.cardId, now, now);
    return id;
  }

  it('creates a card with metadata, optional color, and spentAmount 0', () => {
    const created = cards.create({
      name: 'Nubank',
      invoiceLimit: 5000,
      dueDay: 15,
      closingDay: 10,
      color: '#820ad1',
    });
    expect(created.name).toBe('Nubank');
    expect(created.invoiceLimit).toBe(5000);
    expect(created.dueDay).toBe(15);
    expect(created.closingDay).toBe(10);
    expect(created.spentAmount).toBe(0);
    expect(created.color).toBe('#820ad1');
    expect(created.deletedAt).toBeNull();
  });

  it('creates a card with color null when omitted', () => {
    const created = cards.create({
      name: 'Sem cor',
      invoiceLimit: 1000,
      dueDay: 5,
      closingDay: 1,
    });
    expect(created.color).toBeNull();
  });

  it('updates card name, limit, cycle days and color', () => {
    const created = cards.create({
      name: 'Old',
      invoiceLimit: 1000,
      dueDay: 5,
      closingDay: 1,
      color: '#111111',
    });
    const updated = cards.update(created.id, {
      name: 'New',
      invoiceLimit: 2500,
      dueDay: 20,
      closingDay: 15,
      color: '#222222',
    });
    expect(updated.name).toBe('New');
    expect(updated.invoiceLimit).toBe(2500);
    expect(updated.dueDay).toBe(20);
    expect(updated.closingDay).toBe(15);
    expect(updated.color).toBe('#222222');
    expect(cards.getById(created.id)).toEqual(updated);
  });

  it('rejects dueDay and closingDay outside 1–31 on create and update', () => {
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 0, closingDay: 10 }),
    ).toThrow(DomainError);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 32, closingDay: 10 }),
    ).toThrow(/deve ser/i);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 10, closingDay: 0 }),
    ).toThrow(/deve ser/i);
    expect(() =>
      cards.create({ name: 'Bad', invoiceLimit: 100, dueDay: 10, closingDay: 32 }),
    ).toThrow(DomainError);

    const created = cards.create({
      name: 'Ok',
      invoiceLimit: 100,
      dueDay: 10,
      closingDay: 5,
    });
    expect(() => cards.update(created.id, { dueDay: 0 })).toThrow(/deve ser/i);
    expect(() => cards.update(created.id, { closingDay: 31.5 })).toThrow(/deve ser/i);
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

  it('list recalculates spentAmount for the current open cycle', () => {
    const category = categories.create({ name: 'Casa' });
    const card = cards.create({
      name: 'Ciclo',
      invoiceLimit: 3000,
      dueDay: 15,
      closingDay: 10,
    });
    const today = new Date().toISOString().slice(0, 10);
    insertCardExpense({
      cardId: card.id,
      categoryId: category.id,
      amount: 80,
      date: today,
    });
    gateway
      .getDb()
      .prepare(`UPDATE cards SET spentAmount = 0 WHERE id = ?`)
      .run(card.id);

    const listed = cards.list().find((c) => c.id === card.id);
    expect(listed!.spentAmount).toBe(80);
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
        color: '#820ad1',
      });
      return { category, card };
    }

    it('getStatement lists cycle expenses with total, dueDate, cardColor and unpaid status', () => {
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
      expect(statement.cardColor).toBe('#820ad1');
      expect(statement.yearMonth).toBe(YEAR_MONTH);
      expect(statement.dueDate).toBe('2026-07-15');
      expect(statement.invoiceTotal).toBe(140);
      expect(statement.invoicePaid).toBe(false);
      expect(statement.invoice).toBeNull();
      expect(statement.expenses).toHaveLength(2);
      expect(statement.expenses.map((e) => e.amount).sort((a, b) => a - b)).toEqual([40, 100]);
    });

    it('payInvoice marks invoice paid', () => {
      const { category, card } = seedCardAndCategory();
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 120,
        date: '2026-06-20',
      });

      const invoice = cards.payInvoice({
        cardId: card.id,
        yearMonth: YEAR_MONTH,
      });
      expect(invoice.paid).toBe(true);
      expect(invoice.total).toBe(120);
      expect(invoice.paidAt).not.toBeNull();
      expect(invoice.cardId).toBe(card.id);

      const statement = cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(statement.invoicePaid).toBe(true);
      expect(statement.invoice?.id).toBe(invoice.id);
    });

    it('payInvoice rejects when invoice is already paid', () => {
      const { category, card } = seedCardAndCategory();
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 80,
        date: '2026-06-20',
      });
      cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH });

      expect(() => cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH })).toThrow(
        DomainError,
      );
      expect(() => cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH })).toThrow(
        /já está paga|ALREADY_PAID/i,
      );
    });

    it('payInvoice rejects empty invoice (total 0)', () => {
      const { card } = seedCardAndCategory();

      expect(() => cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH })).toThrow(
        /vazia|INVOICE_EMPTY|total/i,
      );
    });

    it('unpayInvoice marks invoice unpaid', () => {
      const { category, card } = seedCardAndCategory();
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 60,
        date: '2026-06-20',
      });
      const paid = cards.payInvoice({
        cardId: card.id,
        yearMonth: YEAR_MONTH,
      });

      const result = cards.unpayInvoice({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(result).toMatchObject({ id: paid.id, paid: false });
      expect(result!.paidAt).toBeNull();
      expect(cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH }).invoicePaid).toBe(
        false,
      );
    });

    it('unpayInvoice is a safe no-op when invoice is not paid', () => {
      const { category, card } = seedCardAndCategory();
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 30,
        date: '2026-06-20',
      });

      const result = cards.unpayInvoice({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(result).toBeUndefined();
      expect(cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH }).invoicePaid).toBe(
        false,
      );
    });

    it('getStatement and payInvoice reject soft-deleted card', () => {
      const { category, card } = seedCardAndCategory();
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 50,
        date: '2026-06-20',
      });
      cards.delete(card.id);

      expect(() => cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH })).toThrow(
        /não encontrado/i,
      );
      expect(() => cards.payInvoice({ cardId: card.id, yearMonth: YEAR_MONTH })).toThrow(
        /não encontrado/i,
      );
    });

    it('getStatement orders cycle expenses by date DESC then createdAt DESC by default', () => {
      const { category, card } = seedCardAndCategory();
      const older = insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 100,
        date: '2026-06-15',
        createdAt: '2026-06-15T10:00:00.000Z',
      });
      const newer = insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 40,
        date: '2026-07-10',
        createdAt: '2026-07-10T10:00:00.000Z',
      });

      const statement = cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(statement.expenses.map((e) => e.id)).toEqual([newer, older]);
    });

    it('reorderExpenses persists custom order across getStatement calls', () => {
      const { category, card } = seedCardAndCategory();
      const first = insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 100,
        date: '2026-06-15',
      });
      const second = insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 40,
        date: '2026-07-10',
      });

      const reordered = cards.reorderExpenses({
        cardId: card.id,
        yearMonth: YEAR_MONTH,
        expenseIds: [first, second],
      });
      expect(reordered.expenses.map((e) => e.id)).toEqual([first, second]);

      const again = cards.getStatement({ cardId: card.id, yearMonth: YEAR_MONTH });
      expect(again.expenses.map((e) => e.id)).toEqual([first, second]);
    });

    it('reorderExpenses rejects when expenseIds do not match the cycle set', () => {
      const { category, card } = seedCardAndCategory();
      const first = insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 100,
        date: '2026-06-15',
      });
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 40,
        date: '2026-07-10',
      });

      expect(() =>
        cards.reorderExpenses({
          cardId: card.id,
          yearMonth: YEAR_MONTH,
          expenseIds: [first],
        }),
      ).toThrow(DomainError);
      expect(() =>
        cards.reorderExpenses({
          cardId: card.id,
          yearMonth: YEAR_MONTH,
          expenseIds: [first],
        }),
      ).toThrow(/EXPENSE_REORDER_MISMATCH|não corresponde/i);
    });

    it('import replaces non-template cycle expenses and maps unknown categories to OUTROS', () => {
      const { category, card } = seedCardAndCategory();
      insertCardExpense({
        cardId: card.id,
        categoryId: category.id,
        amount: 99,
        date: '2026-07-02',
      });

      const csv = `data;descricao;categoria;valor
2026-07-02;Novo item;Inexistente;50,00
2026-07-03;Crédito;${category.name};-10,00
`;

      const preview = cards.importInvoicePreview({
        cardId: card.id,
        yearMonth: YEAR_MONTH,
        csvText: csv,
      });
      expect(preview.canCommit).toBe(true);
      expect(preview.willDeleteCount).toBe(1);
      expect(preview.rows[0].fellBackToOthers).toBe(true);
      expect(preview.willCreateOthersCategory).toBe(true);

      const statement = cards.importInvoiceCommit({
        cardId: card.id,
        yearMonth: YEAR_MONTH,
        csvText: csv,
      });
      expect(statement.expenses).toHaveLength(2);
      expect(statement.invoiceTotal).toBe(40);
      expect(categories.findOthersCategory()).not.toBeNull();
    });
  });
});
