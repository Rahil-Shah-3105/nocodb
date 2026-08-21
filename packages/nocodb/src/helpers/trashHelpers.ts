const logger = new Logger('CacheMgr');
const DAY_MS = 86_400_000;

export function computeCleanupDueAt(
  deletedAtIso: string,
  retentionDays: number,
): string | null {
  if (retentionDays < 0) return null;
  return new Date(
    new Date(deletedAtIso).getTime() + retentionDays * DAY_MS,
  ).toISOString();
}

export function parseTrashRetentionEnv(raw: string | undefined): number | null {
logger.debug(`>>> Entering parseTrashRetentionEnv(raw=${raw})`);
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
logger.debug(`parseTrashRetentionEnv(raw=${raw}): n → ${n}`);
  if (!Number.isFinite(n) || n < -1) return null;
logger.debug(`<<< Exiting parseTrashRetentionEnv(raw=${raw})`);
  return n;
}
