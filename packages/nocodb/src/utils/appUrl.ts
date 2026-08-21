const logger = new Logger('CacheMgr');
import { ncSiteUrl } from '~/utils/envs';

export const getAppUrl = () => {
logger.debug('>>> Entering getAppUrl()');
  const siteUrl = ncSiteUrl || `http://localhost:${process.env.PORT || 8080}`;

logger.debug('<<< Exiting getAppUrl()');
  return `${siteUrl}${process.env.NC_DASHBOARD_URL ?? '/'}`;
};
