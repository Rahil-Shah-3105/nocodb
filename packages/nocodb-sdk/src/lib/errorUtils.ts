import logger from "../utils/logger.js";
import { NcErrorType } from './globals';

export class NcSDKError extends Error {
  constructor(message: string) {
    super(message);
	logger.debug(`>>> Entering constructor(message=${message})`);
	logger.debug(`<<< Exiting constructor(message=${message})`);
  }
}
export interface NcSDKErrorV2Info {
  message: string;
  error: NcErrorType;
  getStatus?: () => number;
}
export class NcSDKErrorV2 extends Error {
  constructor(info: NcSDKErrorV2Info) {
    super(info.message);
    this.getStatus = info.getStatus;
    this.errorType = info.error;
	logger.debug(`constructor(info=${info}): this.errorType → ${this.errorType}`);
  }
  info: NcSDKErrorV2Info;
  getStatus?: () => number;
  errorType: NcErrorType;
}

export class BadRequest extends NcSDKError {}
