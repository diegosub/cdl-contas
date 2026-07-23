import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DatabaseGateway } from '../db/database-gateway';
import { SessionStore } from '../session/session-store';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let dbPath: string;
  let gateway: DatabaseGateway;
  let session: SessionStore;
  let auth: AuthService;

  beforeEach(() => {
    dbPath = path.join(os.tmpdir(), `syscong-auth-${Date.now()}-${Math.random()}.sqlite`);
    gateway = new DatabaseGateway();
    gateway.open(dbPath);
    gateway.migrate();
    session = new SessionStore();
    auth = new AuthService(gateway, session);
  });

  afterEach(() => {
    gateway.close();
    for (const suffix of ['', '-wal', '-shm']) {
      const p = dbPath + suffix;
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('logs in with admin/123 and sets session', () => {
    expect(auth.isAuthenticated()).toBe(false);
    const result = auth.login({ username: 'admin', password: '123' });
    expect(result).toEqual({ ok: true });
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('rejects invalid credentials without creating a session', () => {
    const result = auth.login({ username: 'admin', password: 'wrong' });
    expect(result).toEqual({ ok: false });
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('logout clears the session', () => {
    auth.login({ username: 'admin', password: '123' });
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.logout()).toEqual({ ok: true });
    expect(auth.isAuthenticated()).toBe(false);
  });
});
