const logger = new Logger('CacheMgr');
export function maskKnexConfig(payload: Partial<{ config: any }>) {
logger.debug(`>>> Entering maskKnexConfig(payload=${payload})`);
  /*
    remove password from knex config
  */
  if (
    payload.config &&
    payload.config.connection &&
    payload.config.connection.password
  ) {
    payload.config.connection.password = null;
  }

logger.debug(`<<< Exiting maskKnexConfig(payload=${payload})`);
  return payload;
}
