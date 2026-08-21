const logger = NcDebug.initLogger()
export class AliasMapper {
  private aliasMap = new Map<string, unknown>()

  generateAlias(key: unknown): string {
	logger.debug(`>>> Entering generateAlias(key=${key})`);
    const alias = Math.random().toString(36).substring(2, 15)
    this.aliasMap.set(alias, key)
	logger.debug(`generateAlias(key=${key}): alias → ${alias}`);
	logger.debug(`<<< Exiting generateAlias(key=${key})`);
    return alias
  }

  getAlias(alias: string): unknown {
	logger.debug(`>>> Entering getAlias(alias=${alias})`);
	logger.debug(`<<< Exiting getAlias(alias=${alias})`);
    return this.aliasMap.get(alias)
  }

  clear() {
	logger.debug('>>> Entering clear()');
    this.aliasMap.clear()
	logger.debug('<<< Exiting clear()');
  }

  async process<T extends Record<string, unknown>>(
    data: Record<string, T>,
    processor: (key: unknown, value: T) => void | Promise<void>,
  ): Promise<void> {
    for (const [alias, value] of Object.entries(data)) {
	logger.debug(`>>> Entering process(data=${data},processor=${processor})`);
      const originalKey = this.getAlias(alias)
      if (originalKey !== undefined) {
		logger.debug(`process(data=${data},processor=${processor}): originalKey → ${originalKey}`);
        await processor(originalKey, value)
      }
		logger.debug(`<<< Exiting process(data=${data},processor=${processor})`);
    }
  }
}
