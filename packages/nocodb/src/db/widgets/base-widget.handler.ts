const logger = new Logger('CacheMgr');
export interface WidgetDependency {
  id: string;
  path?: string;
  widgetType?: string;
  widgetSubtype?: string;
}

export interface WidgetDependencies {
  columns: WidgetDependency[];
  models: WidgetDependency[];
  views: WidgetDependency[];
}

export class BaseWidgetHandler {
  async validateWidgetData(..._args: Array<unknown>) {
	logger.debug(`>>> Entering validateWidgetData(_args=${_args})`);
	logger.debug(`<<< Exiting validateWidgetData(_args=${_args})`);
    return [];
  }

  async getWidgetData(_params: unknown) {
	logger.debug(`>>> Entering getWidgetData(_params=${_params})`);
	logger.debug(`<<< Exiting getWidgetData(_params=${_params})`);
    return {};
  }

  async formatValue(..._params: Array<unknown>) {
	logger.debug(`>>> Entering formatValue(_params=${_params})`);
	logger.debug(`<<< Exiting formatValue(_params=${_params})`);
    return {};
  }
  async serializeOrDeserializeWidget(..._params: Array<unknown>) {
	logger.debug(`>>> Entering serializeOrDeserializeWidget(_params=${_params})`);
	logger.debug(`<<< Exiting serializeOrDeserializeWidget(_params=${_params})`);
    return {};
  }

  public extractDependencies(_widget: any): WidgetDependencies {
	logger.debug(`>>> Entering extractDependencies(_widget=${_widget})`);
	logger.debug(`<<< Exiting extractDependencies(_widget=${_widget})`);
    return {
      columns: [],
      models: [],
      views: [],
    };
  }
}
