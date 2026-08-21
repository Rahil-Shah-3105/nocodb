const logger = NcDebug.initLogger()
import { type ColumnType } from 'nocodb-sdk'
import {
  canEnableUniqueConstraint as checkCanEnableUniqueConstraint,
  isUniqueConstraintSupportedType,
} from '~/utils/uniqueConstraintHelpers'

export function useUniqueConstraintHelpers() {
logger.debug('>>> Entering useUniqueConstraintHelpers()');
  return {
    isUniqueConstraintSupportedType,
    canEnableUniqueConstraint: (column: ColumnType, isXcdbBase: boolean) => checkCanEnableUniqueConstraint(column, isXcdbBase),
  }
logger.debug('<<< Exiting useUniqueConstraintHelpers()');
}
