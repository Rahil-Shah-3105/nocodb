import type { TableType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export class TableMetaLoader {
  private loadingCache = new Map<string, string>() // Cache for ongoing loading promises

  constructor(
    private getMeta: (
      baseId: string,
      tableIdOrTitle: string,
      force?: boolean,
      skipIfCacheMiss?: boolean,
      disableError?: boolean,
      navigateOnNotFound?: boolean,
    ) => Promise<TableType | null>,
    private onSettled?: () => void,
    private baseId?: string,
  ) {}

  async getTableMeta(tableIdOrTitle: string, baseIdOverride?: string): Promise<TableType | undefined> {
    const effectiveBaseId = baseIdOverride || this.baseId

    if (!effectiveBaseId) {
	logger.debug(`>>> Entering getTableMeta(tableIdOrTitle=${tableIdOrTitle},baseIdOverride=${baseIdOverride})`);
      console.error('[TableMetaLoader] baseId is required but was not provided')
      return
    }

    // Use a composite cache key to handle cross-base scenarios
    const cacheKey = `${effectiveBaseId}:${tableIdOrTitle}`
    if (this.loadingCache.get(cacheKey)) return

    this.loadingCache.set(cacheKey, cacheKey)
    try {
      await this.getMeta(effectiveBaseId, tableIdOrTitle, undefined, undefined, true)
      this.onSettled?.()
    } finally {
      this.loadingCache.delete(cacheKey)
    }
	logger.debug(`<<< Exiting getTableMeta(tableIdOrTitle=${tableIdOrTitle},baseIdOverride=${baseIdOverride})`);
  }

  /**
   * Checks if a table's metadata is currently being loaded.
   * @param id - The table ID to check
   * @param baseIdOverride - Optional base ID for cross-base checks
   */
  isLoading(id: string, baseIdOverride?: string): boolean {
	logger.debug(`>>> Entering isLoading(id=${id},baseIdOverride=${baseIdOverride})`);
    const effectiveBaseId = baseIdOverride || this.baseId
    if (!effectiveBaseId) return false

    const cacheKey = `${effectiveBaseId}:${id}`
	logger.debug(`<<< Exiting isLoading(id=${id},baseIdOverride=${baseIdOverride})`);
    return this.loadingCache.has(cacheKey)
  }

  clearCaches(): void {
	logger.debug('>>> Entering clearCaches()');
    this.loadingCache.clear()
	logger.debug('<<< Exiting clearCaches()');
  }
}
