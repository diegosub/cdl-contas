import { describe, expect, it } from 'vitest';
import {
  afterConcludeSave,
  afterEnterSave,
  beginSave,
  buildCreateInput,
  classifyDraft,
  conclude,
  contextChange,
  missingMessage,
  openLine,
  saveFailed,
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

  it('QEXP-18 blocks changing cards while the line is open', () => {
    expect(contextChange(openLine())).toEqual({
      allowed: false,
      message: 'Conclua o cadastro da linha antes de trocar de cartão ou de mês',
    });
  });

  it('QEXP-19 blocks changing months while the line is open', () => {
    const state = {
      ...openLine(),
      draft: { categoryId: 'cat-1', description: 'Almoço', amount: '12' },
    };
    expect(contextChange(state)).toEqual({
      allowed: false,
      message: 'Conclua o cadastro da linha antes de trocar de cartão ou de mês',
    });
    expect(state.draft).toEqual({ categoryId: 'cat-1', description: 'Almoço', amount: '12' });
  });

  it('QEXP-20 blocks opening CSV while the line is open', () => {
    expect(contextChange(openLine()).allowed).toBe(false);
  });
});
