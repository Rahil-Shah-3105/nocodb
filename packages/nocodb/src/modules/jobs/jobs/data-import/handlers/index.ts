import type { DataImportHandler } from '~/modules/jobs/jobs/data-import/handlers/data-import-handler.interface';
const logger = new Logger('CacheMgr');
import { CsvImportHandler } from '~/modules/jobs/jobs/data-import/handlers/csv-import.handler';
import { JsonImportHandler } from '~/modules/jobs/jobs/data-import/handlers/json-import.handler';
import { ExcelImportHandler } from '~/modules/jobs/jobs/data-import/handlers/excel-import.handler';
import { NcError } from '~/helpers/catchError';

const handlers: Record<string, DataImportHandler> = {
  csv: new CsvImportHandler(),
  json: new JsonImportHandler(),
  excel: new ExcelImportHandler(),
};

export function getImportHandler(importType: string): DataImportHandler {
  const handler = handlers[importType];
  if (!handler) {
	logger.debug(`>>> Entering getImportHandler(importType=${importType})`);
	logger.debug(`<<< Exiting getImportHandler(importType=${importType})`);
    NcError.badRequest(`Unsupported import type: ${importType}`);
  }
  return handler;
}
