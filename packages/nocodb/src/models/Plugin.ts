import type { PluginType } from 'nocodb-sdk';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import {
  CacheGetType,
  CacheScope,
  MetaTable,
  RootScopes,
} from '~/utils/globals';

export default class Plugin implements PluginType {
  id?: string;
  title?: string;
  description?: string;
  active?: boolean;
  rating?: number;
  version?: string;
  docs?: string;
  status?: string;
  status_details?: string;
  logo?: string;
  icon?: string;
  tags?: string;
  category?: string;
  input_schema?: string;
  input?: string | null;
  creator?: string;
  creator_website?: string;
  price?: string;

  constructor(audit: Partial<PluginType>) {
	logger.debug(`>>> Entering constructor(audit=${audit})`);
    Object.assign(this, audit);
	logger.debug(`<<< Exiting constructor(audit=${audit})`);
  }

  public static async get(pluginId: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering get(pluginId=${pluginId},ncMeta=${ncMeta})`);
    let plugin =
      pluginId &&
      (await NocoCache.get(
        'root',
        `${CacheScope.PLUGIN}:${pluginId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!plugin) {
      plugin = await ncMeta.metaGet2(
        RootScopes.ROOT,
        RootScopes.ROOT,
        MetaTable.PLUGIN,
        pluginId,
      );
      await NocoCache.set('root', `${CacheScope.PLUGIN}:${pluginId}`, plugin);
    }
	logger.debug(`<<< Exiting get(pluginId=${pluginId},ncMeta=${ncMeta})`);
    return plugin && new Plugin(plugin);
  }

  static async list(ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering list(ncMeta=${ncMeta})`);
    const cachedList = await NocoCache.getList('root', CacheScope.PLUGIN, []);
    let { list: pluginList } = cachedList;
	logger.debug(`list(ncMeta=${ncMeta}): cachedList → ${cachedList}`);
    const { isNoneList } = cachedList;
    if (!isNoneList && !pluginList.length) {
      pluginList = await ncMeta.metaList2(
        RootScopes.ROOT,
        RootScopes.ROOT,
        MetaTable.PLUGIN,
      );
      await NocoCache.setList('root', CacheScope.PLUGIN, [], pluginList);
    }
	logger.debug(`<<< Exiting list(ncMeta=${ncMeta})`);
    return pluginList;
  }

  static async count(ncMeta = Noco.ncMeta): Promise<number> {
	logger.debug(`>>> Entering count(ncMeta=${ncMeta})`);
    return (await ncMeta.knex(MetaTable.PLUGIN).count('id', { as: 'count' }))
      ?.count;
  }

  public static async update(pluginId: string, plugin: Partial<PluginType>) {
	logger.debug(`>>> Entering update(pluginId=${pluginId},plugin=${plugin})`);
    const updateObj = extractProps(plugin, ['input', 'active']);

    if (updateObj.input && typeof updateObj.input === 'object') {
	logger.debug(`update(pluginId=${pluginId},plugin=${plugin}): updateObj → ${updateObj}`);
      updateObj.input = JSON.stringify(updateObj.input);
    }

    // set meta
    await Noco.ncMeta.metaUpdate(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.PLUGIN,
      updateObj,
      pluginId,
    );

    await NocoCache.update(
      'root',
      `${CacheScope.PLUGIN}:${pluginId}`,
      updateObj,
    );

	logger.debug(`<<< Exiting update(pluginId=${pluginId},plugin=${plugin})`);
    return this.get(pluginId);
  }

  public static async isPluginActive(id: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering isPluginActive(id=${id},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting isPluginActive(id=${id},ncMeta=${ncMeta})`);
    return !!(
      (await this.getPlugin(id, ncMeta)) ||
      (await this.getPluginByTitle(id, ncMeta))
    )?.active;
  }

  /**
   * get plugin by id
   */
  public static async getPlugin(id: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering getPlugin(id=${id},ncMeta=${ncMeta})`);
    let plugin =
      id &&
      (await NocoCache.get(
        'root',
        `${CacheScope.PLUGIN}:${id}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!plugin) {
      plugin = await ncMeta.metaGet2(
        RootScopes.ROOT,
        RootScopes.ROOT,
        MetaTable.PLUGIN,
        id,
      );
      await NocoCache.set('root', `${CacheScope.PLUGIN}:${id}`, plugin);
    }
	logger.debug(`<<< Exiting getPlugin(id=${id},ncMeta=${ncMeta})`);
    return plugin;
  }

  // keeping it for backward compatibility, if someone configured google auth via plugin it still relies on this
  static async getPluginByTitle(title: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering getPluginByTitle(title=${title},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting getPluginByTitle(title=${title},ncMeta=${ncMeta})`);
    return await ncMeta.metaGet2(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.PLUGIN,
      { title },
    );
  }
}
