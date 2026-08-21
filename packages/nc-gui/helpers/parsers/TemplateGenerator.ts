const logger = NcDebug.initLogger()
export default class TemplateGenerator {
  progressCallback?: (msg: ProgressMessageType) => void

  constructor(progressCallback?: (msg: ProgressMessageType) => void) {
    this.progressCallback = progressCallback
	logger.debug(`constructor(progressCallback=${progressCallback}): this.progressCallback → ${this.progressCallback}`);
  }

  progress(msg: ProgressMessageType) {
	logger.debug(`>>> Entering progress(msg=${msg})`);
    this.progressCallback?.(msg)
	logger.debug(`<<< Exiting progress(msg=${msg})`);
  }

  init() {}

  parse() {
	logger.debug('>>> Entering parse()');
	logger.debug('<<< Exiting parse()');
    throw new Error("'parse' method is not implemented")
  }

  parseData() {
	logger.debug('>>> Entering parseData()');
	logger.debug('<<< Exiting parseData()');
    throw new Error("'parseData' method is not implemented")
  }

  parseTemplate() {
	logger.debug('>>> Entering parseTemplate()');
	logger.debug('<<< Exiting parseTemplate()');
    throw new Error("'parseTemplate' method is not implemented")
  }

  getColumns() {
	logger.debug('>>> Entering getColumns()');
	logger.debug('<<< Exiting getColumns()');
    throw new Error("'getColumns' method is not implemented")
  }

  getTemplate() {
	logger.debug('>>> Entering getTemplate()');
	logger.debug('<<< Exiting getTemplate()');
    throw new Error("'getTemplate' method is not implemented")
  }

  getData() {
	logger.debug('>>> Entering getData()');
	logger.debug('<<< Exiting getData()');
    throw new Error("'getData' method is not implemented")
  }
}

export interface ProgressMessageObjType {
  title: string
  value: string
}
export type ProgressMessageType = string | ProgressMessageObjType
