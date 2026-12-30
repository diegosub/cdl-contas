import { Injectable } from '@angular/core';
import type { BackupRestoreInput } from '../../../../shared/ipc/contracts';
import type { IpcResult } from '../../../../shared/ipc/result';
import type {
  BackupChooseFolderResult,
  BackupChooseRestoreFileResult,
  BackupCreateResult,
  BackupStatus,
} from '../../../../shared/ipc/contracts';

@Injectable({ providedIn: 'root' })
export class BackupApi {
  getStatus(): Promise<IpcResult<BackupStatus>> {
    return window.scongApi.backup.getStatus();
  }

  chooseFolder(): Promise<IpcResult<BackupChooseFolderResult>> {
    return window.scongApi.backup.chooseFolder();
  }

  createBackup(): Promise<IpcResult<BackupCreateResult>> {
    return window.scongApi.backup.createBackup();
  }

  chooseRestoreFile(): Promise<IpcResult<BackupChooseRestoreFileResult>> {
    return window.scongApi.backup.chooseRestoreFile();
  }

  executeRestore(input: BackupRestoreInput): Promise<IpcResult<{ ok: true }>> {
    return window.scongApi.backup.executeRestore(input);
  }

  openBackupFolder(): Promise<IpcResult<{ ok: true }>> {
    return window.scongApi.backup.openBackupFolder();
  }
}
