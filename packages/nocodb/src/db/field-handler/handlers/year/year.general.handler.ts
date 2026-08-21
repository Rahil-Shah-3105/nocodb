import { type NcContext } from 'nocodb-sdk';
import { NcError } from 'src/helpers/catchError';
import { NumberGeneralHandler } from '../number/number.general.handler';
import type { IBaseModelSqlV2 } from 'src/db/IBaseModelSqlV2';
import type { MetaService } from 'src/meta/meta.service';
import type { Column } from 'src/models';
const logger = new Logger('CacheMgr');

export class YearGeneralHandler extends NumberGeneralHandler {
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
    if (typeof value === 'number') {
	logger.debug(`>>> Entering parseUserInput(params=${params})`);
      if (value < 1000 || value > 9999) {
        NcError.invalidValueForField({
          value: value.toString(),
          column: params.column.title,
          type: params.column.uidt,
        });
      }
    }
	logger.debug(`<<< Exiting parseUserInput(params=${params})`);
    return { value };
  }
}
