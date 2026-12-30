import { describe, expect, it } from 'vitest';
import {
  afterEnterSave,
  beginSave,
  buildCreateInput,
  openLine,
} from '../../../shared/quick-card-expense';

describe('quick card expense', () => {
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
});
