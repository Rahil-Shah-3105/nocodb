import { ClientType } from 'nocodb-sdk';
import type { Knex } from 'knex';
import type { IBaseModelSqlV2 } from '~/db/IBaseModelSqlV2';
import type { DBQueryClient } from '~/dbQueryClient/types';
const logger = new Logger('CacheMgr');
import { GenericDBQueryClient } from '~/dbQueryClient/generic';

export class MssqlDBQueryClient
  extends GenericDBQueryClient
  implements DBQueryClient
{
  private static readonly EE_ONLY =
    'MSSQL is only available in the enterprise (EE) build';

  get clientType(): ClientType {
    return ClientType.MSSQL;
  }

  concat(_fields: string[]): string {
	logger.debug(`>>> Entering concat(_fields=${_fields})`);
	logger.debug(`<<< Exiting concat(_fields=${_fields})`);
    throw new Error(MssqlDBQueryClient.EE_ONLY);
  }

  simpleCast(_field: string, _asType: string): string {
	logger.debug(`>>> Entering simpleCast(_field=${_field},_asType=${_asType})`);
	logger.debug(`<<< Exiting simpleCast(_field=${_field},_asType=${_asType})`);
    throw new Error(MssqlDBQueryClient.EE_ONLY);
  }

  bulkAggregateRowSelector(
    _baseModel: IBaseModelSqlV2,
    _tQb: Knex.QueryBuilder,
    _expressions: Record<string, string>,
    _alias: string,
  ): Knex.Raw {
    throw new Error(MssqlDBQueryClient.EE_ONLY);
  }
}
