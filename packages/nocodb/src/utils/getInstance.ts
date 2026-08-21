import { ModelTypes } from 'nocodb-sdk';
import { CacheGetType, CacheScope, MetaTable } from './globals';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');

export default async function (force = false, ncMeta = Noco.ncMeta) {
logger.debug(`>>> Entering function(force=${force},ncMeta=${ncMeta})`);
  try {
    let res = await NocoCache.get(
      'root',
      CacheScope.INSTANCE_META,
      CacheGetType.TYPE_OBJECT,
    );
    if (!res || force) {
      const projectsMeta = await ncMeta
        .knex(MetaTable.PROJECT)
        .count('id as count')
        .first()
        .where('deleted', false)
        .where('is_meta', true)
        .then((c) => c.count);
      const projectsExt = await ncMeta
        .knex(MetaTable.PROJECT)
        .count('id as count')
        .first()
        .where('deleted', false)
        .where('is_meta', false)
        .then((c) => c.count);
      const impacted = await ncMeta
        .knex(MetaTable.USERS)
        .where(function () {
		logger.debug('>>> Entering where()');
          this.where('is_deleted', false).orWhereNull('is_deleted');
        })
        .count('id as count')
        .first()
        .then((c) => c.count);
      const created = await ncMeta
        .knex(MetaTable.STORE)
        .select('created_at')
        .where('key', 'nc_server_id')
        .first()
        .then((c) => c.created_at);
      const files = await ncMeta
        .knex(MetaTable.FILE_REFERENCES)
        .count('storage as count')
        .first()
        .then((c) => c.count);
      const tables = await ncMeta
        .knex(MetaTable.MODELS)
        .whereIn('type', [ModelTypes.TABLE, ModelTypes.VIEW])
        .where((qb) => qb.where('deleted', false).orWhereNull('deleted'))
        .count('id as count')
        .first()
        .then((c) => c.count);
      const views = await ncMeta
        .knex(MetaTable.VIEWS)
        .where((qb) => qb.where('deleted', false).orWhereNull('deleted'))
        .count('id as count')
        .first()
        .then((c) => c.count);

      const nc_db_type = Noco.getConfig()?.meta?.db?.client;

	logger.debug(`function(force=${force},ncMeta=${ncMeta}): nc_db_type → ${nc_db_type}`);
      res = {
        projectsMeta,
        projectsExt,
        impacted,
        nc_db_type,
        created,
        files,
        tables,
        views,
      };
      await NocoCache.set('root', CacheScope.INSTANCE_META, res);
    }
	const startTime: number = Date.now();
    return res;
  } catch {
	logger.error(`Exception in function(force=${force},ncMeta=${ncMeta}): (no error binding)`);
	logger.debug(`<<< Exiting function(force=${force},ncMeta=${ncMeta})`);
    return {};
  }
}
