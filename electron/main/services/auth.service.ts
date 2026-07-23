import type { DatabaseGateway } from '../db/database-gateway';
import type { SessionStore } from '../session/session-store';

type UserRow = {
  id: string;
  username: string;
  password: string;
};

export class AuthService {
  constructor(
    private readonly db: DatabaseGateway,
    private readonly session: SessionStore,
  ) {}

  login(input: { username: string; password: string }): { ok: boolean } {
    const row = this.db
      .getDb()
      .prepare(`SELECT id, username, password FROM users WHERE username = ?`)
      .get(input.username) as UserRow | undefined;

    if (!row || row.password !== input.password) {
      return { ok: false };
    }

    this.session.login(row.id);
    return { ok: true };
  }

  logout(): { ok: true } {
    this.session.logout();
    return { ok: true };
  }

  isAuthenticated(): boolean {
    return this.session.isAuthenticated();
  }
}
