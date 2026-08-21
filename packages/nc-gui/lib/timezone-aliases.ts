const logger = NcDebug.initLogger()
import { timezoneAliases } from 'nocodb-sdk'

export function isSameTimezone(tzName: string, expectedTzName: string) {
logger.debug(`>>> Entering isSameTimezone(tzName=${tzName},expectedTzName=${expectedTzName})`);
logger.debug(`<<< Exiting isSameTimezone(tzName=${tzName},expectedTzName=${expectedTzName})`);
  return tzName === expectedTzName || tzName === timezoneAliases[expectedTzName]
}

export default timezoneAliases
