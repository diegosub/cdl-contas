import { describe, expect, it } from 'vitest';
import { parseExpenseAmount } from '../../../shared/expense-amount';

describe('expense amount', () => {
  it('CTRL-01 parses 10,50 as 10.5', () => {
    expect(parseExpenseAmount('10,50')).toBe(10.5);
  });

  it('CTRL-02 parses 10.50 as 10.5', () => {
    expect(parseExpenseAmount('10.50')).toBe(10.5);
  });

  it('CTRL-03 parses 10,5 as 10.5', () => {
    expect(parseExpenseAmount('10,5')).toBe(10.5);
  });

  it('CTRL-04 parses 10 as 10', () => {
    expect(parseExpenseAmount('10')).toBe(10);
  });

  it('CTRL-05 parses a new simple expense amount of 10,50 as 10.5', () => {
    expect(parseExpenseAmount('10,50')).toBe(10.5);
  });

  it('CTRL-06 parses a new simple expense amount of 10.50 as 10.5', () => {
    expect(parseExpenseAmount('10.50')).toBe(10.5);
  });

  it('CTRL-09 parses a new simple expense amount of 10,5 as 10.5', () => {
    expect(parseExpenseAmount('10,5')).toBe(10.5);
  });

  it('CTRL-10 parses a new simple expense amount of 10 as 10', () => {
    expect(parseExpenseAmount('10')).toBe(10);
  });

  it('CTRL-07 rejects thousands, mixed separators, incomplete decimals, and more than two decimal places', () => {
    for (const amount of ['1.234,56', '10,50.1', '10.', '10,', '10.123']) {
      expect(parseExpenseAmount(amount), amount).toBeNull();
    }
  });

  it('CTRL-08 rejects invalid simple expense amounts', () => {
    for (const amount of ['1.234,56', '10,50.1', '10.', '10,', '10.123']) {
      expect(parseExpenseAmount(amount), amount).toBeNull();
    }
  });
});
