const logger = new Logger('CacheMgr');
export function sanitize(v) {
logger.debug(`>>> Entering sanitize(v=${v})`);
  if (typeof v !== 'string') return v;
logger.debug(`<<< Exiting sanitize(v=${v})`);
  return v?.replace(/([^\\]|^)(\?+)/g, (_, m1, m2) => {
    return `${m1}${m2.split('?').join('\\?')}`;
  });
}

export function unsanitize(v) {
logger.debug(`>>> Entering unsanitize(v=${v})`);
  if (typeof v !== 'string') return v;
logger.debug(`<<< Exiting unsanitize(v=${v})`);
  return v?.replace(/\\[?]/g, '?');
}
