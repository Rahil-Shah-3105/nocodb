import RedisCacheMgr from './RedisCacheMgr';
import RedisMockCacheMgr from './RedisMockCacheMgr';
import { isCacheBypassed } from './cacheBypassScope';
import type { NcContext } from 'nocodb-sdk';
import type CacheMgr from './CacheMgr';
const logger = new Logger('CacheMgr');
import { CACHE_PREFIX, CacheGetType } from '~/utils/globals';
import { getRedisURL } from '~/helpers/redisHelpers';

type CacheContext = NcContext | 'root';

function cacheContext(context: CacheContext) {
logger.debug(`>>> Entering cacheContext(context=${context})`);
  if (context === 'root') {
logger.debug(`<<< Exiting cacheContext(context=${context})`);
    return `root`;
  }
  return `${context.workspace_id || 'nc'}:${context.base_id || 'nc'}`;
}

export default class NocoCache {
  private static client: CacheMgr;
  private static cacheDisabled: boolean;
  private static prefix: string;

  public static get isCacheDisabled(): boolean {
    return this.cacheDisabled;
  }

  public static init() {
	logger.debug('>>> Entering init()');
    this.cacheDisabled = (process.env.NC_DISABLE_CACHE || false) === 'true';
    if (this.cacheDisabled) {
      return;
    }
    if (getRedisURL()) {
      this.client = new RedisCacheMgr(getRedisURL());
    } else {
      this.client = new RedisMockCacheMgr();
    }

    // TODO(cache): fetch orgs once it's implemented
    const orgs = 'noco';
    this.prefix = `${CACHE_PREFIX}:${orgs}`;
	logger.debug(`init(): orgs → ${orgs}`);
  }

  public static disableCache() {
	logger.debug('>>> Entering disableCache()');
    this.cacheDisabled = true;
	logger.debug(`disableCache(): this.cacheDisabled → ${this.cacheDisabled}`);
  }

  public static enableCache() {
	logger.debug('>>> Entering enableCache()');
    // return to default value
    this.cacheDisabled = (process.env.NC_DISABLE_CACHE || false) === 'true';
	logger.debug('<<< Exiting enableCache()');
  }

  public static async set(context: CacheContext, key, value): Promise<boolean> {
	logger.debug(`>>> Entering set(context=${context},key=${key},value=${value})`);
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve(true);
	logger.debug(`<<< Exiting set(context=${context},key=${key},value=${value})`);
    return this.client.set(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      value,
    );
  }

  public static async setExpiring(
    context: CacheContext,
    key,
    value,
    expireSeconds,
  ): Promise<boolean> {
	logger.debug(`>>> Entering setExpiring(context=${context},key=${key},value=${value},expireSeconds=${expireSeconds})`);
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve(true);
	logger.debug(`<<< Exiting setExpiring(context=${context},key=${key},value=${value},expireSeconds=${expireSeconds})`);
    return this.client.setExpiring(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      value,
      expireSeconds,
    );
  }

  public static async setIfNotExist(
    context: CacheContext,
    key: string,
    value: string,
    expireSeconds: number,
  ): Promise<boolean> {
	logger.debug(`>>> Entering setIfNotExist(context=${context},key=${key},value=${value},expireSeconds=${expireSeconds})`);
    if (this.cacheDisabled) return Promise.resolve(true);
	logger.debug(`<<< Exiting setIfNotExist(context=${context},key=${key},value=${value},expireSeconds=${expireSeconds})`);
    return this.client.setIfNotExist(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      value,
      expireSeconds,
    );
  }

  public static async incrby(
    context: CacheContext,
    key,
    value,
  ): Promise<boolean> {
	logger.debug(`>>> Entering incrby(context=${context},key=${key},value=${value})`);
    if (this.cacheDisabled) return Promise.resolve(true);
	logger.debug(`<<< Exiting incrby(context=${context},key=${key},value=${value})`);
    return this.client.incrby(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      value,
    );
  }

  // cache-disabled fallback returns the caller's own delta — for counters
  // where callers expect a numeric running total, not a boolean success flag.
  public static async incrbyExpiring(
    context: CacheContext,
    key: string,
    value: number,
    expireSeconds: number,
  ): Promise<number> {
	logger.debug(`>>> Entering incrbyExpiring(context=${context},key=${key},value=${value},expireSeconds=${expireSeconds})`);
    if (this.cacheDisabled) return Promise.resolve(value);
	logger.debug(`<<< Exiting incrbyExpiring(context=${context},key=${key},value=${value},expireSeconds=${expireSeconds})`);
    return this.client.incrbyExpiring(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      value,
      expireSeconds,
    );
  }

  public static async get(context: CacheContext, key, type): Promise<any> {
    if (this.cacheDisabled || isCacheBypassed()) {
	logger.debug(`>>> Entering get(context=${context},key=${key},type=${type})`);
      if (type === CacheGetType.TYPE_ARRAY) return Promise.resolve([]);
      else if (type === CacheGetType.TYPE_OBJECT) return Promise.resolve(null);
      return Promise.resolve(null);
    }
	const _startApi_get = Date.now();
	logger.debug(`<<< Exiting get(context=${context},key=${key},type=${type})`);
    return this.client.get(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      type,
    );
  }

  public static async del(context: CacheContext, key): Promise<boolean> {
	logger.debug(`>>> Entering del(context=${context},key=${key})`);
    if (this.cacheDisabled) return Promise.resolve(true);
    if (Array.isArray(key))
      return this.client.del(
        key.map((k) => `${this.prefix}:${cacheContext(context)}:${k}`),
      );
    return this.client.del(`${this.prefix}:${cacheContext(context)}:${key}`);
  }

  public static async getList(
    context: CacheContext,
    scope: string,
    subKeys: string[],
    orderBy?: {
      key: string;
      dir?: 'asc' | 'desc';
      isString?: boolean;
    },
  ): Promise<{
    list: any[];
    isNoneList: boolean;
  }> {
    if (this.cacheDisabled || isCacheBypassed())
      return Promise.resolve({
        list: [],
        isNoneList: false,
      });
    return this.client.getList(
      `${this.prefix}:${cacheContext(context)}:${scope}`,
      subKeys,
      orderBy,
    );
  }

  public static async setList(
    context: CacheContext,
    scope: string,
    subListKeys: string[],
    list: any[],
    props: string[] = [],
  ): Promise<boolean> {
	logger.debug(`>>> Entering setList(context=${context},scope=${scope},subListKeys=${subListKeys},list=${list},props=${props})`);
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve(true);
	logger.debug(`<<< Exiting setList(context=${context},scope=${scope},subListKeys=${subListKeys},list=${list},props=${props})`);
    return this.client.setList(
      `${this.prefix}:${cacheContext(context)}:${scope}`,
      subListKeys,
      list,
      props,
    );
  }

  public static async deepDel(
    context: CacheContext,
    key: string,
    direction: string,
  ): Promise<boolean> {
	logger.debug(`>>> Entering deepDel(context=${context},key=${key},direction=${direction})`);
    if (this.cacheDisabled) return Promise.resolve(true);
	logger.debug(`<<< Exiting deepDel(context=${context},key=${key},direction=${direction})`);
    return this.client.deepDel(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      direction,
    );
  }

  public static async appendToList(
    context: CacheContext,
    scope: string,
    subListKeys: string[],

    key: string,
  ): Promise<boolean> {
	logger.debug(`>>> Entering appendToList(context=${context},scope=${scope},subListKeys=${subListKeys},key=${key})`);
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve(true);
	logger.debug(`<<< Exiting appendToList(context=${context},scope=${scope},subListKeys=${subListKeys},key=${key})`);
    return this.client.appendToList(
      `${this.prefix}:${cacheContext(context)}:${scope}`,
      subListKeys,
      `${this.prefix}:${cacheContext(context)}:${key}`,
    );
  }

  public static async update(
    context: CacheContext,
    key: string,
    updateObj: Record<string, any>,
  ): Promise<boolean> {
	logger.debug(`>>> Entering update(context=${context},key=${key},updateObj=${updateObj})`);
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve(true);
	logger.debug(`<<< Exiting update(context=${context},key=${key},updateObj=${updateObj})`);
    return this.client.update(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      updateObj,
    );
  }

  public static async setHash(
    context: CacheContext,
    key: string,
    hash: Record<string, any>,
    options: {
      ttl?: number;
    } = {},
  ): Promise<boolean> {
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve(true);
    if (Object.keys(hash).length === 0) {
      return;
    }
    return !!this.client.setHash(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      hash,
      options,
    );
  }

  public static async getHash(
    context: CacheContext,
    key: string,
  ): Promise<Record<string, string | number>> {
	logger.debug(`>>> Entering getHash(context=${context},key=${key})`);
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve({});
	logger.debug(`<<< Exiting getHash(context=${context},key=${key})`);
    return this.client.getHash(
      `${this.prefix}:${cacheContext(context)}:${key}`,
    );
  }

  public static async getHashField(
    context: CacheContext,
    key: string,
    field: string,
  ): Promise<string> {
	logger.debug(`>>> Entering getHashField(context=${context},key=${key},field=${field})`);
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve(null);
	logger.debug(`<<< Exiting getHashField(context=${context},key=${key},field=${field})`);
    return this.client.getHashField(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      field,
    );
  }

  public static async setHashField(
    context: CacheContext,
    key: string,
    field: string,
    value: string | number,
  ): Promise<boolean> {
	logger.debug(`>>> Entering setHashField(context=${context},key=${key},field=${field},value=${value})`);
    if (this.cacheDisabled || isCacheBypassed()) return Promise.resolve(true);
    // Await so write errors surface to callers instead of becoming a detached
    // unhandled rejection. Return `true` on success — hset returns the count of
    // *newly added* fields (0 on overwrite), so `!!(await …)` would wrongly
    // report a successful overwrite as `false`.
    await this.client.setHashField(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      field,
      value,
    );
	logger.debug(`<<< Exiting setHashField(context=${context},key=${key},field=${field},value=${value})`);
    return true;
  }

  public static async incrHashField(
    context: CacheContext,
    key: string,
    field: string,
    value: number,
  ): Promise<number> {
	logger.debug(`>>> Entering incrHashField(context=${context},key=${key},field=${field},value=${value})`);
    if (this.cacheDisabled) return Promise.resolve(0);
	logger.debug(`<<< Exiting incrHashField(context=${context},key=${key},field=${field},value=${value})`);
    return this.client.incrHashField(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      field,
      value,
    );
  }

  public static async delHashField(
    context: CacheContext,
    key: string,
    field: string,
  ): Promise<boolean> {
	logger.debug(`>>> Entering delHashField(context=${context},key=${key},field=${field})`);
    if (this.cacheDisabled) return Promise.resolve(true);
	logger.debug(`<<< Exiting delHashField(context=${context},key=${key},field=${field})`);
    return this.client.delHashField(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      field,
    );
  }

  public static async expireHash(
    context: CacheContext,
    key: string,
    ttl: number,
  ): Promise<boolean> {
	logger.debug(`>>> Entering expireHash(context=${context},key=${key},ttl=${ttl})`);
    if (this.cacheDisabled) return Promise.resolve(true);
	logger.debug(`<<< Exiting expireHash(context=${context},key=${key},ttl=${ttl})`);
    return this.client.expireHash(
      `${this.prefix}:${cacheContext(context)}:${key}`,
      ttl,
    );
  }

  public static async keyExists(
    context: CacheContext,
    key: string,
  ): Promise<boolean> {
	logger.debug(`>>> Entering keyExists(context=${context},key=${key})`);
    if (this.cacheDisabled) return Promise.resolve(false);
	logger.debug(`<<< Exiting keyExists(context=${context},key=${key})`);
    return this.client.keyExists(
      `${this.prefix}:${cacheContext(context)}:${key}`,
    );
  }

  public static async processPattern(
    context: CacheContext,
    pattern: string,
    callback: (key: string) => Promise<void>,
    options: { count?: number; type?: string } = {},
  ): Promise<void> {
	logger.debug(`>>> Entering processPattern(context=${context},pattern=${pattern},callback=${callback},options=${options})`);
    if (this.cacheDisabled) return Promise.resolve();
	logger.debug(`<<< Exiting processPattern(context=${context},pattern=${pattern},callback=${callback},options=${options})`);
    return this.client.processPattern(
      `${this.prefix}:${cacheContext(context)}:${pattern}`,
      callback,
      options,
    );
  }

  public static async clear(context: CacheContext): Promise<void> {
    if (this.cacheDisabled) return Promise.resolve();
	logger.debug(`>>> Entering clear(context=${context})`);
	logger.debug(`<<< Exiting clear(context=${context})`);
    return this.client.processPattern(
      `${this.prefix}:${cacheContext(context)}:*`,
      async (keys: string[]) => {
        await this.client.del(keys);
      },
      { count: 100, batch: true, raw: true },
    );
  }

  public static async destroy(): Promise<boolean> {
	logger.debug('>>> Entering destroy()');
    if (this.cacheDisabled) return Promise.resolve(true);
	logger.debug('<<< Exiting destroy()');
    return this.client.destroy();
  }

  public static async export(): Promise<any> {
	logger.debug('>>> Entering export()');
    if (this.cacheDisabled) return Promise.resolve({});
	logger.debug('<<< Exiting export()');
    return this.client.export();
  }
}
