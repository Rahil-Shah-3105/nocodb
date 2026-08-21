const logger = new Logger('CacheMgr');
export const serializeJSON = (data: string | Record<string, any>) => {
logger.debug(`>>> Entering serializeJSON(data=${data})`);
  // if already in string format ignore stringify
  if (typeof data === 'string') {
logger.debug(`<<< Exiting serializeJSON(data=${data})`);
    return data;
  }
  return JSON.stringify(data);
};

export const deserializeJSON = (data: string | Record<string, any>) => {
logger.debug(`>>> Entering deserializeJSON(data=${data})`);
  // if already in object format ignore parse
  if (typeof data === 'object') {
    return data ?? {};
  }
  try {
    return JSON.parse(data) ?? {};
  } catch (e) {
	logger.error(`Exception in deserializeJSON(data=${data}): ${(e as Error).message}`, e);
	logger.debug(`<<< Exiting deserializeJSON(data=${data})`);
    return {};
  }
};
