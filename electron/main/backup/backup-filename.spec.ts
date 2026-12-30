import { describe, expect, it } from 'vitest';
import { buildBackupFileName, formatBackupTimestamp } from './backup-filename';

// Constructed via local Date fields (not an ISO/UTC string) so the expected
// output is deterministic regardless of the machine's timezone.
const FIXED_DATE = new Date(2026, 7, 1, 8, 56, 12);

describe('formatBackupTimestamp', () => {
  it('produces exactly AAAA-MM-DD-HHmmss for a fixed injected date', () => {
    expect(formatBackupTimestamp(FIXED_DATE)).toBe('2026-08-01-085612');
  });
});

describe('buildBackupFileName', () => {
  it("returns scong-backup-<ts>.sqlite for kind 'backup'", () => {
    expect(buildBackupFileName('backup', FIXED_DATE)).toBe(
      'scong-backup-2026-08-01-085612.sqlite',
    );
  });

  it("returns scong-backup-pre-restore-<ts>.sqlite for kind 'pre-restore'", () => {
    expect(buildBackupFileName('pre-restore', FIXED_DATE)).toBe(
      'scong-backup-pre-restore-2026-08-01-085612.sqlite',
    );
  });
});
