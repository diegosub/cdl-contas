function pad(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

/** Formats a date using local time as `AAAA-MM-DD-HHmmss`. */
export function formatBackupTimestamp(date: Date): string {
  const year = pad(date.getFullYear(), 4);
  const month = pad(date.getMonth() + 1, 2);
  const day = pad(date.getDate(), 2);
  const hours = pad(date.getHours(), 2);
  const minutes = pad(date.getMinutes(), 2);
  const seconds = pad(date.getSeconds(), 2);
  return `${year}-${month}-${day}-${hours}${minutes}${seconds}`;
}

export type BackupFileKind = 'backup' | 'pre-restore';

export function buildBackupFileName(kind: BackupFileKind, date: Date): string {
  const timestamp = formatBackupTimestamp(date);
  const prefix = kind === 'backup' ? 'syscong-backup' : 'syscong-backup-pre-restore';
  return `${prefix}-${timestamp}.sqlite`;
}
