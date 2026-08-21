import type { NcContext } from 'nocodb-sdk';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export async function getBaseSchema(
  _context: NcContext,
  _ncMeta = Noco.ncMeta,
) {
  // Not Implemented
}

export async function cleanBaseSchemaCacheForBase(_baseId: string) {
logger.debug(`>>> Entering cleanBaseSchemaCacheForBase(_baseId=${_baseId})`);
  // Not Implemented
logger.debug(`<<< Exiting cleanBaseSchemaCacheForBase(_baseId=${_baseId})`);
}

export async function cleanBaseSchemaCacheForWorkspace(_workspaceId: string) {
logger.debug(`>>> Entering cleanBaseSchemaCacheForWorkspace(_workspaceId=${_workspaceId})`);
  // Not Implemented
logger.debug(`<<< Exiting cleanBaseSchemaCacheForWorkspace(_workspaceId=${_workspaceId})`);
}
