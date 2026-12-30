import { Injectable, signal } from '@angular/core';
import type { AuthLoginData } from '../../../../shared/ipc/contracts';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly authenticated = signal(false);

  isAuthenticated(): boolean {
    return this.authenticated();
  }

  async login(username: string, password: string): Promise<IpcResult<AuthLoginData>> {
    const result = await window.scongApi.auth.login({ username, password });
    if (result.ok && result.data.ok) {
      this.authenticated.set(true);
    } else {
      this.authenticated.set(false);
    }
    return result;
  }

  async logout(): Promise<void> {
    try {
      await window.scongApi.auth.logout();
    } finally {
      this.authenticated.set(false);
    }
  }
}
