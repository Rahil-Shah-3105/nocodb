import logger from "../../utils/logger.js";
import { NcContext } from '~/lib/ncTypes';

export const getContextFromObject = (obj: {
  base_id: string;
  fk_workspace_id?: string;
}) => {
logger.debug(`>>> Entering getContextFromObject(obj=${obj})`);
  if (!obj) {
logger.debug(`<<< Exiting getContextFromObject(obj=${obj})`);
    return undefined;
  }
  return <NcContext>{
    base_id: obj.base_id,
    workspace_id: obj.fk_workspace_id,
  };
};
