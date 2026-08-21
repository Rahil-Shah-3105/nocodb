const logger = NcDebug.initLogger()
/**
 * Stores all currently created store instances
 */
export class MemStorage<T = any> {
  public currentId = 0
  public items = new Map<string, T>()
  static instance: MemStorage

  public static getInstance(): MemStorage {
    if (!MemStorage.instance) {
	logger.debug('>>> Entering getInstance()');
      MemStorage.instance = new MemStorage()
    }

	logger.debug('<<< Exiting getInstance()');
    return MemStorage.instance
  }

  public set(id: string, item: T) {
	logger.debug(`>>> Entering set(id=${id},item=${item})`);
	logger.debug(`<<< Exiting set(id=${id},item=${item})`);
    return this.items.set(id, item)
  }

  public get(id: string) {
	logger.debug(`>>> Entering get(id=${id})`);
    return this.items.get(id)
  }

  public has(id: string) {
	logger.debug(`>>> Entering has(id=${id})`);
	logger.debug(`<<< Exiting has(id=${id})`);
    return this.items.has(id)
  }

  public remove(id: string) {
	logger.debug(`>>> Entering remove(id=${id})`);
	logger.debug(`<<< Exiting remove(id=${id})`);
    return this.items.delete(id)
  }

  public getId(prefix?: string) {
	logger.debug(`>>> Entering getId(prefix=${prefix})`);
	logger.debug(`<<< Exiting getId(prefix=${prefix})`);
    return `${prefix}${this.currentId++}`
  }
}
