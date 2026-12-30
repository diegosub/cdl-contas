import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import type {
  CardStatement,
  Category,
  Expense,
  MonthSummary,
  SimpleExpenseRow,
} from '../../../../shared/models';
import {
  afterEnterSave,
  afterConcludeSave,
  beginSave,
  buildCreateInput,
  conclude,
  contextChange,
  missingMessage,
  openLine,
  outsideClick,
  saveFailed,
  type QuickLineDraft,
  type QuickLineState,
} from '../../../../shared/quick-card-expense';
import { CardsApi } from '../../core/api/cards.api';
import { CategoriesApi } from '../../core/api/categories.api';
import { ExpensesApi } from '../../core/api/expenses.api';
import { MonthSummaryApi } from '../../core/api/month-summary.api';
import { SettingsApi } from '../../core/api/settings.api';
import {
  ExpenseCreateModalComponent,
  type ExpenseModalDraft,
  type ExpenseModalMode,
} from './expense-create-modal.component';
import { InvoiceImportModalComponent } from './invoice-import-modal.component';

function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftYearMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

@Component({
  selector: 'app-month-page',
  standalone: true,
  imports: [FormsModule, ExpenseCreateModalComponent, InvoiceImportModalComponent, DragDropModule],
  template: `
    <section class="page month-page">
      <header class="month-nav">
        <button type="button" (click)="prevMonth()" aria-label="Mês anterior">‹</button>
        <h2>{{ yearMonth() }}</h2>
        <button type="button" (click)="nextMonth()" aria-label="Próximo mês">›</button>
        <button type="button" class="add-simple" (click)="openSimpleModal()">
          + Despesa simples
        </button>
      </header>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (summary(); as s) {
        <div class="indicators">
          <div class="ind-grid">
            <label class="ind-cell editable">
              <span class="label">Entrada</span>
              <input
                name="income"
                type="number"
                step="0.01"
                min="0"
                [(ngModel)]="income"
                (blur)="saveSettings()"
                (keydown.enter)="saveSettings()"
              />
            </label>
            <label class="ind-cell editable">
              <span class="label">Limite</span>
              <input
                name="spendingLimit"
                type="number"
                step="0.01"
                min="0"
                [(ngModel)]="spendingLimit"
                (blur)="saveSettings()"
                (keydown.enter)="saveSettings()"
              />
            </label>
            <div class="ind-cell">
              <span class="label">Despesas</span>
              <strong class="value">{{ formatMoney(s.totalExpenses) }}</strong>
            </div>
            <div class="ind-cell">
              <span class="label">Disponível</span>
              <strong class="value" [class.neg]="s.remainingToSpend < 0">
                {{ formatMoney(s.remainingToSpend) }}
              </strong>
            </div>
          </div>
          <div class="ind-side">
            <div class="side-metric">
              <span class="label">Total pago</span>
              <strong>{{ formatMoney(s.totalPaid) }}</strong>
            </div>
            <div class="side-metric" [class.neg]="s.monthSurplus < 0">
              <span class="label">Sobra do mês</span>
              <strong>{{ formatMoney(s.monthSurplus) }}</strong>
            </div>
          </div>
        </div>

        <div class="split">
          <div class="pane left">
            <div class="table-wrap">
              <div class="table-head">
                <span>Descrição</span>
                <span>Data</span>
                <span class="col-amount">Valor</span>
                <span class="col-action"></span>
              </div>
              <ul class="table-body month-list">
                @for (card of s.cardGroups; track card.cardId) {
                  <li
                    class="row clickable"
                    [class.paid]="card.invoicePaid"
                    [class.selected]="selectedCardId() === card.cardId"
                    (click)="selectCard(card.cardId)"
                  >
                    <strong
                      class="col-name"
                      [style.color]="card.cardColor || null"
                    >{{ card.cardName }}</strong>
                    <span class="col-date">{{ card.dueDate }}</span>
                    <span class="col-amount">{{ formatMoney(card.invoiceTotal) }}</span>
                    <div class="col-action">
                      @if (card.invoicePaid) {
                        <button
                          type="button"
                          class="icon-btn unpay"
                          title="Estornar fatura"
                          aria-label="Estornar fatura"
                          (click)="unpayCard(card.cardId, $event)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              d="M6.4 6.4 17.6 17.6M17.6 6.4 6.4 17.6"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2.2"
                              stroke-linecap="round"
                            />
                          </svg>
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="icon-btn pay"
                          title="Pagar fatura"
                          aria-label="Pagar fatura"
                          (click)="payCard(card.cardId, $event)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              d="M5 12.5 10 17.5 19 7.5"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2.2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </svg>
                        </button>
                      }
                    </div>
                  </li>
                }

                @for (exp of s.simpleExpenses; track exp.id) {
                  <li
                    class="row has-remove clickable"
                    [class.paid]="exp.paid"
                    (click)="openEditSimple(exp)"
                  >
                    <button
                      type="button"
                      class="row-remove"
                      title="Excluir despesa"
                      aria-label="Excluir despesa"
                      (click)="confirmDeleteExpense(exp.id, $event)"
                    >
                      ×
                    </button>
                    <strong class="col-name">{{ exp.description }}</strong>
                    <span class="col-date">{{ exp.date }}</span>
                    <span class="col-amount">{{ formatMoney(exp.amount) }}</span>
                    <div class="col-action">
                      @if (exp.paid) {
                        <button
                          type="button"
                          class="icon-btn unpay"
                          title="Marcar como não paga"
                          aria-label="Marcar como não paga"
                          (click)="setSimplePaid(exp.id, false, $event)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              d="M6.4 6.4 17.6 17.6M17.6 6.4 6.4 17.6"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2.2"
                              stroke-linecap="round"
                            />
                          </svg>
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="icon-btn pay"
                          title="Marcar como paga"
                          aria-label="Marcar como paga"
                          (click)="setSimplePaid(exp.id, true, $event)"
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path
                              d="M5 12.5 10 17.5 19 7.5"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2.2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </svg>
                        </button>
                      }
                    </div>
                  </li>
                } @empty {
                  @if (s.cardGroups.length === 0) {
                    <li class="empty">Nenhuma despesa neste mês</li>
                  }
                }
              </ul>
            </div>
          </div>

          <div class="pane right">
            @if (statement(); as st) {
              <div class="table-wrap detail-wrap">
                <header class="detail-head">
                  <div class="detail-title">
                    <div>
                      <h3 [style.color]="st.cardColor || null">{{ st.cardName }}</h3>
                      <p class="meta">
                        Total {{ formatMoney(st.invoiceTotal) }} ·
                        {{ st.invoicePaid ? 'Paga' : 'Em aberto' }} · Venc. {{ st.dueDate }}
                      </p>
                    </div>
                    <div class="detail-actions">
                      <button
                        type="button"
                        class="import-card"
                        [disabled]="st.invoicePaid"
                        (click)="openImportModal()"
                      >
                        Importar CSV
                      </button>
                      @if (!quickLine().open) {
                        <button type="button" class="add-card" (click)="openQuickLine()">
                          + Despesa
                        </button>
                      } @else {
                        <button
                          type="button"
                          class="add-card"
                          data-quick-line-conclude
                          (click)="concludeQuickLine()"
                        >
                          Concluir
                        </button>
                      }
                    </div>
                  </div>
                </header>

                @if (quickLine().open) {
                  <div class="quick-expense-line" (keydown.enter)="saveQuickLine()">
                    <select
                      aria-label="Categoria da despesa"
                      [ngModel]="quickLine().draft.categoryId"
                      (ngModelChange)="updateQuickDraft({ categoryId: $event })"
                      id="quick-card-category"
                    >
                      <option value="">Categoria</option>
                      @for (category of categories(); track category.id) {
                        <option [value]="category.id">{{ category.name }}</option>
                      }
                    </select>
                    <input
                      id="quick-card-description"
                      aria-label="Descrição da despesa"
                      placeholder="Descrição"
                      type="text"
                      [ngModel]="quickLine().draft.description"
                      (ngModelChange)="updateQuickDraft({ description: $event })"
                    />
                    <input
                      aria-label="Valor da despesa"
                      placeholder="Valor"
                      type="text"
                      inputmode="decimal"
                      [ngModel]="quickLine().draft.amount"
                      (ngModelChange)="updateQuickDraft({ amount: $event })"
                    />
                  </div>
                  @if (quickLine().message) {
                    <p class="error quick-expense-line-error" role="alert">
                      {{ quickLine().message }}
                    </p>
                  }
                }

                <div class="table-head">
                  <span aria-hidden="true"></span>
                  <span aria-hidden="true"></span>
                  <span>Descrição</span>
                  <span class="col-amount">Valor</span>
                </div>
                <ul
                  class="table-body detail-list"
                  cdkDropList
                  (cdkDropListDropped)="onExpenseDrop($event)"
                >
                  @for (exp of st.expenses; track exp.id) {
                    <li
                      class="has-remove clickable"
                      [class.has-row-color]="!!exp.rowColor"
                      cdkDrag
                      [style.background]="exp.rowColor || null"
                      (click)="openEditCard(exp)"
                    >
                      <button
                        type="button"
                        class="drag-handle"
                        cdkDragHandle
                        title="Arrastar para reordenar"
                        aria-label="Arrastar para reordenar"
                        (click)="$event.stopPropagation()"
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <circle cx="9" cy="7" r="1.2" fill="currentColor" />
                          <circle cx="15" cy="7" r="1.2" fill="currentColor" />
                          <circle cx="9" cy="12" r="1.2" fill="currentColor" />
                          <circle cx="15" cy="12" r="1.2" fill="currentColor" />
                          <circle cx="9" cy="17" r="1.2" fill="currentColor" />
                          <circle cx="15" cy="17" r="1.2" fill="currentColor" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        class="row-remove"
                        title="Excluir despesa"
                        aria-label="Excluir despesa"
                        (click)="confirmDeleteExpense(exp.id, $event)"
                      >
                        ×
                      </button>
                      <div class="cat-cell">
                        <button
                          type="button"
                          class="cat-swatch"
                          [style.background]="categoryColor(exp.categoryId)"
                          title="Alterar categoria"
                          aria-label="Alterar categoria"
                          (click)="toggleCategoryPicker(exp.id, $event)"
                        ></button>
                        @if (categoryPickerExpenseId() === exp.id) {
                          <div class="cat-picker" role="listbox" (click)="$event.stopPropagation()">
                            @for (cat of categories(); track cat.id) {
                              <button
                                type="button"
                                class="cat-option"
                                (click)="changeExpenseCategory(exp.id, cat.id, $event)"
                              >
                                <span
                                  class="swatch"
                                  [style.background]="cat.color || '#ccc'"
                                ></span>
                                {{ cat.name }}
                              </button>
                            }
                          </div>
                        }
                      </div>
                      <span class="col-name">{{ exp.description }}</span>
                      <span class="col-amount">{{ formatMoney(exp.amount) }}</span>
                    </li>
                  } @empty {
                    <li class="empty">Nenhuma despesa neste ciclo</li>
                  }
                </ul>
              </div>
            } @else {
              <p class="empty-detail">Selecione um cartão para ver a fatura</p>
            }
          </div>
        </div>
      }
    </section>

    @if (importModalOpen() && selectedCardId(); as cardId) {
      <app-invoice-import-modal
        [cardId]="cardId"
        [cardName]="statement()?.cardName ?? null"
        [yearMonth]="yearMonth()"
        (closed)="closeImportModal()"
        (imported)="onInvoiceImported()"
      />
    }

    @if (modalMode() === 'simple' || (modalMode() === 'card' && editingDraft())) {
      @let mode = modalMode()!;
      <app-expense-create-modal
        [mode]="mode"
        [yearMonth]="yearMonth()"
        [cardId]="mode === 'card' ? selectedCardId() : null"
        [cardName]="mode === 'card' ? statement()?.cardName ?? null : null"
        [draft]="editingDraft()"
        (closed)="closeModal()"
        (saved)="onExpenseSaved()"
        (savedAndContinue)="onExpenseSavedAndContinue()"
      />
    }
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .month-page {
      max-width: none;
      width: 100%;
      animation: none;
    }
    .month-nav {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }
    .month-nav h2 {
      margin: 0;
      min-width: 7rem;
      text-align: center;
      font-size: 1.85rem;
    }
    .add-simple,
    .add-card {
      margin-left: auto;
      font-size: 0.88rem;
      font-weight: 650;
      padding: 0.45rem 0.85rem;
      border-radius: 9px;
      border: 1px solid rgba(15, 124, 120, 0.35);
      background: rgba(15, 124, 120, 0.1);
      color: var(--teal-deep);
      cursor: pointer;
    }
    .add-simple:hover,
    .add-card:hover {
      background: rgba(15, 124, 120, 0.18);
    }
    .detail-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
      align-items: center;
    }
    .import-card {
      font-size: 0.82rem;
      font-weight: 650;
      padding: 0.45rem 0.75rem;
      border-radius: 9px;
      border: 1px solid var(--line);
      background: rgba(16, 42, 67, 0.04);
      color: var(--ink-soft);
      cursor: pointer;
    }
    .import-card:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .import-card:hover:not(:disabled) {
      background: rgba(16, 42, 67, 0.08);
    }
    .add-card {
      margin-left: 0;
      flex-shrink: 0;
    }

    .indicators {
      display: grid;
      grid-template-columns: 1fr minmax(10rem, 14rem);
      gap: 0.85rem 1.1rem;
      align-items: stretch;
      width: 100%;
      padding: 1rem 1.15rem;
      border-radius: var(--radius);
      background:
        linear-gradient(135deg, rgba(15, 124, 120, 0.08), transparent 55%),
        var(--surface-strong);
      border: 1px solid var(--line);
      box-shadow: var(--shadow-soft);
      backdrop-filter: blur(10px);
    }
    .ind-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.65rem 1.5rem;
      min-width: 0;
      width: 100%;
    }
    .ind-cell {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      min-width: 0;
    }
    .ind-cell .label,
    .ind-side .label {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--ink-muted);
    }
    .ind-cell .value {
      font-size: 1.05rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--teal-deep);
      line-height: 1.2;
    }
    .ind-cell .value.neg,
    .side-metric.neg strong {
      color: var(--danger);
    }
    .ind-cell.editable input {
      width: 100%;
      font-size: 1.05rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--teal-deep);
      padding: 0.25rem 0.45rem;
      border-radius: 8px;
      border: 1px solid var(--line);
      background: rgba(255, 255, 255, 0.9);
    }
    .ind-side {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 0.85rem;
      padding: 0.75rem 1rem;
      border-radius: var(--radius-sm);
      background: linear-gradient(160deg, rgba(15, 124, 120, 0.16), rgba(15, 124, 120, 0.05));
      border: 1px solid rgba(15, 124, 120, 0.28);
    }
    .side-metric {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .side-metric strong {
      font-size: 1.15rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--teal-deep);
      line-height: 1.1;
    }
    .side-metric + .side-metric {
      padding-top: 0.75rem;
      border-top: 1px solid rgba(15, 124, 120, 0.18);
    }
    .side-metric:last-child strong {
      font-size: 1.35rem;
    }
    .ind-side:has(.side-metric.neg) {
      background: linear-gradient(160deg, rgba(198, 40, 40, 0.12), rgba(198, 40, 40, 0.04));
      border-color: rgba(198, 40, 40, 0.28);
    }
    .ind-side:has(.side-metric.neg) .side-metric + .side-metric {
      border-top-color: rgba(198, 40, 40, 0.2);
    }

    .split {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.15rem;
      align-items: start;
      width: 100%;
    }
    .pane.left,
    .pane.right {
      min-width: 0;
      width: 100%;
    }

    .table-wrap {
      width: 100%;
      border-radius: var(--radius);
      background: var(--surface-strong);
      border: 1px solid var(--line);
      box-shadow: var(--shadow-soft);
      backdrop-filter: blur(10px);
      overflow: hidden;
    }
    .table-head {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) 5.5rem 5.75rem 1.75rem;
      gap: 0.5rem;
      align-items: center;
      padding: 0.45rem 0.75rem;
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: var(--ink-muted);
      background: rgba(16, 42, 67, 0.035);
      border-bottom: 1px solid var(--line);
    }
    .detail-wrap .table-head {
      grid-template-columns: 1.25rem 1.1rem minmax(0, 1fr) 5.75rem;
      padding-right: 1.5rem;
    }
    .table-body {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0;
    }
    .month-list > li.row {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) 5.5rem 5.75rem 1.75rem;
      gap: 0.5rem;
      align-items: center;
      width: 100%;
      padding: 0.38rem 0.75rem;
      font-size: 0.8rem;
      line-height: 1.25;
      border: none;
      border-bottom: 1px solid var(--line);
      border-radius: 0;
      background: transparent;
      flex-wrap: nowrap;
      transition: background 0.14s var(--ease);
    }
    .month-list > li.row:last-child,
    .detail-list > li:last-child {
      border-bottom: none;
    }
    .month-list > li.row.paid {
      background: rgba(34, 160, 107, 0.1);
    }
    .month-list > li.row.clickable {
      cursor: pointer;
    }
    .month-list > li.row.clickable:hover {
      background: rgba(15, 124, 120, 0.06);
    }
    .month-list > li.row.selected {
      background: rgba(37, 99, 235, 0.08);
      box-shadow: inset 3px 0 0 #2563eb;
    }
    .month-list > li.row.selected.paid {
      background: rgba(34, 160, 107, 0.12);
      box-shadow: inset 3px 0 0 #2563eb;
    }
    .month-list > li.row.selected:hover {
      background: rgba(37, 99, 235, 0.11);
    }
    .col-name {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 650;
      font-size: 0.8rem;
    }
    .col-date {
      color: var(--ink-muted);
      font-size: 0.72rem;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .col-amount {
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .table-body .col-amount {
      font-size: 0.8rem;
      font-weight: 700;
      color: var(--teal-deep);
    }
    .col-action {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.45rem;
      height: 1.45rem;
      padding: 0;
      border-radius: 5px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--ink-muted);
      cursor: pointer;
      transition:
        background 0.15s var(--ease),
        border-color 0.15s var(--ease),
        color 0.15s var(--ease);
    }
    .icon-btn svg {
      width: 0.85rem;
      height: 0.85rem;
    }
    .icon-btn.pay:hover {
      color: #15803d;
      border-color: rgba(34, 160, 107, 0.35);
      background: rgba(34, 160, 107, 0.12);
    }
    .icon-btn.unpay:hover {
      color: var(--danger);
      border-color: rgba(198, 40, 40, 0.35);
      background: rgba(198, 40, 40, 0.08);
    }

    .has-remove {
      position: relative;
    }
    .month-list > li.has-remove {
      padding-left: 1.35rem;
    }
    .row-remove {
      position: absolute;
      top: 50%;
      left: 0.2rem;
      transform: translateY(-50%);
      z-index: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1rem;
      height: 1rem;
      padding: 0;
      border: none;
      border-radius: 3px;
      background: transparent;
      color: var(--ink-muted);
      font-size: 0.75rem;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
      opacity: 0;
      transition:
        opacity 0.12s var(--ease),
        color 0.12s var(--ease),
        background 0.12s var(--ease);
    }
    .detail-list > li.has-remove .row-remove {
      left: auto;
      right: 0.25rem;
    }
    .has-remove:hover .row-remove {
      opacity: 0.85;
    }
    .row-remove:hover {
      opacity: 1;
      color: var(--danger);
      background: rgba(198, 40, 40, 0.1);
    }

    .detail-wrap .detail-head {
      padding: 0.7rem 0.85rem 0.55rem;
      border-bottom: 1px solid var(--line);
    }
    .detail-title {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .detail-head h3 {
      margin: 0;
      font-family: var(--font-display);
      font-size: 1.05rem;
      letter-spacing: -0.02em;
    }
    .detail-head .meta {
      margin: 0.2rem 0 0;
      font-size: 0.72rem;
      color: var(--ink-muted);
    }
    .detail-list > li {
      display: grid;
      grid-template-columns: 1.25rem 1.1rem minmax(0, 1fr) 5.75rem;
      gap: 0.5rem;
      align-items: center;
      padding: 0.38rem 1.5rem 0.38rem 0.75rem;
      font-size: 0.8rem;
      line-height: 1.25;
      border: none;
      border-bottom: 1px solid var(--line);
      border-radius: 0;
      background: transparent;
      cursor: pointer;
      transition: background 0.14s var(--ease);
    }
    .detail-list > li.cdk-drag-preview {
      box-shadow: var(--shadow-soft);
      background: var(--surface-strong);
      border-radius: var(--radius-sm);
    }
    .detail-list > li.cdk-drag-placeholder {
      opacity: 0.35;
    }
    .drag-handle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 1.1rem;
      height: 1.1rem;
      padding: 0;
      border: none;
      border-radius: 4px;
      background: transparent;
      color: var(--ink-muted);
      cursor: grab;
      opacity: 0.55;
    }
    .drag-handle svg {
      width: 0.85rem;
      height: 0.85rem;
    }
    .has-remove:hover .drag-handle,
    .drag-handle:hover {
      opacity: 1;
      color: var(--teal-deep);
      background: rgba(15, 124, 120, 0.08);
    }
    .drag-handle:active {
      cursor: grabbing;
    }
    .detail-list > li:hover:not(.has-row-color) {
      background: rgba(15, 124, 120, 0.06);
    }
    .detail-list > li.has-row-color:hover {
      filter: brightness(0.97);
    }
    .detail-list .col-name {
      font-weight: 400;
    }
    .cat-cell {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cat-swatch {
      width: 0.85rem;
      height: 0.85rem;
      padding: 0;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15);
    }
    .cat-swatch:hover {
      transform: scale(1.08);
    }
    .cat-picker {
      position: absolute;
      z-index: 5;
      top: calc(100% + 4px);
      left: 0;
      min-width: 9rem;
      max-height: 12rem;
      overflow: auto;
      padding: 0.25rem;
      border-radius: 8px;
      background: #fff;
      border: 1px solid var(--line);
      box-shadow: var(--shadow-soft);
    }
    .cat-option {
      display: flex;
      align-items: center;
      gap: 0.35rem;
      width: 100%;
      padding: 0.3rem 0.35rem;
      border: none;
      border-radius: 6px;
      background: transparent;
      font-size: 0.78rem;
      text-align: left;
      cursor: pointer;
    }
    .cat-option:hover {
      background: rgba(15, 124, 120, 0.1);
    }
    .cat-option .swatch {
      width: 0.65rem;
      height: 0.65rem;
      border-radius: 3px;
      flex-shrink: 0;
      box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12);
    }
    .table-body > li.empty {
      display: block;
      padding: 0.85rem 0.75rem;
      font-size: 0.8rem;
      color: var(--ink-muted);
      border: none;
      border-radius: 0;
      background: transparent;
      cursor: default;
    }
    .table-body > li.empty:hover {
      background: transparent;
    }
    .empty-detail {
      margin: 0;
      padding: 1.25rem 0.25rem;
      color: var(--ink-muted);
      font-size: 0.92rem;
    }
    .quick-expense-line {
      display: grid;
      grid-template-columns: minmax(7rem, 0.8fr) minmax(10rem, 1.5fr) minmax(7rem, 0.8fr);
      gap: 0.5rem;
      padding: 0.65rem 0.75rem;
      border-bottom: 1px solid var(--line, rgba(40, 50, 55, 0.12));
    }
    .quick-expense-line input,
    .quick-expense-line select {
      min-width: 0;
      padding: 0.5rem 0.6rem;
      border: 1px solid rgba(40, 50, 55, 0.2);
      border-radius: 7px;
      background: var(--surface, #fff);
      color: var(--ink, #222);
      font: inherit;
    }
  `,
})
export class MonthPageComponent implements OnInit, OnDestroy {
  readonly yearMonth = signal(currentYearMonth());
  readonly summary = signal<MonthSummary | null>(null);
  readonly error = signal<string | null>(null);
  readonly selectedCardId = signal<string | null>(null);
  readonly statement = signal<CardStatement | null>(null);
  readonly modalMode = signal<ExpenseModalMode | null>(null);
  readonly editingDraft = signal<ExpenseModalDraft | null>(null);
  readonly importModalOpen = signal(false);
  readonly categories = signal<Category[]>([]);
  readonly categoryPickerExpenseId = signal<string | null>(null);
  readonly quickLine = signal<QuickLineState>({
    open: false,
    draft: { categoryId: '', description: '', amount: '' },
    saving: false,
    message: null,
    focus: null,
  });

  spendingLimit = 0;
  income = 0;

  private readonly documentClickListener = (event: MouseEvent): void => {
    const target = event.target;
    const inside =
      target instanceof Element &&
      target.closest(
        '.quick-expense-line, .quick-expense-line-error, [data-quick-line-conclude]',
      ) !== null;
    const result = outsideClick(this.quickLine(), inside);
    if (result !== 'ignored') this.quickLine.set(result);
  };

  constructor(
    private readonly monthSummaryApi: MonthSummaryApi,
    private readonly settingsApi: SettingsApi,
    private readonly expensesApi: ExpensesApi,
    private readonly cardsApi: CardsApi,
    private readonly categoriesApi: CategoriesApi,
    private readonly router: Router,
    private readonly route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    document.addEventListener('click', this.documentClickListener, true);
    const fromQuery = this.route.snapshot.queryParamMap.get('yearMonth');
    if (fromQuery && /^\d{4}-\d{2}$/.test(fromQuery)) {
      this.yearMonth.set(fromQuery);
    }
    const cardFromQuery = this.route.snapshot.queryParamMap.get('cardId');
    if (cardFromQuery) {
      this.selectedCardId.set(cardFromQuery);
    }
    void this.refresh();
    void this.loadCategories();
  }

  ngOnDestroy(): void {
    document.removeEventListener('click', this.documentClickListener, true);
  }

  formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  prevMonth(): void {
    if (!this.allowQuickLineContextChange()) return;
    this.yearMonth.set(shiftYearMonth(this.yearMonth(), -1));
    this.selectedCardId.set(null);
    void this.refresh();
  }

  nextMonth(): void {
    if (!this.allowQuickLineContextChange()) return;
    this.yearMonth.set(shiftYearMonth(this.yearMonth(), 1));
    this.selectedCardId.set(null);
    void this.refresh();
  }

  selectCard(cardId: string): void {
    if (!this.allowQuickLineContextChange()) return;
    this.selectedCardId.set(cardId);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { yearMonth: this.yearMonth(), cardId },
      replaceUrl: true,
    });
    void this.loadStatement();
  }

  async refresh(): Promise<void> {
    this.error.set(null);
    const result = await this.monthSummaryApi.get({ yearMonth: this.yearMonth() });
    if (!result.ok) {
      this.error.set(result.error.message);
      this.summary.set(null);
      this.statement.set(null);
      return;
    }
    this.summary.set(result.data);
    this.spendingLimit = result.data.spendingLimit;
    this.income = result.data.income;
    const settings = await this.settingsApi.get();
    if (settings.ok) {
      this.spendingLimit = settings.data.spendingLimit;
      this.income = settings.data.income;
    }

    const groups = result.data.cardGroups;
    const current = this.selectedCardId();
    const stillThere = current && groups.some((g) => g.cardId === current);
    if (groups.length === 0) {
      this.selectedCardId.set(null);
      this.statement.set(null);
    } else if (!stillThere) {
      this.selectedCardId.set(groups[0].cardId);
      void this.loadStatement();
    } else {
      void this.loadStatement();
    }
  }

  async loadStatement(): Promise<void> {
    const cardId = this.selectedCardId();
    if (!cardId) {
      this.statement.set(null);
      return;
    }
    const result = await this.cardsApi.getStatement({
      cardId,
      yearMonth: this.yearMonth(),
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      this.statement.set(null);
      return;
    }
    this.statement.set(result.data);
  }

  async saveSettings(): Promise<void> {
    this.error.set(null);
    const result = await this.settingsApi.update({
      spendingLimit: Number(this.spendingLimit),
      income: Number(this.income),
      dueAlertDays: 1,
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.refresh();
  }

  async setSimplePaid(id: string, paid: boolean, event?: Event): Promise<void> {
    event?.stopPropagation();
    this.error.set(null);
    const result = await this.expensesApi.markPaid({ id, paid });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.refresh();
  }

  async payCard(cardId: string, event: Event): Promise<void> {
    event.stopPropagation();
    if (!this.allowQuickLineContextChange()) return;
    this.error.set(null);
    this.selectedCardId.set(cardId);
    const result = await this.cardsApi.payInvoice({
      cardId,
      yearMonth: this.yearMonth(),
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.refresh();
  }

  async unpayCard(cardId: string, event: Event): Promise<void> {
    event.stopPropagation();
    if (!this.allowQuickLineContextChange()) return;
    this.error.set(null);
    this.selectedCardId.set(cardId);
    const result = await this.cardsApi.unpayInvoice({
      cardId,
      yearMonth: this.yearMonth(),
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.refresh();
  }

  openSimpleModal(): void {
    this.editingDraft.set(null);
    this.modalMode.set('simple');
  }

  openQuickLine(): void {
    this.quickLine.set(openLine());
    requestAnimationFrame(() => document.getElementById('quick-card-description')?.focus());
  }

  updateQuickDraft(update: Partial<QuickLineDraft>): void {
    const current = this.quickLine();
    if (current.saving) return;
    this.quickLine.set({ ...current, draft: { ...current.draft, ...update } });
  }

  async saveQuickLine(): Promise<void> {
    const current = this.quickLine();
    const cardId = this.selectedCardId();
    if (!cardId || !current.open) return;
    const message = missingMessage(current.draft);
    if (message) {
      this.quickLine.set({ ...current, message });
      return;
    }
    const saving = beginSave(current);
    if (saving === 'ignored') return;
    this.quickLine.set(saving);
    const result = await this.expensesApi.create(
      buildCreateInput(current.draft, cardId, this.yearMonth()),
    );
    if (!result.ok) {
      this.quickLine.set(saveFailed(saving, result.error.message));
      return;
    }
    this.quickLine.set(afterEnterSave(saving));
    setTimeout(() => document.getElementById('quick-card-category')?.focus());
    await this.refresh();
  }

  async concludeQuickLine(): Promise<void> {
    const current = this.quickLine();
    const action = conclude(current);
    if (action === 'ignored') return;
    if (action === 'close') {
      this.quickLine.set(afterConcludeSave());
      return;
    }
    if (action === 'blocked') {
      this.quickLine.set({ ...current, message: missingMessage(current.draft) });
      return;
    }

    const cardId = this.selectedCardId();
    if (!cardId) return;
    const saving = beginSave(current);
    if (saving === 'ignored') return;
    this.quickLine.set(saving);
    const result = await this.expensesApi.create(
      buildCreateInput(current.draft, cardId, this.yearMonth()),
    );
    if (!result.ok) {
      this.quickLine.set(saveFailed(saving, result.error.message));
      return;
    }
    this.quickLine.set(afterConcludeSave());
    await this.refresh();
  }

  categoryColor(categoryId: string): string {
    return this.categories().find((c) => c.id === categoryId)?.color ?? '#ccc';
  }

  async loadCategories(): Promise<void> {
    const result = await this.categoriesApi.list();
    if (result.ok) this.categories.set(result.data);
  }

  toggleCategoryPicker(expenseId: string, event: Event): void {
    event.stopPropagation();
    const current = this.categoryPickerExpenseId();
    this.categoryPickerExpenseId.set(current === expenseId ? null : expenseId);
  }

  async changeExpenseCategory(expenseId: string, categoryId: string, event: Event): Promise<void> {
    event.stopPropagation();
    this.categoryPickerExpenseId.set(null);
    this.error.set(null);
    const result = await this.expensesApi.update(expenseId, { categoryId });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.loadStatement();
  }

  openImportModal(): void {
    if (!this.allowQuickLineContextChange()) return;
    if (!this.selectedCardId()) {
      this.error.set('Selecione um cartão');
      return;
    }
    this.importModalOpen.set(true);
  }

  private allowQuickLineContextChange(): boolean {
    const state = this.quickLine();
    const result = contextChange(state);
    if (!result.allowed) {
      this.quickLine.set({ ...state, message: result.message });
      return false;
    }
    return true;
  }

  closeImportModal(): void {
    this.importModalOpen.set(false);
  }

  async onInvoiceImported(): Promise<void> {
    this.closeImportModal();
    await this.refresh();
  }

  openEditSimple(exp: SimpleExpenseRow): void {
    this.editingDraft.set({
      id: exp.id,
      date: exp.date,
      description: exp.description,
      amount: exp.amount,
      categoryId: exp.categoryId,
      paid: exp.paid,
      recurring: exp.recurring,
    });
    this.modalMode.set('simple');
  }

  openEditCard(exp: Expense): void {
    this.categoryPickerExpenseId.set(null);
    this.editingDraft.set({
      id: exp.id,
      date: exp.date,
      description: exp.description,
      amount: exp.amount,
      categoryId: exp.categoryId,
      paid: exp.paid,
      recurring: exp.recurring,
      rowColor: exp.rowColor,
    });
    this.modalMode.set('card');
  }

  closeModal(): void {
    this.modalMode.set(null);
    this.editingDraft.set(null);
  }

  async onExpenseSaved(): Promise<void> {
    this.closeModal();
    await this.refresh();
  }

  async onExpenseSavedAndContinue(): Promise<void> {
    await this.refresh();
  }

  async confirmDeleteExpense(id: string, event?: Event): Promise<void> {
    event?.stopPropagation();
    if (!window.confirm('Deseja realmente excluir esta despesa?')) {
      return;
    }
    this.error.set(null);
    const result = await this.expensesApi.delete(id);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    await this.refresh();
  }

  async onExpenseDrop(event: CdkDragDrop<Expense[]>): Promise<void> {
    const st = this.statement();
    const cardId = this.selectedCardId();
    if (!st || !cardId || event.previousIndex === event.currentIndex) {
      return;
    }

    const expenses = [...st.expenses];
    moveItemInArray(expenses, event.previousIndex, event.currentIndex);
    this.statement.set({ ...st, expenses });

    this.error.set(null);
    const result = await this.cardsApi.reorderExpenses({
      cardId,
      yearMonth: this.yearMonth(),
      expenseIds: expenses.map((e) => e.id),
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      await this.loadStatement();
      return;
    }
    this.statement.set(result.data);
  }
}
