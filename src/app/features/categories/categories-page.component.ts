import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Category } from '../../../../shared/models';
import { CategoriesApi } from '../../core/api/categories.api';
import { UI_COLOR_PALETTE } from '../../shared/color-palette';

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page categories-page">
      <h2>Categorias</h2>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <form class="form category-form" (ngSubmit)="save()">
        <div class="form-main">
          <label>
            Nome
            <input name="name" [(ngModel)]="name" required />
          </label>
          <div class="actions">
            <button type="submit">{{ editingId ? 'Salvar' : 'Criar' }}</button>
            @if (editingId) {
              <button type="button" (click)="cancelEdit()">Cancelar</button>
            }
          </div>
        </div>

        <fieldset class="color-field">
          <legend>Cor (opcional)</legend>
          <div class="palette" role="listbox" aria-label="Cores">
            <button
              type="button"
              class="swatch-btn none"
              role="option"
              [attr.aria-selected]="color === ''"
              [class.selected]="color === ''"
              title="Sem cor"
              (click)="selectColor('')"
            >
              <span class="slash" aria-hidden="true"></span>
            </button>
            @for (c of colors; track c) {
              <button
                type="button"
                class="swatch-btn"
                role="option"
                [attr.aria-selected]="color === c"
                [class.selected]="color === c"
                [style.background]="c"
                [title]="c"
                (click)="selectColor(c)"
              ></button>
            }
            @if (customColor(); as custom) {
              <button
                type="button"
                class="swatch-btn selected"
                role="option"
                aria-selected="true"
                [style.background]="custom"
                title="Cor atual"
                (click)="selectColor(custom)"
              ></button>
            }
          </div>
        </fieldset>
      </form>

      <ul class="list">
        @for (cat of items(); track cat.id) {
          <li>
            <span class="swatch" [style.background]="cat.color || '#ccc'"></span>
            <span class="name" [style.color]="cat.color || null">{{ cat.name }}</span>
            <button type="button" (click)="startEdit(cat)">Editar</button>
            <button type="button" (click)="remove(cat)">Excluir</button>
          </li>
        } @empty {
          <li class="empty">Nenhuma categoria cadastrada.</li>
        }
      </ul>
    </section>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .categories-page {
      max-width: none;
      width: 100%;
      animation: none;
    }
    .category-form {
      display: grid;
      grid-template-columns: minmax(14rem, 22rem) 1fr;
      gap: 1.25rem 1.75rem;
      align-items: start;
      width: 100%;
    }
    .form-main {
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
      min-width: 0;
    }
    .color-field {
      margin: 0;
      padding: 0;
      border: none;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      min-width: 0;
      width: 100%;
    }
    .color-field legend {
      padding: 0;
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--ink-soft);
    }
    .palette {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(2.15rem, 1fr));
      gap: 0.5rem;
      width: 100%;
    }
    .swatch-btn {
      width: 100%;
      aspect-ratio: 1;
      min-height: 2.15rem;
      padding: 0;
      border-radius: 8px;
      border: 2px solid transparent;
      box-shadow: inset 0 0 0 1px rgba(16, 42, 67, 0.18);
      cursor: pointer;
    }
    .swatch-btn.selected {
      border-color: var(--ink);
      box-shadow:
        0 0 0 2px rgba(255, 255, 255, 0.95),
        0 0 0 4px rgba(16, 42, 67, 0.35);
    }
    .swatch-btn.none {
      position: relative;
      background: #fff;
      overflow: hidden;
    }
    .swatch-btn.none .slash {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top right,
        transparent calc(50% - 1px),
        #c62828 50%,
        transparent calc(50% + 1px)
      );
    }
    .swatch {
      width: 1.05rem;
      height: 1.05rem;
      border-radius: 6px;
      border: 1px solid var(--line-strong);
      flex-shrink: 0;
    }
    .name {
      flex: 1;
      font-weight: 600;
    }
    @media (max-width: 720px) {
      .category-form {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class CategoriesPageComponent implements OnInit {
  readonly items = signal<Category[]>([]);
  readonly error = signal<string | null>(null);
  readonly colors = UI_COLOR_PALETTE;

  name = '';
  color = '';
  editingId: string | null = null;

  constructor(private readonly api: CategoriesApi) {}

  ngOnInit(): void {
    void this.refresh();
  }

  selectColor(value: string): void {
    this.color = value;
  }

  customColor(): string | null {
    if (!this.color) return null;
    return (UI_COLOR_PALETTE as readonly string[]).includes(this.color) ? null : this.color;
  }

  async refresh(): Promise<void> {
    this.error.set(null);
    const result = await this.api.list();
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.items.set(result.data);
  }

  startEdit(cat: Category): void {
    this.editingId = cat.id;
    this.name = cat.name;
    this.color = cat.color ?? '';
  }

  cancelEdit(): void {
    this.editingId = null;
    this.name = '';
    this.color = '';
  }

  async save(): Promise<void> {
    this.error.set(null);
    const colorValue = this.color.trim() === '' ? null : this.color.trim();
    const result = this.editingId
      ? await this.api.update(this.editingId, { name: this.name.trim(), color: colorValue })
      : await this.api.create({ name: this.name.trim(), color: colorValue });
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    this.cancelEdit();
    await this.refresh();
  }

  async remove(cat: Category): Promise<void> {
    this.error.set(null);
    const result = await this.api.delete(cat.id);
    if (!result.ok) {
      this.error.set(result.error.message);
      return;
    }
    if (this.editingId === cat.id) {
      this.cancelEdit();
    }
    await this.refresh();
  }
}
