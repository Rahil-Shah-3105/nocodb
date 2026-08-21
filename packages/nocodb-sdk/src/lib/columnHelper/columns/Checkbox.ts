import { parseCheckboxValue, serializeCheckboxValue } from '..';
import AbstractColumnHelper from '../column.interface';
import logger from "../../../utils/logger.js";

export class CheckboxHelper extends AbstractColumnHelper {
  columnDefaultMeta = {
    iconIdx: 0,
    icon: {
      checked: 'mdi-check-bold',
      unchecked: 'mdi-crop-square',
    },
    color: '#777',
  };

  serializeValue(value: any): boolean {
	logger.debug(`>>> Entering serializeValue(value=${value})`);
	logger.debug(`<<< Exiting serializeValue(value=${value})`);
    return serializeCheckboxValue(value);
  }

  parseValue(value: any): boolean {
	logger.debug(`>>> Entering parseValue(value=${value})`);
	logger.debug(`<<< Exiting parseValue(value=${value})`);
    return parseCheckboxValue(value);
  }

  parsePlainCellValue(value: any): string {
	logger.debug(`>>> Entering parsePlainCellValue(value=${value})`);
	logger.debug(`<<< Exiting parsePlainCellValue(value=${value})`);
    return parseCheckboxValue(value) ? 'Checked' : 'Unchecked';
  }
}
