import logger from "../utils/logger.js";
const chalk = require('chalk');

export function log(message: string) {
logger.debug(`>>> Entering log(message=${message})`);
  console.log(chalk.white(message));
logger.debug(`<<< Exiting log(message=${message})`);
}

export function error(message: string) {
logger.debug(`>>> Entering error(message=${message})`);
  console.error(chalk.red('Error: ' + message));
logger.debug(`<<< Exiting error(message=${message})`);
}

export function warn(message: string) {
logger.debug(`>>> Entering warn(message=${message})`);
  console.warn(chalk.yellow('Warning: ' + message));
logger.debug(`<<< Exiting warn(message=${message})`);
}

export function info(message: string) {
logger.debug(`>>> Entering info(message=${message})`);
  console.info(chalk.green('Info: ' + message));
logger.debug(`<<< Exiting info(message=${message})`);
}

export function success(message: string) {
logger.debug(`>>> Entering success(message=${message})`);
  console.log(chalk.green('Success: ' + message));
logger.debug(`<<< Exiting success(message=${message})`);
}

export function debug(message: string) {
logger.debug(`>>> Entering debug(message=${message})`);
  console.debug(chalk.blue('Debug: ' + message));
logger.debug(`<<< Exiting debug(message=${message})`);
}
