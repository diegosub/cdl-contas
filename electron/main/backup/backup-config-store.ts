import fs from 'node:fs';
import path from 'node:path';

export interface BackupConfig {
  backupFolderPath: string | null;
  lastBackupAt: string | null;
}

const DEFAULTS: BackupConfig = { backupFolderPath: null, lastBackupAt: null };

/** Reads/writes backup settings as JSON outside the SQLite DB (see spec AD "outside_db"). */
export class BackupConfigStore {
  constructor(private readonly configPath: string) {}

  get(): BackupConfig {
    try {
      const raw = fs.readFileSync(this.configPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<BackupConfig>;
      return {
        backupFolderPath:
          typeof parsed.backupFolderPath === 'string' ? parsed.backupFolderPath : null,
        lastBackupAt: typeof parsed.lastBackupAt === 'string' ? parsed.lastBackupAt : null,
      };
    } catch {
      return { ...DEFAULTS };
    }
  }

  setBackupFolder(folderPath: string): void {
    this.write({ ...this.get(), backupFolderPath: folderPath });
  }

  setLastBackupAt(iso: string): void {
    this.write({ ...this.get(), lastBackupAt: iso });
  }

  private write(config: BackupConfig): void {
    fs.mkdirSync(path.dirname(this.configPath), { recursive: true });
    fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
  }
}
