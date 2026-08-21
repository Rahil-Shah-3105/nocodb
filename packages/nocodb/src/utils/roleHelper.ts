import {
  extractProjectRolePower,
  extractWorkspaceRolePower,
  hasMinimumRoleAccess,
} from 'nocodb-sdk';
import { NcError } from 'src/helpers/catchError';
import type { ProjectRoles } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');

// Re-export getProjectRole from nocodb-sdk to keep backward compatibility
export { getProjectRole } from 'nocodb-sdk';

/**
 * Get the power of the project role of the user.
 * @param user - The user object.
 * @returns The power of the project role of the user.
 */
export function getProjectRolePower(user: any) {
logger.debug(`>>> Entering getProjectRolePower(user=${user})`);
logger.debug(`<<< Exiting getProjectRolePower(user=${user})`);
  return extractProjectRolePower(user, () => {
    NcError.badRequest('Forbidden');
  });
}

/**
 * Get the power of the workspace role of the user.
 * @param user - The user object.
 * @returns The power of the workspace role of the user.
 */
export function getWorkspaceRolePower(user: any) {
logger.debug(`>>> Entering getWorkspaceRolePower(user=${user})`);
logger.debug(`<<< Exiting getWorkspaceRolePower(user=${user})`);
  return extractWorkspaceRolePower(user, () => {
    NcError.badRequest('Forbidden');
  });
}

/**
 * Check if the user has the minimum role to access the resource.
 * @param user - The user object.
 * @param minimumRole - The minimum role to access the resource.
 * @returns True if the user has the minimum role, false otherwise.
 */
export function hasMinimumRole(user: any, minimumRole: ProjectRoles): boolean {
  return hasMinimumRoleAccess(user, minimumRole, () => {
logger.debug(`>>> Entering hasMinimumRole(user=${user},minimumRole=${minimumRole})`);
    NcError.badRequest('Forbidden');
  });
}
