import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { MetaTable, RootScopes } from '~/utils/globals';

export default class Workspace {
  id?: string;
  title?: string;
  fk_user_id?: string;
  status?: number;
  plan?: string;
  fk_org_id?: string;

  constructor(workspace: any) {
	logger.debug(`>>> Entering constructor(workspace=${workspace})`);
    Object.assign(this, workspace);
	logger.debug(`<<< Exiting constructor(workspace=${workspace})`);
  }

  public static async getByTitle(..._args: any) {
	logger.debug(`>>> Entering getByTitle(_args=${_args})`);
	logger.debug(`<<< Exiting getByTitle(_args=${_args})`);
    return undefined;
  }

  public static async get(
    workspaceId: string,
    _force?: boolean,
    ncMeta = Noco.ncMeta,
    _withStats?: boolean,
  ): Promise<Workspace | null> {
	logger.debug(`>>> Entering get(workspaceId=${workspaceId},_force=${_force},ncMeta=${ncMeta},_withStats=${_withStats})`);
    const workspace = await ncMeta.metaGet2(
      RootScopes.WORKSPACE,
      RootScopes.WORKSPACE,
      MetaTable.WORKSPACE,
      workspaceId,
    );
	logger.debug(`<<< Exiting get(workspaceId=${workspaceId},_force=${_force},ncMeta=${ncMeta},_withStats=${_withStats})`);
    return workspace ? new Workspace(workspace) : null;
  }

  public static async insert(..._args: any) {
	logger.debug(`>>> Entering insert(_args=${_args})`);
	logger.debug(`<<< Exiting insert(_args=${_args})`);
    return null;
  }

  public static async update(..._args: any) {
	logger.debug(`>>> Entering update(_args=${_args})`);
	logger.debug(`<<< Exiting update(_args=${_args})`);
    return null;
  }

  public static async updateStatusAndPlan(..._args: any) {
	logger.debug(`>>> Entering updateStatusAndPlan(_args=${_args})`);
	logger.debug(`<<< Exiting updateStatusAndPlan(_args=${_args})`);
    return null;
  }

  public static async delete(..._args: any) {}

  public static async softDelete(..._args: any) {
	logger.debug(`>>> Entering softDelete(_args=${_args})`);
	logger.debug(`<<< Exiting softDelete(_args=${_args})`);
    return false;
  }

  static async list(..._args: any) {
	logger.debug(`>>> Entering list(_args=${_args})`);
	logger.debug(`<<< Exiting list(_args=${_args})`);
    return [];
  }

  static async count(..._args: any) {
	logger.debug(`>>> Entering count(_args=${_args})`);
	logger.debug(`<<< Exiting count(_args=${_args})`);
    return 0;
  }

  static async listByOrgId(..._args: any) {
	logger.debug(`>>> Entering listByOrgId(_args=${_args})`);
	logger.debug(`<<< Exiting listByOrgId(_args=${_args})`);
    return [];
  }

  static async updateOrgId(..._args: any) {
	logger.debug(`>>> Entering updateOrgId(_args=${_args})`);
	logger.debug(`<<< Exiting updateOrgId(_args=${_args})`);
    return null;
  }

  public static async getFirstWorkspace(
    ncMeta = Noco.ncMeta,
  ): Promise<Workspace | null> {
	logger.debug(`>>> Entering getFirstWorkspace(ncMeta=${ncMeta})`);
    const workspace = await ncMeta
      .knexConnection(MetaTable.WORKSPACE)
      .orderBy('created_at', 'asc')
      .first();
	logger.debug(`<<< Exiting getFirstWorkspace(ncMeta=${ncMeta})`);
    return workspace ? new Workspace(workspace) : null;
  }

  public static async getResourceStats(..._args: any) {
	logger.debug(`>>> Entering getResourceStats(_args=${_args})`);
	logger.debug(`<<< Exiting getResourceStats(_args=${_args})`);
    return {};
  }

  public static async getStorageStats(..._args: any) {
	logger.debug(`>>> Entering getStorageStats(_args=${_args})`);
	logger.debug(`<<< Exiting getStorageStats(_args=${_args})`);
    return null;
  }

  public static async clearWorkspaceStatsCache(..._args: any) {}
}
