import type { ExpenseCreateInput } from './ipc/contracts';
import { parseExpenseAmount } from './expense-amount';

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
  return missingMessage(draft) === null;
}

export function missingMessage(draft: QuickLineDraft): string | null {
  if (!draft.categoryId) return 'Informe a categoria';
  if (!draft.description.trim()) return 'Informe a descrição';
  const amount = parseExpenseAmount(draft.amount);
  if (amount === null || amount <= 0) {
    return 'Informe um valor maior que zero';
  }
  return null;
}

export function classifyDraft(draft: QuickLineDraft): 'empty' | 'partial' | 'complete' {
  if (!draft.categoryId && !draft.description.trim() && !draft.amount.trim()) return 'empty';
  return missingMessage(draft) === null ? 'complete' : 'partial';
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
    amount: parseExpenseAmount(draft.amount)!,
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

export function saveFailed(state: QuickLineState, message: string): QuickLineState {
  return { ...state, saving: false, message };
}

export function conclude(state: QuickLineState): 'close' | 'save' | 'blocked' | 'ignored' {
  if (!state.open || state.saving) return 'ignored';
  const classification = classifyDraft(state.draft);
  if (classification === 'empty') return 'close';
  return classification === 'complete' ? 'save' : 'blocked';
}

export function afterConcludeSave(): QuickLineState {
  return {
    open: false,
    draft: emptyDraft(),
    saving: false,
    message: null,
    focus: null,
  };
}

export function outsideClick(
  state: QuickLineState,
  inside: boolean,
): QuickLineState | 'ignored' {
  if (!state.open || inside || state.saving) return 'ignored';
  return afterConcludeSave();
}

export function contextChange(state: QuickLineState): {
  allowed: boolean;
  message: string | null;
} {
  if (!state.open) return { allowed: true, message: null };
  return {
    allowed: false,
    message: 'Conclua o cadastro da linha antes de trocar de cartão ou de mês',
  };
}
