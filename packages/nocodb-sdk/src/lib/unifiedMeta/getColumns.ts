import logger from "../../utils/logger.js";
import { NcContext } from '../ncTypes';
import { UnifiedMetaType } from '../types';

export const getColumns = async (
  context: NcContext,
  { model }: { model: UnifiedMetaType.IModel }
) => {
logger.debug(`>>> Entering getColumns(context=${context},model=${model})`);
  if (!model) {
    return undefined;
  }
  if ('columns' in model && model.columns?.length) {
    return await model.columns;
  } else if ('getColumns' in model) {
    return await model.getColumns({
      ...context,
      base_id: model.base_id || context.base_id,
    });
  }
logger.debug(`<<< Exiting getColumns(context=${context},model=${model})`);
  return undefined;
};
