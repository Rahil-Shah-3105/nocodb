import type { AppEvents } from 'nocodb-sdk';
import { extractProps } from '~/helpers/extractProps';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { MetaTable, RootScopes } from '~/utils/globals';
import { prepareForDb, prepareForResponse } from '~/utils/modelUtils';

export default class Notification {
  id?: string;
  body?: string | Record<string, any>;
  is_read?: boolean | number;
  is_deleted?: boolean;
  fk_user_id?: string;
  created_at?: string | Date;
  updated_at?: string | Date;
  type?: AppEvents;

  constructor(notification: Partial<Notification>) {
	logger.debug(`>>> Entering constructor(notification=${notification})`);
    Object.assign(this, notification);
	logger.debug(`<<< Exiting constructor(notification=${notification})`);
  }

  public static async insert(
    notification: Partial<Notification>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(notification=${notification},ncMeta=${ncMeta})`);
    const insertData = extractProps(notification, [
      'body',
      'type',
      'fk_user_id',
      'is_read',
      'is_deleted',
    ]);

	logger.debug(`<<< Exiting insert(notification=${notification},ncMeta=${ncMeta})`);
    return await ncMeta.metaInsert2(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.NOTIFICATION,
      prepareForDb(insertData, 'body'),
    );
  }

  public static async get(
    params: {
      fk_user_id: string;
      id: string;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(params=${params},ncMeta=${ncMeta})`);
    const condition = extractProps(params, ['id', 'fk_user_id']);

	logger.debug(`get(params=${params},ncMeta=${ncMeta}): condition → ${condition}`);
	logger.debug(`<<< Exiting get(params=${params},ncMeta=${ncMeta})`);
    return await ncMeta.metaGet2(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.NOTIFICATION,
      condition,
    );
  }

  public static async list(
    params: {
      fk_user_id: string;
      limit?: number;
      offset?: number;
      is_read?: boolean;
      is_deleted?: boolean;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering list(params=${params},ncMeta=${ncMeta})`);
    const { limit = 10, offset = 0 } = params;

    const condition = extractProps(params, [
      'is_read',
      'is_deleted',
      'fk_user_id',
    ]);

    const notifications = await ncMeta.metaList2(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.NOTIFICATION,
      {
        condition,
        limit,
        offset,
        orderBy: {
          created_at: 'desc',
        },
      },
    );

    for (const notification of notifications) {
      prepareForResponse(notification, 'body');
    }
	logger.debug(`<<< Exiting list(params=${params},ncMeta=${ncMeta})`);
    return notifications;
  }

  public static async count(
    params: {
      fk_user_id: string;
      is_read?: boolean;
      is_deleted?: boolean;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering count(params=${params},ncMeta=${ncMeta})`);
    const condition = extractProps(params, [
      'is_read',
      'is_deleted',
      'fk_user_id',
    ]);
    const count = await ncMeta.metaCount(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.NOTIFICATION,
      {
        condition,
      },
    );

	logger.debug(`<<< Exiting count(params=${params},ncMeta=${ncMeta})`);
    return count;
  }

  public static async update(
    id,
    notification: Partial<Notification>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(id=${id},notification=${notification},ncMeta=${ncMeta})`);
    const updateData = extractProps(notification, [
      'body',
      'type',
      'fk_user_id',
      'is_read',
      'is_deleted',
    ]);

	logger.debug(`<<< Exiting update(id=${id},notification=${notification},ncMeta=${ncMeta})`);
    return await ncMeta.metaUpdate(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.NOTIFICATION,
      prepareForDb(updateData, 'body'),
      id,
    );
  }

  public static async markAllAsRead(fk_user_id: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering markAllAsRead(fk_user_id=${fk_user_id},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting markAllAsRead(fk_user_id=${fk_user_id},ncMeta=${ncMeta})`);
    return ncMeta.metaUpdate(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.NOTIFICATION,
      { is_read: true },
      {
        fk_user_id,
        is_read: false,
      },
    );
  }
}
