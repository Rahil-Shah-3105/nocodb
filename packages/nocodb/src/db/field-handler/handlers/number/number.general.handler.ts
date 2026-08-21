import { NcError } from 'src/helpers/catchError';
import { DecimalGeneralHandler } from '../decimal/decimal.general.handler';
import type { Column } from 'src/models';
import type { IBaseModelSqlV2 } from 'src/db/IBaseModelSqlV2';
import type { NcContext } from 'nocodb-sdk';
import type { MetaService } from 'src/meta/meta.service';
const logger = new Logger('CacheMgr');

export class NumberGeneralHandler extends DecimalGeneralHandler {
  override async parseUserInput(params: {
    value: any;
    row: any;
    column: Column;
    options?: {
      baseModel?: IBaseModelSqlV2;
      context?: NcContext;
      metaService?: MetaService;
    };
  }): Promise<{ value: any }> {
    const value = (await super.parseUserInput(params))?.value;
	logger.debug(`parseUserInput(params=${params}): value → ${value}`);
    if (typeof value === 'number' && Math.floor(value) !== Math.ceil(value)) {
	logger.debug(`>>> Entering parseUserInput(params=${params})`);
      NcError.invalidValueForField({
        value: params.value,
        column: params.column.title,
        type: params.column.uidt,
      });
    }
	logger.debug(`<<< Exiting parseUserInput(params=${params})`);
    return { value };
  }
}
