import AbstractColumnHelper from '../column.interface';
import logger from "../../../utils/logger.js";

export class DefaultColumnHelper extends AbstractColumnHelper {
  columnDefaultMeta = {};

  serializeValue(value: any): string | null {
	logger.debug(`>>> Entering serializeValue(value=${value})`);
	logger.debug(`<<< Exiting serializeValue(value=${value})`);
    return value ?? null;
  }

  parseValue(value: any): string | null {
    if (typeof value === 'object') {
	logger.debug(`>>> Entering parseValue(value=${value})`);
      return JSON.stringify(value);
    } else {
	logger.debug(`<<< Exiting parseValue(value=${value})`);
      return value?.toString();
    }
  }

  parsePlainCellValue(value: any): string {
	logger.debug(`>>> Entering parsePlainCellValue(value=${value})`);
	logger.debug(`<<< Exiting parsePlainCellValue(value=${value})`);
    return this.parseValue(value) ?? '';
  }
}
