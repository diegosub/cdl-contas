import type { ScongApi } from '../../shared/ipc/contracts';

declare global {
  interface Window {
    scongApi: ScongApi;
  }
}

export {};
