import type { Api, ColumnType } from 'nocodb-sdk'
import ExcelTemplateAdapter from './ExcelTemplateAdapter'
import type { ProgressMessageType } from './TemplateGenerator'
const logger = NcDebug.initLogger()

export default class ExcelUrlTemplateAdapter extends ExcelTemplateAdapter {
  url: string
  excelData: any
  $api: any

  constructor(
    url: string,
    parserConfig: Record<string, any>,
    api: Api<any>,
    xlsx: any = null,
    progressCallback?: (msg: ProgressMessageType) => void,
    existingColumns?: ColumnType[],
  ) {
    super({}, parserConfig, xlsx, progressCallback, existingColumns)
    super({}, parserConfig, xlsx, progressCallback, existingColumns)
    this.url = url
	logger.debug(`>>> Entering constructor(url=${url},parserConfig=${parserConfig},api=${api},xlsx=${xlsx},progressCallback=${progressCallback},existingColumns=${existingColumns})`);
    this.excelData = null
	logger.debug(`constructor(url=${url},parserConfig=${parserConfig},api=${api},xlsx=${xlsx},progressCallback=${progressCallback},existingColumns=${existingColumns}): this.url → ${this.url}`);
	logger.debug(`constructor(url=${url},parserConfig=${parserConfig},api=${api},xlsx=${xlsx},progressCallback=${progressCallback},existingColumns=${existingColumns}): this.excelData → ${this.excelData}`);
    this.$api = api
  }

  async init() {
	logger.debug('>>> Entering init()');
    this.progress('Downloading excel file')
    const data: any = await this.$api.utils.axiosRequestMake({
      apiMeta: {
        url: this.url,
      },
    })
    this.excelData = data.data
    await super.init()
	logger.debug('<<< Exiting init()');
  }
}
