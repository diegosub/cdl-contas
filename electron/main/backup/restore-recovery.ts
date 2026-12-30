import fs from 'node:fs';

interface RestoreMarker {
  safetyBackupPath: string;
}

export function restoreMarkerPath(dbPath: string): string {
  return `${dbPath}.restore-in-progress.json`;
}

export function writeRestoreMarker(dbPath: string, safetyBackupPath: string): void {
  const marker: RestoreMarker = { safetyBackupPath };
  fs.writeFileSync(restoreMarkerPath(dbPath), JSON.stringify(marker));
}

export function clearRestoreMarker(dbPath: string): void {
  const markerPath = restoreMarkerPath(dbPath);
  if (fs.existsSync(markerPath)) {
    fs.unlinkSync(markerPath);
  }
}

export function removeWalSidecars(dbPath: string): void {
  for (const suffix of ['-wal', '-shm']) {
    const sidecarPath = `${dbPath}${suffix}`;
    if (fs.existsSync(sidecarPath)) {
      fs.unlinkSync(sidecarPath);
    }
  }
}

/**
 * Self-heals a restore that crashed mid-flight: if a marker from a previous
 * restore attempt is present, restores `dbPath` from the referenced safety
 * backup (when it still exists) and always clears the marker afterwards.
 * Best-effort and never throws — safe to call unconditionally on boot.
 */
export function recoverFromInterruptedRestore(dbPath: string): void {
  const markerPath = restoreMarkerPath(dbPath);
  if (!fs.existsSync(markerPath)) return;

  try {
    const raw = fs.readFileSync(markerPath, 'utf-8');
    const marker = JSON.parse(raw) as Partial<RestoreMarker>;
    if (marker.safetyBackupPath && fs.existsSync(marker.safetyBackupPath)) {
      fs.copyFileSync(marker.safetyBackupPath, dbPath);
    }
  } catch {
    // Best-effort: fall through to clearing the marker regardless.
  } finally {
    clearRestoreMarker(dbPath);
  }
}
