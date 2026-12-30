import { Component, input, output, signal } from '@angular/core';
import type { InvoiceImportPreview } from '../../../../shared/models';
import { CardsApi } from '../../core/api/cards.api';

@Component({
  selector: 'app-invoice-import-modal',
  standalone: true,
  template: `
    <div class="backdrop" (click)="close()" role="presentation"></div>
    <div
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-label="Importar fatura por CSV"
      (click)="$event.stopPropagation()"
    >
      <header class="dialog-head">
        <h3>Importar fatura (CSV)</h3>
        <button type="button" class="close" (click)="close()" aria-label="Fechar">×</button>
      </header>

      @if (cardName()) {
        <p class="hint">Cartão: <strong>{{ cardName() }}</strong> · Fatura {{ yearMonth() }}</p>
      }

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (!preview()) {
        <div class="pick">
          <label class="file">
            Arquivo CSV
            <input type="file" accept=".csv,text/csv" (change)="onFileSelected($event)" />
          </label>
          <p class="help">
            Cabeçalho: <code>data;descricao;categoria;valor</code> (datas AAAA-MM-DD, valor 229,01)
          </p>
          <button type="button" class="example-btn" (click)="downloadExampleCsv()">
            Baixar planilha de exemplo
          </button>
          <p class="example-hint">
            O modelo usa datas do mês {{ yearMonth() }}; ajuste-as ao período da fatura se a prévia
            indicar erro.
          </p>
        </div>
      } @else {
        @if (preview(); as p) {
          <div class="summary">
            <p>
              Período da fatura: {{ p.periodStart }} a {{ p.periodEnd }}
            </p>
            <p>
              Serão removidos <strong>{{ p.willDeleteCount }}</strong> itens
              ({{ formatMoney(p.willDeleteTotal) }}).
              @if (p.keptCount > 0) {
                Permanecerão <strong>{{ p.keptCount }}</strong> recorrentes
                ({{ formatMoney(p.keptTotal) }}).
              }
            </p>
            @if (p.willCreateOthersCategory) {
              <p class="note">A categoria <strong>OUTROS</strong> será criada na importação.</p>
            }
            @if (p.invoicePaid) {
              <p class="error">Fatura paga: importação bloqueada.</p>
            }
          </div>

          @if (p.errors.length > 0) {
            <ul class="errors" role="alert">
              @for (e of p.errors; track e.line + e.message) {
                <li>Linha {{ e.line }}: {{ e.message }}</li>
              }
            </ul>
          }

          <div class="table-wrap">
            <div class="table-head">
              <span>Data</span>
              <span>Descrição</span>
              <span>Categoria</span>
              <span class="col-amount">Valor</span>
            </div>
            <ul class="table-body">
              @for (row of p.rows; track row.line) {
                <li>
                  <span>{{ row.date }}</span>
                  <span class="desc">{{ row.description }}</span>
                  <span class="cat">
                    <span
                      class="swatch"
                      [style.background]="row.categoryColor || '#ccc'"
                      [title]="row.categoryName"
                    ></span>
                    {{ row.categoryName }}
                    @if (row.fellBackToOthers) {
                      <em class="muted">(era "{{ row.categoryInformed }}")</em>
                    }
                  </span>
                  <span class="col-amount">{{ formatMoney(row.amount) }}</span>
                </li>
              }
            </ul>
          </div>

          <footer class="totals">
            <span>Total CSV: {{ formatMoney(p.csvTotal) }}</span>
            <span>Total final: {{ formatMoney(p.finalTotal) }}</span>
          </footer>
        }
      }

      <div class="actions">
        <button type="button" class="example-btn subtle" (click)="downloadExampleCsv()">
          Baixar planilha de exemplo
        </button>
        @if (preview()) {
          <button type="button" (click)="clearPreview()">Trocar arquivo</button>
          <button
            type="button"
            class="primary"
            [disabled]="!preview()?.canCommit || committing()"
            (click)="commit()"
          >
            Concluir importação
          </button>
        }
        <button type="button" (click)="close()">Cancelar</button>
      </div>
    </div>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: grid;
      place-items: center;
      padding: 1rem;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgba(16, 42, 67, 0.62);
    }
    .dialog {
      position: relative;
      z-index: 1;
      width: min(40rem, 100%);
      max-height: min(92vh, 44rem);
      overflow: auto;
      padding: 1.25rem 1.35rem;
      border-radius: 16px;
      background: #fff;
      border: 1px solid rgba(16, 42, 67, 0.1);
      box-shadow: 0 24px 48px rgba(16, 42, 67, 0.22);
    }
    .dialog-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.75rem;
    }
    .dialog-head h3 {
      margin: 0;
      font-family: var(--font-display);
    }
    .close {
      border: none;
      background: transparent;
      font-size: 1.4rem;
      cursor: pointer;
    }
    .hint {
      font-size: 0.88rem;
      margin: 0 0 0.75rem;
      padding: 0.5rem 0.65rem;
      border-radius: 8px;
      background: rgba(15, 124, 120, 0.08);
    }
    .help {
      font-size: 0.8rem;
      color: var(--ink-muted);
    }
    .example-btn {
      margin-top: 0.65rem;
      padding: 0.4rem 0.75rem;
      font-size: 0.82rem;
      font-weight: 650;
      border-radius: 8px;
      border: 1px solid rgba(15, 124, 120, 0.35);
      background: rgba(15, 124, 120, 0.1);
      color: var(--teal-deep);
      cursor: pointer;
    }
    .example-btn:hover {
      background: rgba(15, 124, 120, 0.18);
    }
    .example-btn.subtle {
      margin-top: 0;
    }
    .example-hint {
      margin: 0.45rem 0 0;
      font-size: 0.75rem;
      color: var(--ink-muted);
    }
    .file input {
      display: block;
      margin-top: 0.35rem;
    }
    .summary {
      font-size: 0.85rem;
      margin-bottom: 0.65rem;
    }
    .note {
      color: var(--teal-deep);
    }
    .errors {
      margin: 0 0 0.75rem;
      padding-left: 1.1rem;
      font-size: 0.82rem;
      color: var(--danger);
    }
    .table-wrap {
      border: 1px solid var(--line);
      border-radius: var(--radius-sm);
      overflow: hidden;
    }
    .table-head,
    .table-body > li {
      display: grid;
      grid-template-columns: 5.5rem 1fr minmax(6rem, 8rem) 5.5rem;
      gap: 0.35rem;
      align-items: center;
      padding: 0.35rem 0.5rem;
      font-size: 0.78rem;
    }
    .table-head {
      font-weight: 700;
      text-transform: uppercase;
      font-size: 0.62rem;
      background: rgba(16, 42, 67, 0.04);
    }
    .table-body {
      list-style: none;
      margin: 0;
      padding: 0;
      max-height: 16rem;
      overflow: auto;
    }
    .table-body > li {
      border-top: 1px solid var(--line);
    }
    .desc {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cat {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      min-width: 0;
    }
    .swatch {
      width: 0.75rem;
      height: 0.75rem;
      border-radius: 3px;
      flex-shrink: 0;
      box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12);
    }
    .muted {
      font-size: 0.7rem;
      color: var(--ink-muted);
    }
    .col-amount {
      text-align: right;
      font-variant-numeric: tabular-nums;
      font-weight: 650;
    }
    .totals {
      display: flex;
      justify-content: space-between;
      margin-top: 0.65rem;
      font-size: 0.85rem;
      font-weight: 700;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-top: 1rem;
      padding-top: 0.75rem;
      border-top: 1px solid var(--line);
    }
    .primary {
      background: var(--teal-deep);
      color: #fff;
      border: none;
      padding: 0.45rem 0.85rem;
      border-radius: 8px;
      cursor: pointer;
    }
    .primary:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `,
})
export class InvoiceImportModalComponent {
  readonly cardId = input.required<string>();
  readonly cardName = input<string | null>(null);
  readonly yearMonth = input.required<string>();

  readonly closed = output<void>();
  readonly imported = output<void>();

  readonly preview = signal<InvoiceImportPreview | null>(null);
  readonly error = signal<string | null>(null);
  readonly committing = signal(false);

  private csvText = '';

  constructor(private readonly cardsApi: CardsApi) {}

  formatMoney(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  close(): void {
    this.closed.emit();
  }

  downloadExampleCsv(): void {
    const ym = this.yearMonth();
    const csv = buildExampleInvoiceCsv(ym);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `fatura-exemplo-${ym}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.error.set(null);
    this.csvText = await file.text();
    const result = await this.cardsApi.importInvoicePreview({
      cardId: this.cardId(),
      yearMonth: this.yearMonth(),
      csvText: this.csvText,
    });
    if (!result.ok) {
      this.error.set(result.error.message);
      this.preview.set(null);
      return;
    }
    this.preview.set(result.data);
  }

  clearPreview(): void {
    this.preview.set(null);
    this.csvText = '';
    this.error.set(null);
  }

  async commit(): Promise<void> {
    if (!this.csvText || !this.preview()?.canCommit) return;
    this.committing.set(true);
    this.error.set(null);
    const result = await this.cardsApi.importInvoiceCommit({
      cardId: this.cardId(),
      yearMonth: this.yearMonth(),
      csvText: this.csvText,
    });
    this.committing.set(false);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.imported.emit();
  }
}

function buildExampleInvoiceCsv(yearMonth: string): string {
  return [
    'data;descricao;categoria;valor',
    `${yearMonth}-01;Supermercado;Alimentação;229,01`,
    `${yearMonth}-08;Combustível;Transporte;189,90`,
    `${yearMonth}-15;Estorno compra anterior;OUTROS;-25,00`,
  ].join('\n');
}