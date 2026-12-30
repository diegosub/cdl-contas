import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseGateway } from '../db/database-gateway';
import { CardService } from '../services/card.service';
import { CategoryService } from '../services/category.service';
import { ExpenseService } from '../services/expense.service';
import { MonthSummaryService } from '../services/month-summary.service';
import { SettingsService } from '../services/settings.service';
import {
  afterConcludeSave,
  afterEnterSave,
  beginSave,
  buildCreateInput,
  classifyDraft,
  conclude,
  missingMessage,
  openLine,
  outsideClick,
  saveFailed,
} from '../../../shared/quick-card-expense';

describe('quick card expense', () => {
  it('CTRL-11 closes the line on an outside click without a message', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '12.50' },
      message: 'Mensagem anterior',
    };

    expect(outsideClick(state, false)).toEqual(afterConcludeSave());
  });

  it('CTRL-12 ignores clicks inside the line', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '12.50' },
    };

    expect(outsideClick(state, true)).toBe('ignored');
  });

  it('CTRL-19 closes the draft so the next screen action can proceed', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '12.50' },
    };
    const closed = outsideClick(state, false);
    if (closed === 'ignored') throw new Error('Outside click was ignored');

    expect(closed).toEqual({
      open: false,
      draft: { categoryId: '', description: '', amount: '' },
      saving: false,
      message: null,
      focus: null,
    });
  });

  it('CTRL-20 closes only the draft and leaves recorded expense state untouched', () => {
    const services = createServices();
    try {
      const category = services.categories.create({ name: 'Mercado' });
      const card = services.cards.create({
        name: 'Nubank',
        invoiceLimit: 5000,
        dueDay: 15,
        closingDay: 10,
      });
      const yearMonth = '2026-07';
      services.expenses.create({
        type: 'card',
        cardId: card.id,
        yearMonth,
        categoryId: category.id,
        description: 'Existente',
        amount: 25,
        recurring: false,
        paid: false,
        rowColor: null,
      });
      const state = {
        ...openLine(),
        draft: { categoryId: category.id, description: 'Nova', amount: '12.50' },
      };

      expect(outsideClick(state, false)).toEqual(afterConcludeSave());
      expect(services.cards.getStatement({ cardId: card.id, yearMonth }).expenses).toEqual([
        expect.objectContaining({ description: 'Existente', amount: 25 }),
      ]);
    } finally {
      services.close();
    }
  });

  it('CTRL-01 builds a card expense with amount 10.5 from 10,50', () => {
    expect(
      buildCreateInput(
        { categoryId: 'cat-1', description: 'Compra', amount: '10,50' },
        'card-1',
        '2026-12',
      ).amount,
    ).toBe(10.5);
  });

  it('CTRL-02 builds a card expense with amount 10.5 from 10.50', () => {
    expect(
      buildCreateInput(
        { categoryId: 'cat-1', description: 'Compra', amount: '10.50' },
        'card-1',
        '2026-12',
      ).amount,
    ).toBe(10.5);
  });

  it('CTRL-03 builds a card expense with amount 10.5 from 10,5', () => {
    expect(
      buildCreateInput(
        { categoryId: 'cat-1', description: 'Compra', amount: '10,5' },
        'card-1',
        '2026-12',
      ).amount,
    ).toBe(10.5);
  });

  it('CTRL-04 builds a card expense with amount 10 from 10', () => {
    expect(
      buildCreateInput(
        { categoryId: 'cat-1', description: 'Compra', amount: '10' },
        'card-1',
        '2026-12',
      ).amount,
    ).toBe(10);
  });

  function createServices() {
    const dbPath = path.join(os.tmpdir(), `scong-quick-card-${Date.now()}-${Math.random()}.sqlite`);
    const gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();

    const categories = new CategoryService(gateway);
    const cards = new CardService(gateway, categories);
    const expenses = new ExpenseService(gateway, cards);
    const monthSummary = new MonthSummaryService(
      gateway,
      expenses,
      cards,
      new SettingsService(gateway),
    );

    return {
      dbPath,
      gateway,
      categories,
      cards,
      expenses,
      monthSummary,
      close() {
        gateway.close();
        for (const suffix of ['', '-wal', '-shm']) {
          const filePath = dbPath + suffix;
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
      },
    };
  }

  it('QEXP-01 opens an empty line and focuses description', () => {
    expect(openLine()).toEqual({
      open: true,
      draft: { categoryId: '', description: '', amount: '' },
      saving: false,
      message: null,
      focus: 'description',
    });
  });

  it('QEXP-05 builds a card expense for the selected card and month', () => {
    expect(
      buildCreateInput(
        { categoryId: 'cat-1', description: '  Almoço  ', amount: '42.50' },
        'card-1',
        '2026-12',
      ),
    ).toEqual({
      type: 'card',
      cardId: 'card-1',
      yearMonth: '2026-12',
      categoryId: 'cat-1',
      description: 'Almoço',
      amount: 42.5,
      recurring: false,
      paid: false,
      rowColor: null,
    });
  });

  it('QEXP-08 replaces a successful Enter draft and focuses category', () => {
    const state = openLine();
    const saving = beginSave(state);
    expect(saving).not.toBe('ignored');
    if (saving === 'ignored') return;
    expect(saving.saving).toBe(true);
    expect(afterEnterSave(saving)).toEqual({
      open: true,
      draft: { categoryId: '', description: '', amount: '' },
      saving: false,
      message: null,
      focus: 'category',
    });
  });

  it('QEXP-09 asks for the category before validating the other fields', () => {
    const draft = { categoryId: '', description: '', amount: '' };
    expect(missingMessage(draft)).toBe('Informe a categoria');
    expect(classifyDraft(draft)).toBe('empty');
  });

  it('QEXP-10 asks for a non-empty trimmed description after category is selected', () => {
    expect(
      missingMessage({ categoryId: 'cat-1', description: '  ', amount: '12' }),
    ).toBe('Informe a descrição');
  });

  it('QEXP-11 asks for an amount greater than zero for invalid amount text', () => {
    const validText = { categoryId: 'cat-1', description: 'Almoço' };
    for (const amount of ['', 'abc', '0', '-1']) {
      expect(missingMessage({ ...validText, amount })).toBe(
        'Informe um valor maior que zero',
      );
    }
    expect(classifyDraft({ ...validText, amount: '12' })).toBe('complete');
  });

  it('QEXP-12 keeps the draft and clears saving after create failure', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '42.50' },
    };
    const saving = beginSave(state);
    expect(saving).not.toBe('ignored');
    if (saving === 'ignored') return;
    expect(saveFailed(saving, 'Falha ao gravar')).toEqual({
      ...state,
      saving: false,
      message: 'Falha ao gravar',
    });
  });

  it('QEXP-13 ignores conclude while a save is already in progress', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '42.50' },
    };
    const saving = beginSave(state);
    expect(saving).not.toBe('ignored');
    if (saving === 'ignored') return;
    expect(conclude(saving)).toBe('ignored');
    expect(beginSave(saving)).toBe('ignored');
  });

  it('QEXP-14 closes an empty line without saving', () => {
    const state = openLine();
    expect(conclude(state)).toBe('close');
    expect(afterConcludeSave()).toEqual({
      open: false,
      draft: { categoryId: '', description: '', amount: '' },
      saving: false,
      message: null,
      focus: null,
    });
  });

  it('QEXP-15 classifies a complete conclude draft for saving', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: ' Almoço ', amount: '42.50' },
    };
    expect(conclude(state)).toBe('save');
    expect(buildCreateInput(state.draft, 'card-1', '2026-12')).toMatchObject({
      type: 'card',
      cardId: 'card-1',
      yearMonth: '2026-12',
      description: 'Almoço',
      amount: 42.5,
    });
  });

  it('QEXP-16 closes and clears saving after a successful conclude save', () => {
    expect(afterConcludeSave()).toEqual({
      open: false,
      draft: { categoryId: '', description: '', amount: '' },
      saving: false,
      message: null,
      focus: null,
    });
  });

  it('QEXP-17 keeps a partial draft open and reports its first missing field', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: '', description: 'Almoço', amount: '12' },
    };

    expect(conclude(state)).toBe('blocked');
    expect(missingMessage(state.draft)).toBe('Informe a categoria');
    expect(state).toMatchObject({ open: true, draft: { description: 'Almoço' } });
  });

  it('CTRL-22 concludes an empty line by closing without creating an expense', () => {
    expect(conclude(openLine())).toBe('close');
    expect(afterConcludeSave()).toMatchObject({ open: false, message: null });
  });

  it('CTRL-22 concludes a complete line by saving the normalized decimal amount', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '10,50' },
    };

    expect(conclude(state)).toBe('save');
    expect(buildCreateInput(state.draft, 'card-1', '2026-12')).toMatchObject({
      type: 'card',
      cardId: 'card-1',
      yearMonth: '2026-12',
      categoryId: 'cat-1',
      description: 'Almoço',
      amount: 10.5,
    });
    expect(afterConcludeSave()).toMatchObject({ open: false, message: null });
  });

  it('CTRL-22 keeps a partial line open and reports the first missing field', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: '', description: 'Almoço', amount: '10,50' },
    };

    expect(conclude(state)).toBe('blocked');
    expect(missingMessage(state.draft)).toBe('Informe a categoria');
    expect(state).toMatchObject({
      open: true,
      draft: { categoryId: '', description: 'Almoço', amount: '10,50' },
    });
  });

  it('CTRL-23 ignores an outside click while the line is saving', () => {
    const saving = beginSave({
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '10,50' },
    });
    expect(saving).not.toBe('ignored');
    if (saving === 'ignored') return;

    expect(outsideClick(saving, false)).toBe('ignored');
    expect(saving).toMatchObject({ open: true, saving: true });
  });

  it('CTRL-13 cancels the open line so selecting another card can proceed', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '12' },
    };

    expect(outsideClick(state, false)).toEqual(afterConcludeSave());
  });

  it('CTRL-14 cancels the open line so changing the month can proceed', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '12' },
    };

    expect(outsideClick(state, false)).toEqual(afterConcludeSave());
  });

  it('CTRL-15 cancels the open line so CSV import can proceed', () => {
    expect(outsideClick(openLine(), false)).toEqual(afterConcludeSave());
  });

  it('CTRL-16 cancels the open line and permits paying and reversing an invoice', () => {
    const services = createServices();
    try {
      const category = services.categories.create({ name: 'Mercado' });
      const card = services.cards.create({
        name: 'Nubank',
        invoiceLimit: 5000,
        dueDay: 15,
        closingDay: 10,
      });
      const yearMonth = '2026-07';
      services.expenses.create({
        type: 'card',
        cardId: card.id,
        yearMonth,
        categoryId: category.id,
        description: 'Compra existente',
        amount: 25,
        recurring: false,
        paid: false,
        rowColor: null,
      });
      const state = {
        ...openLine(),
        draft: { categoryId: category.id, description: 'Rascunho', amount: '12.50' },
      };

      expect(outsideClick(state, false)).toEqual(afterConcludeSave());
      expect(services.cards.payInvoice({ cardId: card.id, yearMonth })).toMatchObject({
        paid: true,
        total: 25,
      });
      expect(services.cards.unpayInvoice({ cardId: card.id, yearMonth })).toMatchObject({
        paid: false,
        total: 25,
      });
    } finally {
      services.close();
    }
  });

  it('QEXP-06 shows the new expense on the selected card statement after Enter create', () => {
    const services = createServices();
    try {
      const category = services.categories.create({ name: 'Mercado' });
      const card = services.cards.create({
        name: 'Nubank',
        invoiceLimit: 5000,
        dueDay: 15,
        closingDay: 10,
      });
      const yearMonth = '2026-07';
      const created = services.expenses.create(
        buildCreateInput(
          { categoryId: category.id, description: 'Compra na fatura', amount: '19.90' },
          card.id,
          yearMonth,
        ),
      );
      const statement = services.cards.getStatement({ cardId: card.id, yearMonth });

      expect(created).toMatchObject({ type: 'card', cardId: card.id, description: 'Compra na fatura' });
      expect(statement.cardId).toBe(card.id);
      expect(statement.expenses.map((expense) => expense.description)).toContain('Compra na fatura');
    } finally {
      services.close();
    }
  });

  it('QEXP-07 updates the invoice total and month indicators after Enter creates a card expense', () => {
    const services = createServices();
    try {
      const category = services.categories.create({ name: 'Mercado' });
      const card = services.cards.create({
        name: 'Nubank',
        invoiceLimit: 5000,
        dueDay: 15,
        closingDay: 10,
      });
      const yearMonth = '2026-07';
      const initialStatement = services.cards.getStatement({ cardId: card.id, yearMonth });
      const initialSummary = services.monthSummary.get(yearMonth);
      const input = buildCreateInput(
        { categoryId: category.id, description: 'Compra rápida', amount: '42.50' },
        card.id,
        yearMonth,
      );

      const created = services.expenses.create(input);
      const statement = services.cards.getStatement({ cardId: card.id, yearMonth });
      const summary = services.monthSummary.get(yearMonth);

      expect(created).toMatchObject({ type: 'card', cardId: card.id, amount: 42.5 });
      expect(statement.invoiceTotal).toBe(initialStatement.invoiceTotal + 42.5);
      expect(statement.expenses.some((expense) => expense.id === created.id)).toBe(true);
      const cardGroup = summary.cardGroups.find((group) => group.cardId === card.id);
      const initialCardGroup = initialSummary.cardGroups.find((group) => group.cardId === card.id);
      expect(cardGroup?.invoiceTotal).toBe((initialCardGroup?.invoiceTotal ?? 0) + 42.5);
      expect(summary.totalPending).toBe(initialSummary.totalPending + 42.5);
      expect(summary.totalExpenses).toBe(initialSummary.totalExpenses + 42.5);
    } finally {
      services.close();
    }
  });

  it('QEXP-21 allows Enter creation after payment and increases the paid invoice total', () => {
    const services = createServices();
    try {
      const category = services.categories.create({ name: 'Mercado' });
      const card = services.cards.create({
        name: 'Nubank',
        invoiceLimit: 5000,
        dueDay: 15,
        closingDay: 10,
      });
      const yearMonth = '2026-07';
      const first = services.expenses.create({
        yearMonth,
        categoryId: category.id,
        description: 'Compra inicial',
        amount: 30,
        recurring: false,
        paid: false,
        type: 'card',
        cardId: card.id,
        rowColor: null,
      });
      const paidInvoice = services.cards.payInvoice({ cardId: card.id, yearMonth });
      const input = buildCreateInput(
        { categoryId: category.id, description: 'Compra após pagar', amount: '18.75' },
        card.id,
        yearMonth,
      );

      const created = services.expenses.create(input);
      const statement = services.cards.getStatement({ cardId: card.id, yearMonth });
      const summary = services.monthSummary.get(yearMonth);

      expect(first.amount).toBe(30);
      expect(paidInvoice.paid).toBe(true);
      expect(created).toMatchObject({ type: 'card', cardId: card.id, amount: 18.75, paid: false });
      expect(statement.invoicePaid).toBe(true);
      expect(statement.invoiceTotal).toBe(paidInvoice.total + 18.75);
      expect(statement.expenses.some((expense) => expense.id === created.id)).toBe(true);
      const cardGroup = summary.cardGroups.find((group) => group.cardId === card.id);
      expect(cardGroup).toMatchObject({ invoicePaid: true, invoiceTotal: paidInvoice.total + 18.75 });
      expect(summary.totalPaid).toBe(paidInvoice.total + 18.75);
      expect(summary.totalPending).toBe(0);
    } finally {
      services.close();
    }
  });

  it('QEXP-23 exposes only category, description, and amount in the visible line draft', () => {
    const line = openLine();

    expect(Object.keys(line.draft).sort()).toEqual(['amount', 'categoryId', 'description']);
    expect(line.draft).toEqual({ categoryId: '', description: '', amount: '' });
  });

  it('CTRL-07 keeps each invalid amount in the draft and does not build a create input', () => {
    const validText = { categoryId: 'cat-1', description: 'Almoço' };
    const invalidAmounts = ['1.234,56', '10,50.1', '10.', '10,', '10.123'];

    for (const amount of invalidAmounts) {
      const state = {
        ...openLine(),
        draft: { ...validText, amount },
      };

      expect(missingMessage(state.draft), amount).toBe('Informe um valor maior que zero');
      expect(conclude(state), amount).toBe('blocked');
      expect(state.draft.amount, amount).toBe(amount);
      expect(() => buildCreateInput(state.draft, 'card-1', '2026-12'), amount).toThrow(
        'Rascunho de despesa incompleto',
      );
    }
  });

  it('CTRL-17 cancels the open line so the simple expense action can proceed', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Rascunho', amount: '12.50' },
    };

    expect(outsideClick(state, false)).toEqual(afterConcludeSave());
  });

  it('CTRL-18 cancels the open line so an existing expense can be edited', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Rascunho', amount: '12.50' },
    };

    expect(outsideClick(state, false)).toEqual(afterConcludeSave());
  });

  it('CTRL-21 keeps category, description, amount, message, and Concluir clicks inside', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Rascunho', amount: '12.50' },
    };

    expect(outsideClick(state, true)).toBe('ignored');
    expect(state).toMatchObject({ open: true, draft: { amount: '12.50' } });
  });
});
