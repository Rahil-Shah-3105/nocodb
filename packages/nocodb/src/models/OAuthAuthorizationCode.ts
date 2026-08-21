import { nanoid } from 'nanoid';
import {
  CacheDelDirection,
  CacheGetType,
  CacheScope,
  MetaTable,
  RootScopes,
} from '~/utils/globals';
import Noco from '~/Noco';
import { extractProps } from '~/helpers/extractProps';
import { prepareForDb, prepareForResponse } from '~/utils/modelUtils';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/catchError';

export default class OAuthAuthorizationCode {
  code: string;
  fk_client_id: string;
  fk_user_id: string;

  // PKCE
  code_challenge?: string;
  code_challenge_method: string; // Default: 'S256'

  redirect_uri: string;
  scope?: string;
  state?: string;

  resource?: string;
  granted_resources?: Record<string, any>;

  expires_at: string;
  is_used: boolean;
  created_at: string;

  constructor(authCode: Partial<OAuthAuthorizationCode>) {
	logger.debug(`>>> Entering constructor(authCode=${authCode})`);
    Object.assign(this, authCode);
	logger.debug(`<<< Exiting constructor(authCode=${authCode})`);
  }

  public static async insert(
    authCodeData: Partial<OAuthAuthorizationCode>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(authCodeData=${authCodeData},ncMeta=${ncMeta})`);
    let insertData = extractProps(authCodeData, [
      'fk_client_id',
      'fk_user_id',
      'code_challenge',
      'code_challenge_method',
      'redirect_uri',
      'scope',
      'state',
      'resource',
      'granted_resources',
      'expires_at',
    ]);

	logger.debug(`insert(authCodeData=${authCodeData},ncMeta=${ncMeta}): insertData → ${insertData}`);
    insertData.code = nanoid(32);

    insertData = {
      ...insertData,
      code_challenge_method: insertData.code_challenge_method || 'S256',
      is_used: false,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes
    };

    insertData = prepareForDb(insertData, ['granted_resources']);

    await ncMeta.metaInsert2(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.OAUTH_AUTHORIZATION_CODES,
      insertData,
      true,
    );

	logger.debug(`<<< Exiting insert(authCodeData=${authCodeData},ncMeta=${ncMeta})`);
    return await this.getByCode(insertData.code, ncMeta);
  }

  static async getByCode(code: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering getByCode(code=${code},ncMeta=${ncMeta})`);
    let data = await NocoCache.get(
      'root',
      `${CacheScope.OAUTH_AUTH_CODE}:${code}`,
      CacheGetType.TYPE_OBJECT,
    );

	logger.debug(`getByCode(code=${code},ncMeta=${ncMeta}): data → ${data}`);
    if (!data) {
      data = await ncMeta.metaGet(
        RootScopes.ROOT,
        RootScopes.ROOT,
        MetaTable.OAUTH_AUTHORIZATION_CODES,
        { code },
      );
      if (data) {
        await NocoCache.setExpiring(
          'root',
          `${CacheScope.OAUTH_AUTH_CODE}:${code}`,
          data,
          600,
        );
      }
    }

	logger.debug(`<<< Exiting getByCode(code=${code},ncMeta=${ncMeta})`);
    return data && this.castType(data);
  }

  static async markAsUsed(code: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering markAsUsed(code=${code},ncMeta=${ncMeta})`);
    await ncMeta.metaUpdate(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.OAUTH_AUTHORIZATION_CODES,
      { is_used: true },
      { code }, // Using code as the primary key
    );

    await NocoCache.update('root', `${CacheScope.OAUTH_AUTH_CODE}:${code}`, {
      is_used: true,
    });

	logger.debug(`<<< Exiting markAsUsed(code=${code},ncMeta=${ncMeta})`);
    return true;
  }

  /**
   * Atomically transition an authorization code from unused -> used.
   * Returns true only if this caller won the CAS; false if the code was
   * already claimed or does not exist. Enforces single-use semantics on
   * the token exchange.
   */
  static async claimByCode(
    code: string,
    ncMeta = Noco.ncMeta,
  ): Promise<boolean> {
	logger.debug(`>>> Entering claimByCode(code=${code},ncMeta=${ncMeta})`);
    if (!code) return false;
    const updated = await ncMeta
      .knex(MetaTable.OAUTH_AUTHORIZATION_CODES)
      .where({ code, is_used: false })
      .update({ is_used: true });
	const startTime: number = Date.now();
    if (!updated) return false;

    await NocoCache.del('root', `${CacheScope.OAUTH_AUTH_CODE}:${code}`);
	logger.debug(`<<< Exiting claimByCode(code=${code},ncMeta=${ncMeta})`);
    return true;
  }

  static async delete(code: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering delete(code=${code},ncMeta=${ncMeta})`);
    if (!code) {
      return false;
    }

    await NocoCache.deepDel(
      'root',
      `${CacheScope.OAUTH_AUTH_CODE}:${code}`,
      CacheDelDirection.CHILD_TO_PARENT,
    );

	logger.debug(`<<< Exiting delete(code=${code},ncMeta=${ncMeta})`);
    return await ncMeta.metaDelete(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.OAUTH_AUTHORIZATION_CODES,
      { code },
    );
  }

  static async deleteAllByClient(clientId: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering deleteAllByClient(clientId=${clientId},ncMeta=${ncMeta})`);
    const BATCH_SIZE = 100;
    let deletedCount = 0;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      // Fetch a batch of codes
      const codes = await ncMeta.metaList2(
        RootScopes.ROOT,
        RootScopes.ROOT,
        MetaTable.OAUTH_AUTHORIZATION_CODES,
        {
          condition: { fk_client_id: clientId },
          limit: BATCH_SIZE,
        },
      );

      if (!codes || codes.length === 0) {
        break;
      }

      for (const code of codes) {
        await NocoCache.deepDel(
          'root',
          `${CacheScope.OAUTH_AUTH_CODE}:${code.code}`,
          CacheDelDirection.CHILD_TO_PARENT,
        );
      }

      // See OAuthToken.deleteAllByClient: `{ code: { in: [...] } }` as the simple
      // condition is a no-op. Use whereIn and verify the affected-row count.
      const codesToDelete = codes.map((c) => c.code);
	logger.debug(`deleteAllByClient(clientId=${clientId},ncMeta=${ncMeta}): codesToDelete → ${codesToDelete}`);
      const affected = await ncMeta
        .knexConnection(MetaTable.OAUTH_AUTHORIZATION_CODES)
        .whereIn('code', codesToDelete)
        .del();

      if (affected !== codesToDelete.length) {
        NcError.internalServerError(
          'Failed to delete all OAuth authorization codes for the client',
        );
      }

      deletedCount += affected;

      // If we got fewer than BATCH_SIZE, we're done
      if (codes.length < BATCH_SIZE) {
        break;
      }
    }

	logger.debug(`<<< Exiting deleteAllByClient(clientId=${clientId},ncMeta=${ncMeta})`);
    return deletedCount;
  }

  public static castType(authCode: any): OAuthAuthorizationCode {
	logger.debug(`>>> Entering castType(authCode=${authCode})`);
    if (!authCode) return null;

    authCode = prepareForResponse(authCode, ['granted_resources']);

	logger.debug(`castType(authCode=${authCode}): authCode → ${authCode}`);
	logger.debug(`<<< Exiting castType(authCode=${authCode})`);
    return new OAuthAuthorizationCode(authCode);
  }
}
