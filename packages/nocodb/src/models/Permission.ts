import type {
  PermissionEntity,
  PermissionGrantedType,
  PermissionKey,
  PermissionRole,
  ProjectRoles,
  WorkspaceUserRoles,
} from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export default class Permission {
  id: string;
  fk_workspace_id: string;
  base_id: string;
  entity: PermissionEntity;
  entity_id: string;
  permission: PermissionKey;
  created_by: string;
  enforce_for_form: boolean;
  enforce_for_automation: boolean;
  granted_type: PermissionGrantedType;
  granted_role: PermissionRole;

  subjects?: {
    type: 'user' | 'team';
    id: string;
  }[];

  constructor(permission: Permission) {
	logger.debug(`>>> Entering constructor(permission=${permission})`);
    Object.assign(this, permission);
	logger.debug(`<<< Exiting constructor(permission=${permission})`);
  }
  public static async list(
    context: NcContext,
    baseId: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<Permission[]> {
	logger.debug(`>>> Entering list(context=${context},baseId=${baseId},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting list(context=${context},baseId=${baseId},_ncMeta=${_ncMeta})`);
    return [];
  }

  // placeholder for actual permission check logic
  static async isAllowed(
    _context: NcContext,
    _permissionObj: Permission,
    _user: {
      id: string;
      role: ProjectRoles | WorkspaceUserRoles;
    },
  ): Promise<boolean> {
	logger.debug(`>>> Entering isAllowed(_context=${_context},_permissionObj=${_permissionObj},_user=${_user})`);
	logger.debug(`<<< Exiting isAllowed(_context=${_context},_permissionObj=${_permissionObj},_user=${_user})`);
    return true;
  }
}
