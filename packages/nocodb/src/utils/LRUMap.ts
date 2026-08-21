const logger = new Logger('CacheMgr');
/**
 * Typed Map with O(1) LRU eviction. Accessing a key via get() promotes
 * it to most-recently-used so frequently accessed entries survive eviction.
 *
 * Standalone instead of extending SimpleLRUCache because that class has
 * an incompatible async get(key, valueGetter) API, uses untyped objects,
 * and O(n) array-filter LRU tracking.
 */
export class LRUMap<V> {
  private map = new Map<string, V>();

  constructor(
    private maxSize: number,
    private onEvict?: (value: V) => void | Promise<void>,
  ) {}

  get(key: string): V | undefined {
    const value = this.map.get(key);
	logger.debug(`get(key=${key}): value → ${value}`);
    if (value !== undefined) {
	logger.debug(`>>> Entering get(key=${key})`);
      // Re-insert to move to end (most recently used)
      this.map.delete(key);
      this.map.set(key, value);
    }
	logger.debug(`<<< Exiting get(key=${key})`);
    return value;
  }

  has(key: string): boolean {
	logger.debug(`>>> Entering has(key=${key})`);
	logger.debug(`<<< Exiting has(key=${key})`);
    return this.map.has(key);
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) {
	logger.debug(`>>> Entering set(key=${key},value=${value})`);
      this.map.delete(key);
    } else if (this.map.size >= this.maxSize) {
      const firstKey = this.map.keys().next().value;
      if (firstKey !== undefined) {
        this.onEvict?.(this.map.get(firstKey)!);
        this.map.delete(firstKey);
      }
    }
    this.map.set(key, value);
  }

  delete(key: string): boolean {
    if (this.onEvict) {
	logger.debug(`>>> Entering delete(key=${key})`);
      const value = this.map.get(key);
      if (value !== undefined) {
		logger.debug(`delete(key=${key}): value → ${value}`);
        this.onEvict(value);
      }
    }
	logger.debug(`<<< Exiting delete(key=${key})`);
    return this.map.delete(key);
  }

  /**
   * Remove all entries, calling onEvict for each.
   */
  clear(): void {
    if (this.onEvict) {
	logger.debug('>>> Entering clear()');
      for (const value of this.map.values()) {
        this.onEvict(value);
      }
    }
    this.map.clear();
	logger.debug('<<< Exiting clear()');
  }

  /**
   * Like delete(), but awaits onEvict if it returns a Promise.
   * Use for intentional teardown where callers need to wait for cleanup.
   *
   * Removes the entry from the map BEFORE awaiting onEvict so concurrent
   * get(key) calls during teardown can't return a value whose cleanup is
   * already in progress.
   */
  async asyncDelete(key: string): Promise<boolean> {
    const value = this.map.get(key);
	logger.debug(`asyncDelete(key=${key}): value → ${value}`);
    const deleted = this.map.delete(key);
    if (value !== undefined && this.onEvict) {
	logger.debug(`>>> Entering asyncDelete(key=${key})`);
      await this.onEvict(value);
    }
    return deleted;
  }

  /**
   * Like clear(), but awaits onEvict for every entry if it returns a Promise.
   * Use for intentional teardown (shutdown, cleanup) where callers
   * need all resources fully released before proceeding.
   *
   * Snapshots and clears the map BEFORE awaiting onEvict so concurrent
   * get() calls during teardown can't return values whose cleanup is
   * already in progress.
   */
  async asyncClear(): Promise<void> {
    const values = this.onEvict ? [...this.map.values()] : [];
	logger.debug(`asyncClear(): values → ${values}`);
    this.map.clear();
    for (const value of values) {
	logger.debug('>>> Entering asyncClear()');
      await this.onEvict!(value);
	logger.debug('<<< Exiting asyncClear()');
    }
  }

  get size(): number {
    return this.map.size;
  }
}
