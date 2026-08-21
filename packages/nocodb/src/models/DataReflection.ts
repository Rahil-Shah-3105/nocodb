import { extractProps } from '~/helpers/extractProps';
import Noco from '~/Noco';
import {
  CacheGetType,
  CacheScope,
  MetaTable,
  RootScopes,
} from '~/utils/globals';
import { NcError } from '~/helpers/catchError';
import { Base } from '~/models';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { NC_DATA_REFLECTION_SETTINGS } from '~/helpers/dataReflectionHelpers';

export default class DataReflection {
  id?: string;
  fk_workspace_id?: string;
  username?: string;
  password?: string;
  database?: string;

  // common variables
  host?: string;
  port?: number;

  constructor(dataReflection: Partial<DataReflection>) {
	logger.debug(`>>> Entering constructor(dataReflection=${dataReflection})`);
    Object.assign(this, dataReflection);
	logger.debug(`<<< Exiting constructor(dataReflection=${dataReflection})`);
  }

  public static async init() {}

  protected static async insert(
    dataReflection: Partial<DataReflection>,
    ncMeta = Noco.ncMeta,
  ) {
    const insertData = extractProps(dataReflection, [
      'fk_workspace_id',
      'username',
      'password',
      'database',
    ]);

    const insertedDataReflection = await ncMeta.metaInsert2(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.DATA_REFLECTION,
      insertData,
    );

	logger.debug(`<<< Exiting insert(dataReflection=${dataReflection},ncMeta=${ncMeta})`);
    return this.get({ id: insertedDataReflection.id });
  }

  public static async get(
    params: {
      id?: string;
      fk_workspace_id?: string;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(params=${params},ncMeta=${ncMeta})`);
    const condition = extractProps(params, ['id', 'fk_workspace_id']);

	logger.debug(`get(params=${params},ncMeta=${ncMeta}): condition → ${condition}`);
    if (!condition.id && !condition.fk_workspace_id) {
      NcError.badRequest('id or fk_workspace_id is required');
    }

    let dataReflection = condition.id
      ? await NocoCache.get(
          'root',
          `${CacheScope.DATA_REFLECTION}:${condition.id}`,
          CacheGetType.TYPE_OBJECT,
        )
      : condition.fk_workspace_id
      ? await NocoCache.get(
          'root',
          `${CacheScope.DATA_REFLECTION}:${condition.fk_workspace_id}`,
          CacheGetType.TYPE_OBJECT,
        )
      : null;
    if (!dataReflection) {
      dataReflection = await ncMeta.metaGet2(
        RootScopes.ROOT,
        RootScopes.ROOT,
        MetaTable.DATA_REFLECTION,
        condition,
      );

      if (!dataReflection) {
        return null;
      }

      dataReflection.host = NC_DATA_REFLECTION_SETTINGS.host;
	logger.debug(`get(params=${params},ncMeta=${ncMeta}): dataReflection.host → ${dataReflection.host}`);
      dataReflection.port = NC_DATA_REFLECTION_SETTINGS.port;
	logger.debug(`get(params=${params},ncMeta=${ncMeta}): dataReflection.port → ${dataReflection.port}`);

      if (dataReflection) {
        await NocoCache.set(
          'root',
          `${CacheScope.DATA_REFLECTION}:${dataReflection.id}`,
          dataReflection,
        );

        await NocoCache.set(
          'root',
          `${CacheScope.DATA_REFLECTION}:${dataReflection.fk_workspace_id}`,
          dataReflection,
        );
      }
    }

	logger.debug(`<<< Exiting get(params=${params},ncMeta=${ncMeta})`);
    return new DataReflection(dataReflection);
  }

  protected static async delete(
    params: {
      id?: string;
      fk_workspace_id?: string;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering delete(params=${params},ncMeta=${ncMeta})`);
	const _start_delete = Date.now();
    const condition = extractProps(params, ['id', 'fk_workspace_id']);

	logger.debug(`delete(params=${params},ncMeta=${ncMeta}): condition → ${condition}`);
    if (!condition.id && !condition.fk_workspace_id) {
      NcError.badRequest('id or fk_workspace_id is required');
    }

    const dataReflection = await this.get(condition, ncMeta);
	logger.debug(`delete(params=${params},ncMeta=${ncMeta}): dataReflection → ${dataReflection}`);

    if (!dataReflection) {
	logger.info(`delete(params=${params}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_delete} ms`);
	logger.debug(`<<< Exiting delete(params=${params},ncMeta=${ncMeta})`);
      return;
    }

    await NocoCache.del(
      'root',
      `${CacheScope.DATA_REFLECTION}:${dataReflection.id}`,
    );
    await NocoCache.del(
      'root',
      `${CacheScope.DATA_REFLECTION}:${dataReflection.fk_workspace_id}`,
    );

    await ncMeta.metaDelete(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.DATA_REFLECTION,
      condition,
    );
  }

  public static async availableSchemas(
    fk_workspace_id: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering availableSchemas(fk_workspace_id=${fk_workspace_id},ncMeta=${ncMeta})`);
    const data = await Base.list(fk_workspace_id, ncMeta);

	logger.debug(`availableSchemas(fk_workspace_id=${fk_workspace_id},ncMeta=${ncMeta}): data → ${data}`);
	logger.debug(`<<< Exiting availableSchemas(fk_workspace_id=${fk_workspace_id},ncMeta=${ncMeta})`);
    return data.map((base) => base.id);
  }

  public static async create(
    fk_workspace_id: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<DataReflection> {
	logger.debug(`>>> Entering create(fk_workspace_id=${fk_workspace_id},_ncMeta=${_ncMeta})`);
    NcError.notImplemented('Data Reflection');
	logger.debug(`<<< Exiting create(fk_workspace_id=${fk_workspace_id},_ncMeta=${_ncMeta})`);
  }

  public static async destroy(
    fk_workspace_id: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<void> {
	logger.debug(`>>> Entering destroy(fk_workspace_id=${fk_workspace_id},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting destroy(fk_workspace_id=${fk_workspace_id},_ncMeta=${_ncMeta})`);
    return;
  }

  public static async grantBase(
    fk_workspace_id: string,
    base_id: string,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering grantBase(fk_workspace_id=${fk_workspace_id},base_id=${base_id},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting grantBase(fk_workspace_id=${fk_workspace_id},base_id=${base_id},_ncMeta=${_ncMeta})`);
    return;
  }

  public static async revokeBase(
    fk_workspace_id: string,
    base_id: string,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering revokeBase(fk_workspace_id=${fk_workspace_id},base_id=${base_id},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting revokeBase(fk_workspace_id=${fk_workspace_id},base_id=${base_id},_ncMeta=${_ncMeta})`);
    return;
  }
}
