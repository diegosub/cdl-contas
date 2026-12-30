import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { BackupConfigStore } from './backup/backup-config-store';
import { BackupService } from './backup/backup.service';
import { recoverFromInterruptedRestore } from './backup/restore-recovery';
import { DatabaseGateway } from './db/database-gateway';
import { registerIpcHandlers } from './ipc/register';
import { AuthService } from './services/auth.service';
import { CardService } from './services/card.service';
import { CategoryService } from './services/category.service';
import { DashboardService } from './services/dashboard.service';
import { ExpenseService } from './services/expense.service';
import { MonthSummaryService } from './services/month-summary.service';
import { SettingsService } from './services/settings.service';
import { UnimedReceiptService } from './services/unimed-receipt.service';
import { SessionStore } from './session/session-store';

const gateway = new DatabaseGateway();
const session = new SessionStore();
const auth = new AuthService(gateway, session);
const categories = new CategoryService(gateway);
const cards = new CardService(gateway, categories);
const expenses = new ExpenseService(gateway, cards);
const settings = new SettingsService(gateway);
const monthSummary = new MonthSummaryService(gateway, expenses, cards, settings);
const dashboard = new DashboardService(gateway, cards);
const unimed = new UnimedReceiptService(gateway);

let backupConfigStore: BackupConfigStore | null = null;
let backupService: BackupService | null = null;

/** Override via SYSCONG_DB_PATH for tests / local tooling. */
export function resolveDbPath(): string {
  if (process.env['SYSCONG_DB_PATH']) {
    return process.env['SYSCONG_DB_PATH'];
  }
  return path.join(app.getPath('userData'), 'syscong.sqlite');
}

/** Override via SYSCONG_BACKUP_CONFIG_PATH for tests / local tooling. */
export function resolveBackupConfigPath(): string {
  if (process.env['SYSCONG_BACKUP_CONFIG_PATH']) {
    return process.env['SYSCONG_BACKUP_CONFIG_PATH'];
  }
  return path.join(app.getPath('userData'), 'backup-config.json');
}

export function resolveFallbackBackupFolder(): string {
  return path.join(app.getPath('userData'), 'backups');
}

export function bootDatabase(dbPath = resolveDbPath()): DatabaseGateway {
  recoverFromInterruptedRestore(dbPath);
  gateway.open(dbPath);
  gateway.migrate();
  return gateway;
}

function ensureBackupService(dbPath: string): BackupService {
  if (!backupConfigStore) {
    backupConfigStore = new BackupConfigStore(resolveBackupConfigPath());
  }
  if (!backupService) {
    backupService = new BackupService(gateway, backupConfigStore, {
      dbPath,
      fallbackBackupFolder: resolveFallbackBackupFolder(),
    });
  }
  return backupService;
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // Sandboxed preload cannot require app modules (shared/ipc/contracts).
      // Security model remains contextIsolation + no nodeIntegration (AD-002).
      sandbox: false,
    },
  });

  win.maximize();

  const indexHtml = path.join(__dirname, '../../../dist/syscong/browser/index.html');
  void win.loadFile(indexHtml);
}

app.whenReady().then(() => {
  const dbPath = resolveDbPath();
  bootDatabase(dbPath);
  registerIpcHandlers({
    auth,
    categories,
    cards,
    expenses,
    settings,
    monthSummary,
    dashboard,
    backup: ensureBackupService(dbPath),
    unimed,
  });
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  gateway.close();
});
