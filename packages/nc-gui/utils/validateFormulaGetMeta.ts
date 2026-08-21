import type { TableType, UnifiedMetaType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export const validateFormulaGetMeta = (
  getMeta: (
    baseId: string,
    tableIdOrTitle: string,
    force?: boolean,
    skipIfCacheMiss?: boolean,
    disableError?: boolean,
    navigateOnNotFound?: boolean,
  ) => Promise<TableType | null>,
) => {
logger.debug(`>>> Entering validateFormulaGetMeta(getMeta=${getMeta})`);
logger.debug(`<<< Exiting validateFormulaGetMeta(getMeta=${getMeta})`);
  return (async (context, { id }) => {
    return getMeta(context.base_id, id, false, false)
  }) as UnifiedMetaType.IGetModel
}
