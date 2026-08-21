import type { SuppressedError } from './suppressed.error';
import logger from "../../utils/logger.js";
import { TypeConversionError } from './type-conversion.error';

export class SilentTypeConversionError
  extends TypeConversionError
  implements SuppressedError
{
  constructor() {
    super('');
	logger.debug('>>> Entering constructor()');
    this.isErrorSuppressed = true;
	logger.debug(`constructor(): this.isErrorSuppressed → ${this.isErrorSuppressed}`);
  }

  isErrorSuppressed: boolean;
}
