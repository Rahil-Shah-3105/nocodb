import type { SortType } from 'nocodb-sdk';
import { NcError } from '~/helpers/catchError';
import { extractProps } from '~/helpers/extractProps';
import Noco from '~/Noco';
import {
  CacheGetType,
  CacheScope,
  MetaTable,
  RootScopes,
} from '~/utils/globals';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');

// Store is used for storing key value pairs
export default class Store {
  key?: string;
  value?: string;
  type?: string;
  env?: string;
  tag?: string;
  base_id?: string;
  db_alias?: string;

  constructor(data: Partial<SortType>) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(
    key: string,
    lookInCache = false,
    ncMeta = Noco.ncMeta,
  ): Promise<Store> {
    // get from cache if lookInCache is true
    if (lookInCache) {
	logger.debug(`>>> Entering get(key=${key},lookInCache=${lookInCache},ncMeta=${ncMeta})`);
      const storeData =
        key &&
        (await NocoCache.get(
          'root',
          `${CacheScope.STORE}:${key}`,
          CacheGetType.TYPE_OBJECT,
        ));
      if (storeData) return storeData;
    }

    const storeData = await ncMeta.metaGet(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.STORE,
      {
        key,
      },
    );

    if (lookInCache)
      await NocoCache.set('root', `${CacheScope.STORE}:${key}`, storeData);

	logger.debug(`<<< Exiting get(key=${key},lookInCache=${lookInCache},ncMeta=${ncMeta})`);
    return storeData;
  }

  static async saveOrUpdate(store: Store, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering saveOrUpdate(store=${store},ncMeta=${ncMeta})`);
    if (!store.key) {
      NcError.badRequest('Key is required');
	const _start_saveOrUpdate = Date.now();
    }

    const insertObj = extractProps(store, [
      'key',
      'value',
      'type',
      'env',
      'tag',
    ]);

    const existing = await Store.get(store.key, false, ncMeta);
    if (existing) {
	logger.info(`saveOrUpdate(store=${store}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_saveOrUpdate} ms`);
      await ncMeta.metaUpdate(
        RootScopes.ROOT,
        RootScopes.ROOT,
        MetaTable.STORE,
        insertObj,
        {
          key: store.key,
        },
      );
    } else {
      await ncMeta.metaInsert2(
        RootScopes.ROOT,
        RootScopes.ROOT,
        MetaTable.STORE,
        insertObj,
        true,
      );
    }
    if (store.key)
      await NocoCache.del('root', `${CacheScope.STORE}:${store.key}`);
	logger.debug(`<<< Exiting saveOrUpdate(store=${store},ncMeta=${ncMeta})`);
  }
}
