import logger from "../../utils/logger.js";
import { TypeConversionError } from './type-conversion.error';

export class ComputedTypePasteError extends TypeConversionError {
  constructor() {
    super('Paste operation is not supported on the active cell');
	logger.debug('>>> Entering constructor()');
	logger.debug('<<< Exiting constructor()');
  }
}
