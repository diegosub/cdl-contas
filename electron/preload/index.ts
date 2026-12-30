import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannels, type SyscongApi } from '../../shared/ipc/contracts';

const api: SyscongApi = {
  auth: {
    login: (input) => ipcRenderer.invoke(IpcChannels.auth.login, input),
    logout: () => ipcRenderer.invoke(IpcChannels.auth.logout),
  },
  categories: {
    list: () => ipcRenderer.invoke(IpcChannels.categories.list),
    create: (input) => ipcRenderer.invoke(IpcChannels.categories.create, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.categories.update, id, input),
    delete: (id) => ipcRenderer.invoke(IpcChannels.categories.delete, id),
  },
  cards: {
    list: () => ipcRenderer.invoke(IpcChannels.cards.list),
    create: (input) => ipcRenderer.invoke(IpcChannels.cards.create, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.cards.update, id, input),
    delete: (id) => ipcRenderer.invoke(IpcChannels.cards.delete, id),
    getStatement: (input) => ipcRenderer.invoke(IpcChannels.cards.getStatement, input),
    payInvoice: (input) => ipcRenderer.invoke(IpcChannels.cards.payInvoice, input),
    unpayInvoice: (input) => ipcRenderer.invoke(IpcChannels.cards.unpayInvoice, input),
    reorderExpenses: (input) => ipcRenderer.invoke(IpcChannels.cards.reorderExpenses, input),
    importInvoicePreview: (input) =>
      ipcRenderer.invoke(IpcChannels.cards.importInvoicePreview, input),
    importInvoiceCommit: (input) => ipcRenderer.invoke(IpcChannels.cards.importInvoiceCommit, input),
  },
  expenses: {
    list: (filter) => ipcRenderer.invoke(IpcChannels.expenses.list, filter),
    create: (input) => ipcRenderer.invoke(IpcChannels.expenses.create, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.expenses.update, id, input),
    delete: (id) => ipcRenderer.invoke(IpcChannels.expenses.delete, id),
    markPaid: (input) => ipcRenderer.invoke(IpcChannels.expenses.markPaid, input),
  },
  settings: {
    get: () => ipcRenderer.invoke(IpcChannels.settings.get),
    update: (input) => ipcRenderer.invoke(IpcChannels.settings.update, input),
  },
  monthSummary: {
    get: (input) => ipcRenderer.invoke(IpcChannels.monthSummary.get, input),
  },
  dashboard: {
    lastSixMonths: (input) => ipcRenderer.invoke(IpcChannels.dashboard.lastSixMonths, input),
    categoriesByMonth: (input) =>
      ipcRenderer.invoke(IpcChannels.dashboard.categoriesByMonth, input),
    expensesByCategory: (input) =>
      ipcRenderer.invoke(IpcChannels.dashboard.expensesByCategory, input),
  },
  backup: {
    getStatus: () => ipcRenderer.invoke(IpcChannels.backup.getStatus),
    chooseFolder: () => ipcRenderer.invoke(IpcChannels.backup.chooseFolder),
    createBackup: () => ipcRenderer.invoke(IpcChannels.backup.createBackup),
    chooseRestoreFile: () => ipcRenderer.invoke(IpcChannels.backup.chooseRestoreFile),
    executeRestore: (input) => ipcRenderer.invoke(IpcChannels.backup.executeRestore, input),
    openBackupFolder: () => ipcRenderer.invoke(IpcChannels.backup.openBackupFolder),
  },
  unimed: {
    ensure: () => ipcRenderer.invoke(IpcChannels.unimed.ensure),
    list: () => ipcRenderer.invoke(IpcChannels.unimed.list),
    inform: (input) => ipcRenderer.invoke(IpcChannels.unimed.inform, input),
    undo: (input) => ipcRenderer.invoke(IpcChannels.unimed.undo, input),
  },
};

contextBridge.exposeInMainWorld('syscongApi', api);
