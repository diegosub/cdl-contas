import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { Category } from '../../../../shared/models';
import { CategoriesApi } from '../../core/api/categories.api';

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="page">
      <h2>Categorias</h2>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      <form class="form" (ngSubmit)="save()">
        <label>
          Nome
          <input name="name" [(ngModel)]="name" required />
        </label>
        <label>
          Cor (opcional)
          <input name="color" [(ngModel)]="color" placeholder="#rrggbb" />
        </label>
        <div class="actions">
          <button type="submit">{{ editingId ? 'Salvar' : 'Criar' }}</button>
          @if (editingId) {
            <button type="button" (click)="cancelEdit()">Cancelar</button>
          }
        </div>
      </form>

      <ul class="list">
        @for (cat of items(); track cat.id) {
          <li>
            <span class="swatch" [style.background]="cat.color || '#ccc'"></span>
            <span class="name">{{ cat.name }}</span>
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
    .page {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      max-width: 560px;
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      font-size: 0.9rem;
    }
    input {
      padding: 0.5rem;
      font-size: 1rem;
    }
    .actions {
      display: flex;
      gap: 0.5rem;
    }
    button {
      cursor: pointer;
      padding: 0.4rem 0.75rem;
    }
    .list {
      list-style: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    li {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .swatch {
      width: 1rem;
      height: 1rem;
      border-radius: 2px;
      border: 1px solid #bbb;
    }
    .name {
      flex: 1;
    }
    .empty {
      color: #666;
    }
    .error {
      color: #b00020;
      margin: 0;
    }
  `,
})
export class CategoriesPageComponent implements OnInit {
  readonly items = signal<Category[]>([]);
  readonly error = signal<string | null>(null);

  name = '';
  color = '';
  editingId: string | null = null;

  constructor(private readonly api: CategoriesApi) {}

  ngOnInit(): void {
    void this.refresh();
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
