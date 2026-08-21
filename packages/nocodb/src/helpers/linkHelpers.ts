import { type NcContext, parseProp } from 'nocodb-sdk';
import type { LinksColumn } from '~/models';
import { type Column } from '~/models';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export const getCustomLinkParam = async (
  _context: NcContext,
  {
    col,
  }: { col: Column; colOptions: LinksColumn; mapId?: (id: string) => string },
  _ncMeta = Noco.ncMeta,
) => {
logger.debug(`>>> Entering getCustomLinkParam(_context=${_context},col=${col},_ncMeta=${_ncMeta})`);
  if (!parseProp(col.meta).custom) {
	logger.debug(`<<< Exiting getCustomLinkParam(_context=${_context},col=${col},_ncMeta=${_ncMeta})`);
    return;
  }
};
