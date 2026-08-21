import type { SuppressedError } from './suppressed.error';
import logger from "../../utils/logger.js";
import { TypeConversionError } from './type-conversion.error';

export class SelectTypeConversionError
  extends TypeConversionError
  implements SuppressedError
{
  constructor(readonly value: string[], readonly missingOptions: string[]) {
    super('');
	logger.debug(`>>> Entering constructor(string=${string},string=${string})`);
    this.isErrorSuppressed = true;
	logger.debug(`constructor(string=${string},string=${string}): this.isErrorSuppressed → ${this.isErrorSuppressed}`);
  }

  isErrorSuppressed: boolean;
}
