import { v4 as uuidv4 } from 'uuid';
import type { Category } from '../../../shared/models';
import type { CategoryCreateInput, CategoryUpdateInput } from '../../../shared/ipc/contracts';
import type { DatabaseGateway } from '../db/database-gateway';

type CategoryRow = {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

function mapRow(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export class CategoryService {
  constructor(private readonly db: DatabaseGateway) {}

  list(): Category[] {
    const rows = this.db
      .getDb()
      .prepare(
        `SELECT id, name, color, createdAt, updatedAt, deletedAt
         FROM categories WHERE deletedAt IS NULL ORDER BY name COLLATE NOCASE`,
      )
      .all() as CategoryRow[];
    return rows.map(mapRow);
  }

  getById(id: string, opts?: { includeDeleted?: boolean }): Category | null {
    const includeDeleted = opts?.includeDeleted === true;
    const row = (
      includeDeleted
        ? this.db
            .getDb()
            .prepare(
              `SELECT id, name, color, createdAt, updatedAt, deletedAt FROM categories WHERE id = ?`,
            )
            .get(id)
        : this.db
            .getDb()
            .prepare(
              `SELECT id, name, color, createdAt, updatedAt, deletedAt
               FROM categories WHERE id = ? AND deletedAt IS NULL`,
            )
            .get(id)
    ) as CategoryRow | undefined;
    return row ? mapRow(row) : null;
  }

  create(input: CategoryCreateInput): Category {
    const now = new Date().toISOString();
    const id = uuidv4();
    const color = input.color ?? null;
    this.db
      .getDb()
      .prepare(
        `INSERT INTO categories (id, name, color, createdAt, updatedAt, deletedAt)
         VALUES (?, ?, ?, ?, ?, NULL)`,
      )
      .run(id, input.name, color, now, now);
    return this.getById(id)!;
  }

  update(id: string, input: CategoryUpdateInput): Category {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Category not found: ${id}`);
    }
    const name = input.name ?? existing.name;
    const color = input.color !== undefined ? input.color : existing.color;
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(
        `UPDATE categories SET name = ?, color = ?, updatedAt = ? WHERE id = ? AND deletedAt IS NULL`,
      )
      .run(name, color, now, id);
    return this.getById(id)!;
  }

  delete(id: string): void {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Category not found: ${id}`);
    }
    const now = new Date().toISOString();
    this.db
      .getDb()
      .prepare(`UPDATE categories SET deletedAt = ?, updatedAt = ? WHERE id = ? AND deletedAt IS NULL`)
      .run(now, now, id);
  }
}
