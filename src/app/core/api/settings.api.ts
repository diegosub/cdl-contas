import { Injectable } from '@angular/core';
import type { SettingsUpdateInput } from '../../../../shared/ipc/contracts';
import type { Settings } from '../../../../shared/models';
import type { IpcResult } from '../../../../shared/ipc/result';

@Injectable({ providedIn: 'root' })
export class SettingsApi {
  get(): Promise<IpcResult<Settings>> {
    return window.scongApi.settings.get();
  }

  update(input: SettingsUpdateInput): Promise<IpcResult<Settings>> {
    return window.scongApi.settings.update(input);
  }
}
