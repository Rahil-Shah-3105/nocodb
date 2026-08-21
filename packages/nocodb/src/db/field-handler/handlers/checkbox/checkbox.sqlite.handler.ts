import { CheckboxGeneralHandler } from './checkbox.general.handler';
import type { Logger } from '@nestjs/common';
import type { NcContext } from 'nocodb-sdk';
import type { IBaseModelSqlV2 } from 'src/db/IBaseModelSqlV2';
import type { MetaService } from 'src/meta/meta.service';
import type { Column } from 'src/models';
const logger = new Logger('CacheMgr');

export class CheckboxSqliteHandler extends CheckboxGeneralHandler {
  override async parseDbValue(params: {
    value: any;
    row: any;
    column: Column;
    options?: {
      baseModel?: IBaseModelSqlV2;
      context?: NcContext;
      metaService?: MetaService;
      logger?: Logger;
    };
  }): Promise<{ value: any }> {
    if (params.value === 1) {
	logger.debug(`>>> Entering parseDbValue(params=${params})`);
      return { value: true };
    } else if (params.value === 0) {
      return { value: false };
    } else {
	logger.debug(`<<< Exiting parseDbValue(params=${params})`);
      return { value: params.value };
    }
  }
}
