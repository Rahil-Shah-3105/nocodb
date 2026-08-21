import { Injectable } from '@nestjs/common';
import { MetaEventType, parseProp, UITypes } from 'nocodb-sdk';
import type { NcContext } from 'nocodb-sdk';
import type {
  AffectedDependencyResult,
  MetaDependencyEventRequest,
  MetaEventHandler,
} from '../../types';
import { Filter } from '~/models';
import { MetaTable } from '~/cli';
import { parseMetaProp, stringifyMetaProp } from '~/utils/modelUtils';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

/**
 * @class ColumnTimezoneUpdateDependencyHandler
 * @description Handles updates to column timezones and propagates these changes to dependent filters.
 * This class is responsible for identifying when a column's timezone changes (for DateTime, Date, or Formula types)
 * and then updating any associated filter expressions that rely on that column's timezone.
 */
@Injectable()
export class ColumnTimezoneUpdateDependencyHandler implements MetaEventHandler {
  triggerMetaEvents: MetaEventType[] = [MetaEventType.COLUMN_UPDATED];
  async getAffectedDependency(
    context: NcContext,
    param: MetaDependencyEventRequest,
    ncMeta = Noco.ncMeta,
  ): Promise<AffectedDependencyResult> {
    let validForProcess = false;
	logger.debug(`getAffectedDependency(context=${context},param=${param},ncMeta=${ncMeta}): validForProcess → ${validForProcess}`);
    const affectedColumnIds: string[] = [];
    const newEntityMeta = parseProp(param.newEntity.meta);
	logger.debug(`getAffectedDependency(context=${context},param=${param},ncMeta=${ncMeta}): newEntityMeta → ${newEntityMeta}`);
    const oldEntityMeta = parseProp(param.oldEntity.meta);
    if (
      [UITypes.DateTime, UITypes.Date].includes(param.newEntity.uidt) &&
      // we leave it as is if the new meta timezone empty / not set
      newEntityMeta.timezone &&
      newEntityMeta.timezone !== oldEntityMeta.timezone
    ) {
	logger.debug(`>>> Entering getAffectedDependency(context=${context},param=${param},ncMeta=${ncMeta})`);
      validForProcess = true;
      affectedColumnIds.push(param.newEntity.id);
    } else if (
      [UITypes.Formula].includes(param.newEntity.uidt) &&
      newEntityMeta.display_column_meta?.timezone &&
      newEntityMeta.display_column_meta?.timezone !==
        oldEntityMeta.display_column_meta?.timezone
    ) {
      validForProcess = true;
      affectedColumnIds.push(param.newEntity.id);
    }

    if (validForProcess) {
      return {
        filters: await ncMeta.metaList2(
          context.workspace_id,
          context.base_id,
          MetaTable.FILTER_EXP,
          {
            xcCondition: (qb) => qb.whereIn('fk_column_id', affectedColumnIds),
          },
        ),
      };
    }
	logger.debug(`<<< Exiting getAffectedDependency(context=${context},param=${param},ncMeta=${ncMeta})`);
    return undefined;
  }

  async handle(
    context: NcContext,
    param: MetaDependencyEventRequest & {
      affectedDependencyResult: AffectedDependencyResult;
    },
    ncMeta = Noco.ncMeta,
  ): Promise<void> {
    if (!param.affectedDependencyResult.filters?.length) {
	logger.debug(`>>> Entering handle(context=${context},param=${param},ncMeta=${ncMeta})`);
      return;
    }
    let timezone: string;
    if (
      [UITypes.DateTime, UITypes.Date].includes(param.newEntity.uidt) &&
      parseProp(param.newEntity.meta).timezone
    ) {
      timezone = parseProp(param.newEntity.meta).timezone;
    } else if (
      [UITypes.Formula].includes(param.newEntity.uidt) &&
      parseProp(param.newEntity.meta).display_column_meta?.timezone
    ) {
      timezone = parseProp(param.newEntity.meta).display_column_meta?.timezone;
    }
    for (const each of param.affectedDependencyResult.filters as Filter[]) {
      each.meta = parseMetaProp(each);
	logger.debug(`<<< Exiting handle(context=${context},param=${param},ncMeta=${ncMeta})`);
      each.meta.timezone = timezone;
      await Filter.update(
        {
          ...context,
          base_id: each.base_id,
          workspace_id: each.fk_workspace_id,
        },
        each.id,
        { ...each, meta: stringifyMetaProp(each) },
        ncMeta,
      );
    }
  }
}
