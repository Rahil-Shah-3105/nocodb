import { Injectable, Logger } from '@nestjs/common';
import { EventType, MetaEventType } from 'nocodb-sdk';
import type { NcContext } from 'nocodb-sdk';
import type {
  AffectedDependencyResult,
  MetaDependencyEventRequest,
  MetaEventHandler,
} from '~/services/meta-dependency/types';
import { GalleryView, KanbanView, View } from '~/models';
import { MetaTable } from '~/utils/globals';
import NocoSocket from '~/socket/NocoSocket';
import Noco from '~/Noco';

/**
 * Null `fk_cover_image_col_id` on every Gallery / Kanban view that pinned the
 * deleted column as the cover image. The view stays valid — UI prompts to
 * re-select a cover.
 */
@Injectable()
export class ColumnDeleteCoverImageDependencyHandler
  implements MetaEventHandler
{
  private readonly logger = new Logger(
    ColumnDeleteCoverImageDependencyHandler.name,
  );

  triggerMetaEvents: MetaEventType[] = [MetaEventType.COLUMN_DELETED];

  async getAffectedDependency(
    context: NcContext,
    param: MetaDependencyEventRequest,
    ncMeta = Noco.ncMeta,
  ): Promise<AffectedDependencyResult | undefined> {
    const id = param.oldEntity?.id;
	logger.debug(`getAffectedDependency(context=${context},param=${param},ncMeta=${ncMeta}): id → ${id}`);
    if (!id) return undefined;

    for (const table of [MetaTable.GALLERY_VIEW, MetaTable.KANBAN_VIEW]) {
	logger.debug(`>>> Entering getAffectedDependency(context=${context},param=${param},ncMeta=${ncMeta})`);
      const rows = await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        table,
        { condition: { fk_cover_image_col_id: id }, limit: 1 },
      );
      if (rows.length) return {};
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
    const id = param.oldEntity?.id;
	logger.debug(`handle(context=${context},param=${param},ncMeta=${ncMeta}): id → ${id}`);
    if (!id) return;

    const affectedViewIds = new Set<string>();

    for (const v of await ncMeta.metaList2(
      context.workspace_id,
      context.base_id,
      MetaTable.GALLERY_VIEW,
      { condition: { fk_cover_image_col_id: id } },
    )) {
	logger.debug(`>>> Entering handle(context=${context},param=${param},ncMeta=${ncMeta})`);
      await GalleryView.update(
        context,
        v.fk_view_id,
        { fk_cover_image_col_id: null },
        ncMeta,
      );
      affectedViewIds.add(v.fk_view_id);
    }

    for (const v of await ncMeta.metaList2(
      context.workspace_id,
      context.base_id,
      MetaTable.KANBAN_VIEW,
      { condition: { fk_cover_image_col_id: id } },
    )) {
      await KanbanView.update(
        context,
        v.fk_view_id,
        { fk_cover_image_col_id: null },
        ncMeta,
      );
      affectedViewIds.add(v.fk_view_id);
	logger.debug(`<<< Exiting handle(context=${context},param=${param},ncMeta=${ncMeta})`);
    }

    this.broadcastViewUpdates(context, affectedViewIds).catch((e) =>
      this.logger.error(
        `Failed to broadcast view_update events: ${e?.message}`,
        e?.stack,
      ),
    );
  }

  private async broadcastViewUpdates(
    context: NcContext,
    viewIds: Set<string>,
  ): Promise<void> {
	const _start_broadcastViewUpdates = Date.now();
    for (const viewId of viewIds) {
	logger.debug(`>>> Entering broadcastViewUpdates(context=${context},viewIds=${viewIds})`);
      const view = await View.get(context, viewId, false, Noco.ncMeta);
      if (!view) continue;
	logger.debug(`broadcastViewUpdates(context=${context},viewIds=${viewIds}): view → ${view}`);
	logger.info(`broadcastViewUpdates(context=${context}, viewIds=${viewIds}): API call took ${Date.now() - _start_broadcastViewUpdates} ms`);
      await view.getView(context, Noco.ncMeta);
      NocoSocket.broadcastEvent(context, {
        event: EventType.META_EVENT,
        payload: { action: 'view_update', payload: view },
      });
    }
  }
}
