import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { DatabaseGateway } from './db/database-gateway';
import { registerIpcHandlers } from './ipc/register';
import { AccountService } from './services/account.service';
import { AuthService } from './services/auth.service';
import { CardService } from './services/card.service';
import { CategoryService } from './services/category.service';
import { DashboardService } from './services/dashboard.service';
import { ExpenseService } from './services/expense.service';
import { MonthSummaryService } from './services/month-summary.service';
import { SettingsService } from './services/settings.service';
import { SessionStore } from './session/session-store';

const gateway = new DatabaseGateway();
const session = new SessionStore();
const auth = new AuthService(gateway, session);
const categories = new CategoryService(gateway);
const accounts = new AccountService(gateway);
const cards = new CardService(gateway, accounts);
const expenses = new ExpenseService(gateway, accounts, cards);
const settings = new SettingsService(gateway);
const monthSummary = new MonthSummaryService(gateway, expenses, cards, settings);
const dashboard = new DashboardService(gateway, cards);

/** Override via SYSCONG_DB_PATH for tests / local tooling. */
export function resolveDbPath(): string {
  if (process.env['SYSCONG_DB_PATH']) {
    return process.env['SYSCONG_DB_PATH'];
  }
  return path.join(app.getPath('userData'), 'syscong.sqlite');
}

export function bootDatabase(dbPath = resolveDbPath()): DatabaseGateway {
  gateway.open(dbPath);
  gateway.migrate();
  return gateway;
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

  const indexHtml = path.join(__dirname, '../../../dist/syscong/browser/index.html');
  void win.loadFile(indexHtml);
}

app.whenReady().then(() => {
  bootDatabase();
  registerIpcHandlers({
    auth,
    categories,
    accounts,
    cards,
    expenses,
    settings,
    monthSummary,
    dashboard,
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
