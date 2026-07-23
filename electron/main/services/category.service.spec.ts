import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { CategoryService } from './category.service';

describe('CategoryService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let categories: CategoryService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-cat-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    categories = new CategoryService(gateway);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('creates a category with name and optional color', () => {
    const created = categories.create({ name: 'Alimentação', color: '#ff0000' });
    expect(created.id).toBeTruthy();
    expect(created.name).toBe('Alimentação');
    expect(created.color).toBe('#ff0000');
    expect(created.deletedAt).toBeNull();
    expect(created.createdAt).toBeTruthy();
    expect(created.updatedAt).toBeTruthy();
  });

  it('updates category name and color and persists', () => {
    const created = categories.create({ name: 'Antes', color: '#111111' });
    const updated = categories.update(created.id, { name: 'Depois', color: '#222222' });
    expect(updated.name).toBe('Depois');
    expect(updated.color).toBe('#222222');
    expect(categories.getById(created.id)).toEqual(updated);
  });

  it('list returns only non-deleted categories', () => {
    const a = categories.create({ name: 'A' });
    const b = categories.create({ name: 'B' });
    categories.delete(a.id);

    const listed = categories.list();
    expect(listed.map((c) => c.id)).toEqual([b.id]);
    expect(listed.every((c) => c.deletedAt === null)).toBe(true);
  });

  it('delete soft-deletes by setting deletedAt', () => {
    const created = categories.create({ name: 'Temp' });
    categories.delete(created.id);

    expect(categories.list()).toHaveLength(0);
    const row = categories.getById(created.id, { includeDeleted: true });
    expect(row).not.toBeNull();
    expect(row!.deletedAt).not.toBeNull();
  });

  it('getById resolves soft-deleted categories when includeDeleted is true', () => {
    const created = categories.create({ name: 'Histórica' });
    categories.delete(created.id);

    expect(categories.getById(created.id)).toBeNull();
    expect(categories.getById(created.id, { includeDeleted: false })).toBeNull();

    const resolved = categories.getById(created.id, { includeDeleted: true });
    expect(resolved).not.toBeNull();
    expect(resolved!.name).toBe('Histórica');
    expect(resolved!.deletedAt).not.toBeNull();
  });
});
