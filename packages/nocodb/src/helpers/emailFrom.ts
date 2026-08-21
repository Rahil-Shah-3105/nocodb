const logger = new Logger('CacheMgr');
/**
 * Extract the bare email address from a sender string that may be either a
 * plain address (`noreply@example.com`) or a display-name form
 * (`"NocoDB" <noreply@example.com>`). Used when overriding only the From
 * display name while preserving the configured/verified sender address.
 */
export function emailAddressOnly(from?: string): string {
logger.debug(`>>> Entering emailAddressOnly(from=${from})`);
  const match = /<([^>]+)>/.exec(from || '');
logger.debug(`emailAddressOnly(from=${from}): match → ${match}`);
logger.debug(`<<< Exiting emailAddressOnly(from=${from})`);
  return (match ? match[1] : from || '').trim();
}
