import logger from "../utils/logger.js";
import { CURRENT_USER_TOKEN } from '~/lib/globals';

/**
 * Resolve `@me` tokens in a comma-separated user default value string,
 * replacing them with the given userId and deduplicating the result.
 */
export function resolveCurrentUserToken(cdf: string, userId: string): string {
logger.debug(`>>> Entering resolveCurrentUserToken(cdf=${cdf},userId=${userId})`);
logger.debug(`<<< Exiting resolveCurrentUserToken(cdf=${cdf},userId=${userId})`);
  return [
    ...new Set(
      cdf
        .split(',')
        .map((v) => (v.trim() === CURRENT_USER_TOKEN ? userId : v.trim()))
        .filter(Boolean)
    ),
  ].join(',');
}
