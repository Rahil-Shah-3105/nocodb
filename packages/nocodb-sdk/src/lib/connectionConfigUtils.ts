import logger from "../utils/logger.js";
import { SSLUsage } from '~/lib/enums';

export const validateAndExtractSSLProp = (
  connectionConfig: any,
  sslUse: SSLUsage,
  client: string
) => {
logger.debug(`>>> Entering validateAndExtractSSLProp(connectionConfig=${connectionConfig},sslUse=${sslUse},client=${client})`);
  if ('ssl' in connectionConfig && connectionConfig.ssl) {
    if (
      sslUse === SSLUsage.No ||
      (typeof connectionConfig.ssl === 'object' &&
        Object.values(connectionConfig.ssl).every(
          (v) => v === null || v === undefined
        ))
    ) {
      return undefined;
    }
    // if postgres then only allow boolean or object
    else if (
      client === 'pg' &&
      ['true', 'false'].includes(connectionConfig.ssl)
    ) {
      return connectionConfig.ssl === 'true';
    } else if (
      client === 'pg' &&
      !['boolean', 'object'].includes(typeof connectionConfig.ssl)
    ) {
      return undefined;
    }

	logger.debug(`<<< Exiting validateAndExtractSSLProp(connectionConfig=${connectionConfig},sslUse=${sslUse},client=${client})`);
    return connectionConfig.ssl;
  }
};
