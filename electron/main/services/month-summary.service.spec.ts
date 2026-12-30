import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { CardService } from './card.service';
import { CategoryService } from './category.service';
import { ExpenseService } from './expense.service';
import { MonthSummaryService } from './month-summary.service';
import { SettingsService } from './settings.service';

describe('MonthSummaryService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let cards: CardService;
  let categories: CategoryService;
  let expenses: ExpenseService;
  let settings: SettingsService;
  let monthSummary: MonthSummaryService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-month-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
    cards = new CardService(gateway, categories);
    expenses = new ExpenseService(gateway, cards);
    settings = new SettingsService(gateway);
    monthSummary = new MonthSummaryService(gateway, expenses, cards, settings);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('materializes recurring expenses for the requested yearMonth', () => {
    const category = categories.create({ name: 'Casa' });
    expenses.create({
      date: '2026-01-05',
      categoryId: category.id,
      description: 'Netflix',
      amount: 55,
      recurring: true,
      paid: false,
      type: 'simple',
    });

    const summary = monthSummary.get('2026-07');
    const netflix = summary.simpleExpenses.find((e) => e.description === 'Netflix');
    expect(netflix).toMatchObject({
      amount: 55,
      date: '2026-07-05',
      categoryId: category.id,
      recurring: false,
    });
  });

  it('includes all active cards in cardGroups even with invoiceTotal 0', () => {
    cards.create({
      name: 'Vazio',
      invoiceLimit: 1000,
      dueDay: 15,
      closingDay: 10,
      color: '#111111',
    });
    cards.create({
      name: 'Outro',
      invoiceLimit: 2000,
      dueDay: 20,
      closingDay: 5,
      color: '#222222',
    });

    const summary = monthSummary.get('2026-07');
    expect(summary.cardGroups).toHaveLength(2);
    expect(summary.cardGroups.map((g) => g.cardName).sort()).toEqual(['Outro', 'Vazio']);
    expect(summary.cardGroups.every((g) => g.invoiceTotal === 0 && g.expenseCount === 0)).toBe(
      true,
    );
    expect(summary.cardGroups.every((g) => g.invoicePaid === false)).toBe(true);
    expect(summary.cardGroups.find((g) => g.cardName === 'Vazio')!.cardColor).toBe('#111111');
    expect(summary.cardGroups.find((g) => g.cardName === 'Outro')!.cardColor).toBe('#222222');
  });

  it('computes totalPaid / totalPending / totalExpenses with card via invoice paid status', () => {
    const category = categories.create({ name: 'Geral' });
    const card = cards.create({
      name: 'Nubank',
      invoiceLimit: 5000,
      dueDay: 15,
      closingDay: 10,
    });

    expenses.create({
      date: '2026-07-02',
      categoryId: category.id,
      description: 'Simples paga',
      amount: 100,
      recurring: false,
      paid: true,
      type: 'simple',
    });
    expenses.create({
      date: '2026-07-03',
      categoryId: category.id,
      description: 'Simples pendente',
      amount: 40,
      recurring: false,
      paid: false,
      type: 'simple',
    });
    expenses.create({
      date: '2026-06-20',
      categoryId: category.id,
      description: 'Card ciclo',
      amount: 80,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });

    const unpaid = monthSummary.get('2026-07');
    // card unpaid → pending; simples: 100 paid + 40 pending
    expect(unpaid.totalPaid).toBe(100);
    expect(unpaid.totalPending).toBe(40 + 80);
    expect(unpaid.totalExpenses).toBe(220);

    cards.payInvoice({ cardId: card.id, yearMonth: '2026-07' });
    const paid = monthSummary.get('2026-07');
    expect(paid.totalPaid).toBe(100 + 80);
    expect(paid.totalPending).toBe(40);
    expect(paid.totalExpenses).toBe(220);
  });

  it('remainingToSpend can be negative when expenses exceed spendingLimit', () => {
    const category = categories.create({ name: 'Geral' });
    settings.update({ spendingLimit: 50 });
    expenses.create({
      date: '2026-07-10',
      categoryId: category.id,
      description: 'Grande',
      amount: 120,
      recurring: false,
      paid: false,
      type: 'simple',
    });

    const summary = monthSummary.get('2026-07');
    expect(summary.spendingLimit).toBe(50);
    expect(summary.totalExpenses).toBe(120);
    expect(summary.remainingToSpend).toBe(-70);
  });

  it('computes monthSurplus as income minus totalExpenses', () => {
    const category = categories.create({ name: 'Geral' });
    settings.update({ income: 1000, spendingLimit: 800 });
    expenses.create({
      date: '2026-07-10',
      categoryId: category.id,
      description: 'Gasto',
      amount: 250,
      recurring: false,
      paid: false,
      type: 'simple',
    });

    const summary = monthSummary.get('2026-07');
    expect(summary.income).toBe(1000);
    expect(summary.totalExpenses).toBe(250);
    expect(summary.monthSurplus).toBe(750);
    expect(summary.remainingToSpend).toBe(550);
  });

  it('includes alerts for unpaid simples and invoices near due', () => {
    const category = categories.create({ name: 'Geral' });
    // closingDay=10, dueDay=15 → Jul dueDate 2026-07-15
    const card = cards.create({
      name: 'Cartão',
      invoiceLimit: 1000,
      dueDay: 15,
      closingDay: 10,
    });
    expenses.create({
      date: '2026-07-15',
      categoryId: category.id,
      description: 'Quase vence',
      amount: 30,
      recurring: false,
      paid: false,
      type: 'simple',
    });
    expenses.create({
      date: '2026-06-20',
      categoryId: category.id,
      description: 'Fatura item',
      amount: 50,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });

    // Alert window fixed at 1 day: asOf Jul 14 → simple due Jul 15 = 1 day warning; invoice due Jul 15 = 1 day warning
    const asOf = new Date(Date.UTC(2026, 6, 14, 12));
    const summary = monthSummary.get('2026-07', asOf);
    expect(summary.alerts.length).toBeGreaterThanOrEqual(2);
    expect(summary.alerts.some((a) => a.kind === 'simple' && a.severity === 'warning')).toBe(
      true,
    );
    expect(summary.alerts.some((a) => a.kind === 'invoice' && a.severity === 'warning')).toBe(
      true,
    );
  });

  it('rejects invalid yearMonth', () => {
    expect(() => monthSummary.get('2026-13')).toThrow(/deve estar|yearMonth|VALIDATION_YEAR_MONTH/i);
    expect(() => monthSummary.get('July')).toThrow(/deve estar|yearMonth|VALIDATION_YEAR_MONTH/i);
    expect(() => monthSummary.get('2026-7')).toThrow(/deve estar|yearMonth|VALIDATION_YEAR_MONTH/i);
  });

  it('attributes card expenses by invoice purchase window, not calendar month', () => {
    const category = categories.create({ name: 'Geral' });
    // closingDay=10 → Jul window Jun 11–Jul 10
    const card = cards.create({
      name: 'Nubank',
      invoiceLimit: 3000,
      dueDay: 15,
      closingDay: 10,
      color: '#820ad1',
    });

    // Dated June but belongs to July invoice cycle
    expenses.create({
      date: '2026-06-15',
      categoryId: category.id,
      description: 'Card junho→julho',
      amount: 75,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });
    // Calendar July simple
    expenses.create({
      date: '2026-07-05',
      categoryId: category.id,
      description: 'Simples julho',
      amount: 25,
      recurring: false,
      paid: false,
      type: 'simple',
    });
    // Card dated July 15 → Aug cycle (after Jul 10 close) — not in July invoice
    expenses.create({
      date: '2026-07-15',
      categoryId: category.id,
      description: 'Card jul→ago',
      amount: 200,
      recurring: false,
      paid: false,
      type: 'card',
      cardId: card.id,
    });

    const summary = monthSummary.get('2026-07');
    const group = summary.cardGroups.find((g) => g.cardId === card.id)!;
    expect(group.invoiceTotal).toBe(75);
    expect(group.expenseCount).toBe(1);
    expect(group.cardColor).toBe('#820ad1');
    expect(summary.simpleExpenses).toEqual([
      expect.objectContaining({
        description: 'Simples julho',
        categoryId: category.id,
        recurring: false,
      }),
    ]);
    expect(summary.totalExpenses).toBe(75 + 25);
  });
});
