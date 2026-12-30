import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { CardService } from './card.service';
import { CategoryService } from './category.service';
import { DomainError } from '../domain/errors';
import { ExpenseService } from './expense.service';

describe('ExpenseService CRUD', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let categoryId: string;
  let cardId: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `scong-exp-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
    cards = new CardService(gateway, categories);
    expenses = new ExpenseService(gateway, cards);

    categoryId = categories.create({ name: 'Moradia' }).id;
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
    ).toThrow(/obrigat/i);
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
    ).toThrow(/deve ser|vazio|obrigat/i);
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
    ).toThrow(/deve ser|maior que zero/i);

    expect(() =>
      expenses.create({
        date: '2026-07-01',
        categoryId,
        description: 'Negativo',
        amount: -10,
        recurring: false,
        type: 'simple',
      }),
    ).toThrow(/deve ser|maior que zero/i);
  });

  it('creates paid simple expense setting paid without ledger', () => {
    const created = expenses.create({
      date: '2026-07-15',
      categoryId,
      description: 'Internet',
      amount: 100,
      recurring: false,
      paid: true,
      type: 'simple',
    });

    expect(created.paid).toBe(true);
    expect(created.type).toBe('simple');
    expect(created.cardId).toBeNull();
    expect(created.amount).toBe(100);
  });

  it('deletes simple expense removing it from list', () => {
    const created = expenses.create({
      date: '2026-07-15',
      categoryId,
      description: 'Internet',
      amount: 80,
      recurring: false,
      paid: true,
      type: 'simple',
    });

    expenses.delete(created.id);

    expect(expenses.list()).toHaveLength(0);
    expect(expenses.getById(created.id)).toBeNull();
  });

  it('creates card expense requiring cardId and recalculates spentAmount', () => {
    const today = new Date().toISOString().slice(0, 10);
    const created = expenses.create({
      date: today,
      categoryId,
      description: 'Mercado',
      amount: 150,
      recurring: false,
      type: 'card',
      cardId,
    });

    expect(created.type).toBe('card');
    expect(created.cardId).toBe(cardId);
    expect(created.paid).toBe(false);
    expect(cards.getById(cardId)!.spentAmount).toBe(150);
  });

  it('does not add a card expense outside the current open cycle to spentAmount', () => {
    expenses.create({
      date: '2020-01-15',
      categoryId,
      description: 'Antiga',
      amount: 150,
      recurring: false,
      type: 'card',
      cardId,
    });

    expect(cards.getById(cardId)!.spentAmount).toBe(0);
  });

  it('creates card expense from yearMonth without date using purchase window end', () => {
    // closingDay=3 → Jul window ends 2026-07-03
    const created = expenses.create({
      yearMonth: '2026-07',
      categoryId,
      description: 'Sem data',
      amount: 80,
      recurring: false,
      type: 'card',
      cardId,
    });

    expect(created.date).toBe('2026-07-03');
    expect(created.type).toBe('card');
    expect(created.cardId).toBe(cardId);
  });

  it('rejects card create without date and without yearMonth', () => {
    expect(() =>
      expenses.create({
        categoryId,
        description: 'Incompleto',
        amount: 10,
        recurring: false,
        type: 'card',
        cardId,
      }),
    ).toThrow(/obrigat/i);
  });

  it('updates expense description and amount and persists', () => {
    const created = expenses.create({
      date: '2026-07-01',
      categoryId,
      description: 'Antes',
      amount: 40,
      recurring: false,
      type: 'simple',
    });

    const updated = expenses.update(created.id, {
      description: 'Depois',
      amount: 55,
    });
    expect(updated.description).toBe('Depois');
    expect(updated.amount).toBe(55);
    expect(expenses.getById(created.id)).toEqual(updated);
  });

  it('rejects nonexistent categoryId and cardId on create', () => {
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
      expect((err as DomainError).message).toMatch(/não encontrad/i);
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
      expect((err as DomainError).message).toMatch(/não encontrad/i);
    }
  });
});

describe('ExpenseService card cycle ordering', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let categoryId: string;
  let cardId: string;
  const yearMonth = '2026-07';

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `scong-exp-order-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
    cards = new CardService(gateway, categories);
    expenses = new ExpenseService(gateway, cards);

    categoryId = categories.create({ name: 'Moradia' }).id;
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

  it('inserts first card expense at top of cycle statement', () => {
    const created = expenses.create({
      yearMonth,
      categoryId,
      description: 'Primeira',
      amount: 50,
      recurring: false,
      type: 'card',
      cardId,
    });

    const statement = cards.getStatement({ cardId, yearMonth });
    expect(statement.expenses).toHaveLength(1);
    expect(statement.expenses[0].id).toBe(created.id);
  });

  it('inserts new card expense at top even when cycle already has items', () => {
    const first = expenses.create({
      yearMonth,
      categoryId,
      description: 'Antiga',
      amount: 50,
      recurring: false,
      type: 'card',
      cardId,
    });
    const second = expenses.create({
      yearMonth,
      categoryId,
      description: 'Nova',
      amount: 80,
      recurring: false,
      type: 'card',
      cardId,
    });

    const statement = cards.getStatement({ cardId, yearMonth });
    expect(statement.expenses.map((e) => e.id)).toEqual([second.id, first.id]);
  });

  it('inserts new card expense at top after manual reorder', () => {
    const first = expenses.create({
      yearMonth,
      categoryId,
      description: 'A',
      amount: 10,
      recurring: false,
      type: 'card',
      cardId,
    });
    const second = expenses.create({
      yearMonth,
      categoryId,
      description: 'B',
      amount: 20,
      recurring: false,
      type: 'card',
      cardId,
    });

    cards.reorderExpenses({ cardId, yearMonth, expenseIds: [second.id, first.id] });

    const third = expenses.create({
      yearMonth,
      categoryId,
      description: 'C',
      amount: 30,
      recurring: false,
      type: 'card',
      cardId,
    });

    const statement = cards.getStatement({ cardId, yearMonth });
    expect(statement.expenses.map((e) => e.id)).toEqual([third.id, second.id, first.id]);
  });
});

describe('ExpenseService card rowColor', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let categoryId: string;
  let cardId: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `scong-exp-color-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
    cards = new CardService(gateway, categories);
    expenses = new ExpenseService(gateway, cards);

    categoryId = categories.create({ name: 'Moradia' }).id;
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

  it('creates card expense with optional rowColor and exposes it on statement', () => {
    const created = expenses.create({
      yearMonth: '2026-07',
      categoryId,
      description: 'Com cor',
      amount: 50,
      recurring: false,
      type: 'card',
      cardId,
      rowColor: '#e3f2fd',
    });

    expect(created.rowColor).toBe('#e3f2fd');

    const statement = cards.getStatement({ cardId, yearMonth: '2026-07' });
    expect(statement.expenses[0].rowColor).toBe('#e3f2fd');
  });

  it('defaults rowColor to null when omitted', () => {
    const created = expenses.create({
      yearMonth: '2026-07',
      categoryId,
      description: 'Sem cor',
      amount: 50,
      recurring: false,
      type: 'card',
      cardId,
    });

    expect(created.rowColor).toBeNull();
  });

  it('updates card expense rowColor and allows clearing it', () => {
    const created = expenses.create({
      yearMonth: '2026-07',
      categoryId,
      description: 'Editável',
      amount: 50,
      recurring: false,
      type: 'card',
      cardId,
      rowColor: '#e8f5e9',
    });

    const colored = expenses.update(created.id, { rowColor: '#fff8e1' });
    expect(colored.rowColor).toBe('#fff8e1');

    const cleared = expenses.update(created.id, { rowColor: null });
    expect(cleared.rowColor).toBeNull();
  });

  it('rejects invalid rowColor hex', () => {
    expect(() =>
      expenses.create({
        yearMonth: '2026-07',
        categoryId,
        description: 'Inválida',
        amount: 10,
        recurring: false,
        type: 'card',
        cardId,
        rowColor: 'blue',
      }),
    ).toThrow(/rowColor|hex/i);
  });

  it('does not persist rowColor on simple expenses', () => {
    const created = expenses.create({
      date: '2026-07-15',
      categoryId,
      description: 'Simples',
      amount: 50,
      recurring: false,
      type: 'simple',
      rowColor: '#e3f2fd',
    });

    expect(created.rowColor).toBeNull();
  });
});

describe('ExpenseService markPaid', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let categoryId: string;
  let cardId: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `scong-exp-pay-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
    cards = new CardService(gateway, categories);
    expenses = new ExpenseService(gateway, cards);

    categoryId = categories.create({ name: 'Moradia' }).id;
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

  it('pays simple expense setting paid flag', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Luz',
      amount: 120,
      recurring: false,
      paid: false,
      type: 'simple',
    });

    const paid = expenses.markPaid({ id: created.id, paid: true });
    expect(paid.paid).toBe(true);
    expect(expenses.getById(created.id)!.paid).toBe(true);
  });

  it('unpays simple expense clearing paid flag', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Luz',
      amount: 120,
      recurring: false,
      paid: true,
      type: 'simple',
    });

    const unpaid = expenses.markPaid({ id: created.id, paid: false });
    expect(unpaid.paid).toBe(false);
    expect(expenses.getById(created.id)!.paid).toBe(false);
  });

  it('is idempotent: paying already-paid returns same state', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Luz',
      amount: 50,
      recurring: false,
      paid: true,
      type: 'simple',
    });

    const once = expenses.markPaid({ id: created.id, paid: true });
    const twice = expenses.markPaid({ id: created.id, paid: true });

    expect(once.paid).toBe(true);
    expect(twice.paid).toBe(true);
    expect(twice.id).toBe(created.id);
  });

  it('is a no-op: marking already-unpaid as unpaid leaves paid false', () => {
    const created = expenses.create({
      date: '2026-07-10',
      categoryId,
      description: 'Água',
      amount: 70,
      recurring: false,
      paid: false,
      type: 'simple',
    });

    const result = expenses.markPaid({ id: created.id, paid: false });
    expect(result.paid).toBe(false);
    expect(expenses.getById(created.id)!.paid).toBe(false);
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
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let categoryId: string;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `scong-exp-rec-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
    cards = new CardService(gateway, categories);
    expenses = new ExpenseService(gateway, cards);

    categoryId = categories.create({ name: 'Moradia' }).id;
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
