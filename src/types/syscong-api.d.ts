import type { SyscongApi } from '../../shared/ipc/contracts';

declare global {
  interface Window {
    syscongApi: SyscongApi;
  }
}

export {};
