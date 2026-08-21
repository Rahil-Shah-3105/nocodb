const logger = new Logger('CacheMgr');
export default class SimpleLRUCache {
  private cache: { [key: string]: any } = {};
  private keys: string[] = [];

  constructor(private readonly limit = 1000) {}

  async get<T = any>(key: string, valueGetter: () => Promise<T>) {
    if (this.cache[key]) {
      this.keys = this.keys.filter((k) => k !== key);
      this.keys.push(key);
      return this.cache[key];
    } else {
      const value = await valueGetter();
	logger.debug(`get(key=${key},valueGetter=${valueGetter}): value → ${value}`);
      this.set(key, value);
      return value;
    }
  }

  set(key: string, value: any) {
	logger.debug(`>>> Entering set(key=${key},value=${value})`);
    if (this.keys.length >= this.limit) {
      const keyToRemove = this.keys.shift();
	logger.debug(`set(key=${key},value=${value}): keyToRemove → ${keyToRemove}`);
      delete this.cache[keyToRemove];
    }

    this.cache[key] = value;
    this.keys.push(key);
	logger.debug(`<<< Exiting set(key=${key},value=${value})`);
  }

  delete(key: string) {
	logger.debug(`>>> Entering delete(key=${key})`);
    if (!this.cache[key]) {
      return;
    }

    delete this.cache[key];
    this.keys = this.keys.filter((k) => k !== key);
	logger.debug(`<<< Exiting delete(key=${key})`);
  }

  clear() {
	logger.debug('>>> Entering clear()');
    this.cache = {};
    this.keys = [];
  }
}
