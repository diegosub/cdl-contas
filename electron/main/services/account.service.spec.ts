import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { AccountService } from './account.service';

describe('AccountService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let accounts: AccountService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-acc-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    accounts = new AccountService(gateway);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('creates account with non-zero balance and opening ledger in entry', () => {
    const created = accounts.create({ name: 'Corrente', balance: 100 });
    expect(created.name).toBe('Corrente');
    expect(created.balance).toBe(100);
    expect(created.deletedAt).toBeNull();

    const ledger = accounts.getLedger(created.id);
    expect(ledger).toHaveLength(1);
    expect(ledger[0].direction).toBe('in');
    expect(ledger[0].amount).toBe(100);
    expect(ledger[0].expenseId).toBeNull();
    expect(ledger[0].description).toMatch(/abertura/i);
  });

  it('updates account name without altering balance or ledger', () => {
    const created = accounts.create({ name: 'Corrente', balance: 100 });
    const ledgerBefore = accounts.getLedger(created.id);

    const updated = accounts.update(created.id, { name: 'Conta Nova' });
    expect(updated.name).toBe('Conta Nova');
    expect(updated.balance).toBe(100);
    expect(accounts.getLedger(created.id)).toEqual(ledgerBefore);
  });

  it('creates account with zero balance without opening ledger entry', () => {
    const created = accounts.create({ name: 'Vazia', balance: 0 });
    expect(created.balance).toBe(0);
    expect(accounts.getLedger(created.id)).toHaveLength(0);
  });

  it('list returns only non-deleted accounts with current balance', () => {
    const a = accounts.create({ name: 'A', balance: 50 });
    const b = accounts.create({ name: 'B', balance: 0 });
    accounts.delete(a.id);

    const listed = accounts.list();
    expect(listed.map((x) => x.id)).toEqual([b.id]);
    expect(listed[0].balance).toBe(0);
  });

  it('soft-delete hides account from list while ledger remains', () => {
    const created = accounts.create({ name: 'Poupança', balance: 200 });
    const before = accounts.getLedger(created.id);
    expect(before).toHaveLength(1);

    accounts.delete(created.id);
    expect(accounts.list()).toHaveLength(0);
    expect(accounts.getLedger(created.id)).toEqual(before);
  });

  it('getLedger returns entries ordered by entryDate ascending', () => {
    const created = accounts.create({ name: 'Ordenada', balance: 0 });
    accounts.applyExpensePayment({
      accountId: created.id,
      expenseId: 'exp-1',
      amount: 3,
      description: 'Pagamento',
      entryDate: '2026-01-15',
    });
    accounts.applyExpensePayment({
      accountId: created.id,
      expenseId: 'exp-2',
      amount: 2,
      description: 'Outro',
      entryDate: '2026-01-10',
    });

    const ledger = accounts.getLedger(created.id);
    expect(ledger.map((e) => e.entryDate)).toEqual(['2026-01-10', '2026-01-15']);
  });

  it('applyExpensePayment debits balance and reverseExpensePayment restores it', () => {
    const created = accounts.create({ name: 'Pagável', balance: 100 });
    accounts.applyExpensePayment({
      accountId: created.id,
      expenseId: 'exp-pay',
      amount: 40,
      description: 'Despesa',
      entryDate: '2026-03-01',
    });
    expect(accounts.list()[0].balance).toBe(60);

    accounts.reverseExpensePayment({ accountId: created.id, expenseId: 'exp-pay' });
    expect(accounts.list()[0].balance).toBe(100);
    const ledger = accounts.getLedger(created.id);
    expect(ledger.filter((e) => e.expenseId === 'exp-pay')).toHaveLength(0);
  });

  it('applyInvoicePayment debits balance and writes ledger out with invoiceId', () => {
    const created = accounts.create({ name: 'Fatura', balance: 200 });
    accounts.applyInvoicePayment({
      accountId: created.id,
      invoiceId: 'inv-1',
      amount: 75,
      description: 'Fatura cartão',
      entryDate: '2026-07-15',
    });
    expect(accounts.getById(created.id)!.balance).toBe(125);
    const entry = accounts.getLedger(created.id).find((e) => e.invoiceId === 'inv-1');
    expect(entry).toMatchObject({
      direction: 'out',
      amount: 75,
      invoiceId: 'inv-1',
      expenseId: null,
      description: 'Fatura cartão',
    });
  });

  it('applyInvoicePayment rejects insufficient balance without side effects', () => {
    const created = accounts.create({ name: 'Curta', balance: 50 });
    const ledgerBefore = accounts.getLedger(created.id);
    expect(() =>
      accounts.applyInvoicePayment({
        accountId: created.id,
        invoiceId: 'inv-fail',
        amount: 51,
        description: 'Fatura',
        entryDate: '2026-07-15',
      }),
    ).toThrow(/insufficient|balance/i);
    expect(accounts.getById(created.id)!.balance).toBe(50);
    expect(accounts.getLedger(created.id)).toEqual(ledgerBefore);
  });

  it('reverseInvoicePayment credits balance and removes ledger by invoiceId', () => {
    const created = accounts.create({ name: 'Estorno', balance: 100 });
    accounts.applyInvoicePayment({
      accountId: created.id,
      invoiceId: 'inv-rev',
      amount: 40,
      description: 'Fatura',
      entryDate: '2026-07-01',
    });
    accounts.reverseInvoicePayment({ invoiceId: 'inv-rev' });
    expect(accounts.getById(created.id)!.balance).toBe(100);
    expect(accounts.getLedger(created.id).filter((e) => e.invoiceId === 'inv-rev')).toHaveLength(
      0,
    );
  });

  it('reverseInvoicePayment is a safe no-op when ledger entry is missing', () => {
    const created = accounts.create({ name: 'Vazia', balance: 80 });
    const before = accounts.getLedger(created.id);
    accounts.reverseInvoicePayment({ invoiceId: 'missing-inv' });
    expect(accounts.getById(created.id)!.balance).toBe(80);
    expect(accounts.getLedger(created.id)).toEqual(before);
  });
});
