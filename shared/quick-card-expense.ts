import type { ExpenseCreateInput } from './ipc/contracts';

export type QuickLineDraft = {
  categoryId: string;
  description: string;
  amount: string;
};

export type QuickLineState = {
  open: boolean;
  draft: QuickLineDraft;
  saving: boolean;
  message: string | null;
  focus: 'description' | 'category' | null;
};

export function emptyDraft(): QuickLineDraft {
  return { categoryId: '', description: '', amount: '' };
}

export function openLine(): QuickLineState {
  return {
    open: true,
    draft: emptyDraft(),
    saving: false,
    message: null,
    focus: 'description',
  };
}

export function isComplete(draft: QuickLineDraft): boolean {
  const amount = Number(draft.amount.trim());
  return Boolean(draft.categoryId && draft.description.trim()) && Number.isFinite(amount) && amount > 0;
}

export function buildCreateInput(
  draft: QuickLineDraft,
  cardId: string,
  yearMonth: string,
): ExpenseCreateInput {
  if (!isComplete(draft)) throw new Error('Rascunho de despesa incompleto');
  return {
    type: 'card',
    cardId,
    yearMonth,
    categoryId: draft.categoryId,
    description: draft.description.trim(),
    amount: Number(draft.amount.trim()),
    recurring: false,
    paid: false,
    rowColor: null,
  };
}

export function beginSave(state: QuickLineState): QuickLineState | 'ignored' {
  if (!state.open || state.saving) return 'ignored';
  return { ...state, saving: true, message: null };
}

export function afterEnterSave(state: QuickLineState): QuickLineState {
  return {
    open: true,
    draft: emptyDraft(),
    saving: false,
    message: null,
    focus: 'category',
  };
}
