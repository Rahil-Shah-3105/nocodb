import type { CustomUrlType } from 'nocodb-sdk';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export default class CustomUrl implements CustomUrlType {
  public id?: string;
  public fk_workspace_id?: string;
  public base_id?: string;
  public fk_model_id?: string;
  public view_id?: string;
  public fk_dashboard_id?: string;
  public original_path?: string;
  public custom_path?: string;

  constructor(customUrl: Partial<CustomUrl>) {
	logger.debug(`>>> Entering constructor(customUrl=${customUrl})`);
    Object.assign(this, customUrl);
	logger.debug(`<<< Exiting constructor(customUrl=${customUrl})`);
  }

  public static async get(
    _params: Partial<Pick<CustomUrl, 'id' | 'view_id' | 'custom_path'>>,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(_params=${_params},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting get(_params=${_params},_ncMeta=${_ncMeta})`);
    return {} as CustomUrl;
  }

  public static async getCustomUrlByCustomPath(
    _customPath: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<CustomUrl | undefined> {
	logger.debug(`>>> Entering getCustomUrlByCustomPath(_customPath=${_customPath},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting getCustomUrlByCustomPath(_customPath=${_customPath},_ncMeta=${_ncMeta})`);
    return;
  }

  public static async insert(
    _customUrl: Partial<CustomUrl>,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(_customUrl=${_customUrl},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting insert(_customUrl=${_customUrl},_ncMeta=${_ncMeta})`);
    return {} as CustomUrl;
  }

  public static async list(
    _params: Partial<
      Pick<
        CustomUrl,
        'fk_workspace_id' | 'base_id' | 'fk_model_id' | 'fk_dashboard_id'
      >
    >,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering list(_params=${_params},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting list(_params=${_params},_ncMeta=${_ncMeta})`);
    return [] as CustomUrl[];
  }

  public static async update(
    _id: string,
    _customUrl: Partial<CustomUrl>,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(_id=${_id},_customUrl=${_customUrl},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting update(_id=${_id},_customUrl=${_customUrl},_ncMeta=${_ncMeta})`);
    return {} as CustomUrl;
  }

  public static async checkAvailability(
    _params: Partial<Pick<CustomUrl, 'id' | 'custom_path'>>,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering checkAvailability(_params=${_params},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting checkAvailability(_params=${_params},_ncMeta=${_ncMeta})`);
    return false;
  }

  static async delete(
    _customUrl: Partial<Pick<CustomUrl, 'id' | 'view_id' | 'fk_dashboard_id'>>,
    _ncMeta = Noco.ncMeta,
  ): Promise<any> {}

  static async bulkDelete(
    _params: Partial<
      Pick<CustomUrl, 'fk_workspace_id' | 'base_id' | 'fk_model_id'>
    >,
    _ncMeta = Noco.ncMeta,
  ): Promise<any> {}
}
