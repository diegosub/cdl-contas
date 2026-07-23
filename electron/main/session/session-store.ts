/** In-memory session for V1 (cleared on app restart). */
export class SessionStore {
  private userId: string | null = null;

  login(userId: string): void {
    this.userId = userId;
  }

  logout(): void {
    this.userId = null;
  }

  isAuthenticated(): boolean {
    return this.userId !== null;
  }

  getUserId(): string | null {
    return this.userId;
  }
}
