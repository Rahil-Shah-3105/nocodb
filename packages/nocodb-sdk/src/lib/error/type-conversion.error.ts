import logger from "../../utils/logger.js";
export class TypeConversionError extends TypeError {
  constructor(message: string) {
    super(message);
	logger.debug(`>>> Entering constructor(message=${message})`);
	logger.debug(`<<< Exiting constructor(message=${message})`);
  }
}
