import type { Api } from 'nocodb-sdk'
import JSONTemplateAdapter from './JSONTemplateAdapter'
import type { ProgressMessageType } from './TemplateGenerator'
const logger = NcDebug.initLogger()

export default class JSONUrlTemplateAdapter extends JSONTemplateAdapter {
  url: string
  $api: any

  constructor(
    url: string,
    parserConfig: Record<string, any>,
    api: Api<any>,
    progressCallback?: (msg: ProgressMessageType) => void,
  ) {
	logger.debug(`>>> Entering constructor(url=${url},parserConfig=${parserConfig},api=${api},progressCallback=${progressCallback})`);
    // const { $api } = useNuxtApp()
    super({}, parserConfig, progressCallback)
    this.url = url
    this.$api = api
	logger.debug(`constructor(url=${url},parserConfig=${parserConfig},api=${api},progressCallback=${progressCallback}): this.url → ${this.url}`);
  }

  async init() {
	logger.debug('>>> Entering init()');
    this.progress('Downloading json file')
    const data = await this.$api.utils.axiosRequestMake({
      apiMeta: {
        url: this.url,
      },
    })
    this._jsonData = data
	logger.debug(`init(): data → ${data}`);
    await super.init()
	logger.debug('<<< Exiting init()');
  }
}
