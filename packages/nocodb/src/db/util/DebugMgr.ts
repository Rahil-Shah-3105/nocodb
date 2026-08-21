import debug from 'debug';
const logger = new Logger('CacheMgr');

const namespaces = {};

const levels = {
  api: 'A',
  info: 'I',
  error: 'E',
  warn: 'W',
  debug: 'D',
};
export default class DebugMgr {
  static _create(namespace) {
	logger.debug(`>>> Entering _create(namespace=${namespace})`);
    if (namespaces[namespace]) {
      namespaces[namespace][`${namespace}_A`].enabled = debug.enabled(
        `${namespace}_A`,
      );
      namespaces[namespace][`${namespace}_D`].enabled = debug.enabled(
        `${namespace}_D`,
      );
      namespaces[namespace][`${namespace}_I`].enabled = debug.enabled(
        `${namespace}_I`,
      );
      namespaces[namespace][`${namespace}_W`].enabled = debug.enabled(
        `${namespace}_W`,
      );
      namespaces[namespace][`${namespace}_E`].enabled = debug.enabled(
        `${namespace}_E`,
      );
    } else {
      namespaces[namespace] = {};

	logger.debug(`<<< Exiting _create(namespace=${namespace})`);
      namespaces[namespace][`${namespace}_A`] = {
        level: 'api',
        enabled: debug.enabled(`${namespace}_A`),
      };
      namespaces[namespace][`${namespace}_W`] = {
        level: 'warn',
        enabled: debug.enabled(`${namespace}_W`),
      };
      namespaces[namespace][`${namespace}_I`] = {
        level: 'info',
        enabled: debug.enabled(`${namespace}_I`),
      };
      namespaces[namespace][`${namespace}_E`] = {
        level: 'error',
        enabled: debug.enabled(`${namespace}_E`),
      };
      namespaces[namespace][`${namespace}_D`] = {
        level: 'debug',
        enabled: debug.enabled(`${namespace}_D`),
      };
    }
  }

  static createNamespace(namespace) {
	logger.debug(`>>> Entering createNamespace(namespace=${namespace})`);
    if (!(namespace in namespaces)) {
      this._create(namespace);
	logger.debug(`<<< Exiting createNamespace(namespace=${namespace})`);
      // console.log(namespaces);
    }
  }

  static getNamespaces() {
	logger.debug('>>> Entering getNamespaces()');
	logger.debug('<<< Exiting getNamespaces()');
    return namespaces;
  }

  static refreshNamespace(namespace) {
	logger.debug(`>>> Entering refreshNamespace(namespace=${namespace})`);
    this._create(namespace);
	logger.debug(`<<< Exiting refreshNamespace(namespace=${namespace})`);
  }

  static enable(namespace, level) {
	logger.debug(`>>> Entering enable(namespace=${namespace},level=${level})`);
    const toBeEnabled = `${namespace}_${levels[level]},${debug.disable()}`;
    debug.enable(`${toBeEnabled}`);
	logger.debug(`enable(namespace=${namespace},level=${level}): toBeEnabled → ${toBeEnabled}`);
    this.refreshNamespace(namespace);
	logger.debug(`<<< Exiting enable(namespace=${namespace},level=${level})`);
  }

  static disable(namespace, level) {
	logger.debug(`>>> Entering disable(namespace=${namespace},level=${level})`);
    const toBeRemoved = `${namespace}_${levels[level]}`;
    let list = `${debug.disable()}`;
    list = list.replace(toBeRemoved, '');
	logger.debug(`disable(namespace=${namespace},level=${level}): list → ${list}`);
    debug.enable(list);
    this.refreshNamespace(namespace);
	logger.debug(`<<< Exiting disable(namespace=${namespace},level=${level})`);
  }

  static enableAll(namespace) {
	logger.debug(`>>> Entering enableAll(namespace=${namespace})`);
    for (const key in levels) {
      debug.enable(`${namespace}_${levels[key]}`);
      this.refreshNamespace(namespace);
	logger.debug(`<<< Exiting enableAll(namespace=${namespace})`);
    }
  }

  static disableAll() {
	logger.debug('>>> Entering disableAll()');
    debug.disable();
	logger.debug('<<< Exiting disableAll()');
  }
}
