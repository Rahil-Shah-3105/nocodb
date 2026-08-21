const logger = new Logger('CacheMgr');
const path = require('path');

exports.resolveTsAliases = (tsconfigPath) => {
logger.debug(`>>> Entering resolveTsAliases(tsconfigPath=${tsconfigPath})`);
  const { baseUrl, paths } = require(tsconfigPath).compilerOptions;
  const pathPrefix = path.resolve(path.dirname(tsconfigPath), baseUrl);
logger.debug(`resolveTsAliases(tsconfigPath=${tsconfigPath}): pathPrefix → ${pathPrefix}`);
  const aliases = {};
  Object.keys(paths).forEach((item) => {
    const name = item.replace('/*', '');
    const value = paths[item].map((p) =>
      path.resolve(pathPrefix, p.replace('/*', '')),
    );
    aliases[name] = value;
  });
logger.debug(`<<< Exiting resolveTsAliases(tsconfigPath=${tsconfigPath})`);
  return aliases;
};
