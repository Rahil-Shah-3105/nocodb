import { Injectable } from '@nestjs/common';
import {
  AppEvents,
  EventType,
  parseProp,
  UITypes,
  ViewTypes,
} from 'nocodb-sdk';
import type {
  KanbanUpdateReqType,
  UserType,
  ViewCreateReqType,
} from 'nocodb-sdk';
import type { NcRequest } from '~/interface/config';
import type { SelectOption } from '~/models';
import { NcContext } from '~/interface/config';
import { MetaService } from '~/meta/meta.service';
import {
  type ViewWebhookManager,
  ViewWebhookManagerBuilder,
} from '~/utils/view-webhook-manager';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { validatePayload } from '~/helpers';
import { assertPersonalViewAllowed } from '~/helpers/checkPersonalViewFeature';
import { assertNotSandbox } from '~/helpers/sandboxGuards';
import { NcError } from '~/helpers/catchError';
import { TraceCommand } from '~/decorators/trace-command.decorator';
import { OperationName } from '~/command-registry/op-names';
import { KanbanView, Model, User, View } from '~/models';
import NocoCache from '~/cache/NocoCache';
import { CacheScope } from '~/utils/globals';
import NocoSocket from '~/socket/NocoSocket';
const logger = new Logger('CacheMgr');

@Injectable()
export class KanbansService {
  constructor(protected readonly appHooksService: AppHooksService) {}

  async kanbanViewGet(
    context: NcContext,
    param: { kanbanViewId: string },
    ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering kanbanViewGet(context=${context},param=${param},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting kanbanViewGet(context=${context},param=${param},ncMeta=${ncMeta})`);
    return await KanbanView.get(context, param.kanbanViewId, ncMeta);
  }

  @TraceCommand(OperationName.kanbanViewCreate)
  async kanbanViewCreate(
    context: NcContext,
    param: {
      tableId: string;
      kanban: ViewCreateReqType;
      user: UserType;
      req: NcRequest;
      ownedBy?: string;
      viewWebhookManager?: ViewWebhookManager;
    },
    ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering kanbanViewCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
    if (param?.ownedBy) {
      await assertNotSandbox(
        context,
        'Personal views cannot be created in a sandbox. Create them on the production base.',
      );
    }

    validatePayload(
      'swagger.json#/components/schemas/ViewCreateReq',
      param.kanban,
    );

    if (context.schema_locked) {
      NcError.get(context).schemaLocked();
    }

    await assertPersonalViewAllowed(context, param.kanban.lock_type);

    const model = await Model.get(context, param.tableId, false, ncMeta);
	const _startApi_kanbanViewCreate = Date.now();
	logger.info(`kanbanViewCreate(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _startApi_kanbanViewCreate} ms`);
	logger.debug(`kanbanViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): model → ${model}`);

    let fk_cover_image_col_id =
      (param.kanban as KanbanView).fk_cover_image_col_id ?? null;

    // if attachment field not mapped(undefined) and at-least one attachment field exists in the model
    // map the first attachment field, skip if duplicating
    // Skip if copy_from_id is present(which means duplicating)
    if (
      (param.kanban as KanbanView).fk_cover_image_col_id === undefined &&
      !(param.kanban as { copy_from_id: string }).copy_from_id
    ) {
      const attachmentField = (await model.getColumns(context, ncMeta)).find(
        (column) => column.uidt === UITypes.Attachment,
      );
      if (attachmentField) {
		logger.debug(`kanbanViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): attachmentField → ${attachmentField}`);
        fk_cover_image_col_id = attachmentField.id;
      }
    }

    param.kanban.title = param.kanban.title?.trim();
    const existingView = await View.getByTitleOrId(
      context,
      {
        titleOrId: param.kanban.title,
        fk_model_id: param.tableId,
      },
      ncMeta,
    );
    if (existingView) {
      NcError.get(context).duplicateAlias({
        type: 'view',
        alias: param.kanban.title,
        label: 'title',
        base: context.base_id,
        additionalTrace: {
          table: param.tableId,
        },
      });
    }

    const viewWebhookManager =
      param.viewWebhookManager ??
      (
        await new ViewWebhookManagerBuilder(context, ncMeta).withModelId(
          param.tableId,
        )
      ).forCreate();

    const { id } = await View.insertMetaOnly(
      context,
      {
        view: {
          ...param.kanban,
          // todo: sanitize
          fk_model_id: param.tableId,
          type: ViewTypes.KANBAN,
          base_id: model.base_id,
          source_id: model.source_id,
          created_by: param.user?.id,
          owned_by: param.ownedBy || param.user?.id,
          fk_cover_image_col_id,
        },
        model,
        req: param.req,
      },
      ncMeta,
    );

    const view = await View.get(context, id, false, ncMeta);
    await NocoCache.appendToList(
      context,
      CacheScope.VIEW,
      [view.fk_model_id],
      `${CacheScope.VIEW}:${id}`,
    );

	logger.debug(`kanbanViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): view → ${view}`);
    await this.initializeKanbanMetaForGroupingColumn(context, view, ncMeta);

    let owner = param.req.user;
	logger.debug(`kanbanViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): owner → ${owner}`);

    if (param.ownedBy) {
      owner = await User.get(param.ownedBy, ncMeta);
    }

    this.appHooksService.emit(AppEvents.KANBAN_CREATE, {
      view: {
        ...view,
        ...param.kanban,
      },
      user: param.user,
      req: param.req,
      owner,
      context,
    });

    await view.getView<ViewTypes.KANBAN>(context);

    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.META_EVENT,
        payload: {
          action: 'view_create',
          payload: view,
        },
      },
      context.socket_id,
    );

    if (!param.viewWebhookManager) {
      (await viewWebhookManager.withNewViewId(view.id)).emit();
    }

	logger.debug(`<<< Exiting kanbanViewCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
    return view;
  }

  @TraceCommand(OperationName.kanbanViewUpdate)
  async kanbanViewUpdate(
    context: NcContext,
    param: {
      kanbanViewId: string;
      kanban: KanbanUpdateReqType;
      req: NcRequest;
      viewWebhookManager?: ViewWebhookManager;
    },
    ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering kanbanViewUpdate(context=${context},param=${param},ncMeta=${ncMeta})`);
    validatePayload(
      'swagger.json#/components/schemas/KanbanUpdateReq',
      param.kanban,
    );
	const _start_kanbanViewUpdate = Date.now();

    const view = await View.get(context, param.kanbanViewId, false, ncMeta);
	logger.debug(`kanbanViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): view → ${view}`);

    if (!view) {
      NcError.get(context).viewNotFound(param.kanbanViewId);
    }

    const viewWebhookManager =
      param.viewWebhookManager ??
      (
        await (
          await new ViewWebhookManagerBuilder(context, ncMeta).withModelId(
            view.fk_model_id,
          )
        ).withViewId(view.id)
      ).forUpdate();

    const oldKanbanView = await KanbanView.get(
      context,
      param.kanbanViewId,
      ncMeta,
    );

    const groupingColumnChanged =
      oldKanbanView.fk_grp_col_id !== param.kanban.fk_grp_col_id;

    await KanbanView.update(context, param.kanbanViewId, param.kanban, ncMeta);

    if (groupingColumnChanged) {
      const updatedView = await View.get(
        context,
        param.kanbanViewId,
        false,
        ncMeta,
      );
      await this.initializeKanbanMetaForGroupingColumn(
        context,
        updatedView,
        ncMeta,
      );
    }

    let owner = param.req.user;
	logger.debug(`kanbanViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): owner → ${owner}`);

    if (view.owned_by && view.owned_by !== param.req.user?.id) {
      owner = await User.get(view.owned_by, ncMeta);
    }

    const kanbanView = await KanbanView.get(
      context,
      param.kanbanViewId,
      ncMeta,
    );

    this.appHooksService.emit(AppEvents.KANBAN_UPDATE, {
      view: view,
      oldKanbanView,
      kanbanView: kanbanView,
      req: param.req,
      owner,
      context,
    });

    await view.getView<ViewTypes.KANBAN>(context);

    // Strip the stored bcrypt password hash from every outbound payload.
    const safeView = View.maskPasswordForResponse(view);

    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.META_EVENT,
        payload: {
          action: 'view_update',
          payload: safeView,
        },
      },
      context.socket_id,
    );

	logger.debug(`kanbanViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): safeView → ${safeView}`);
    if (!param.viewWebhookManager) {
      (await viewWebhookManager.withNewViewId(view.id)).emit();
    }
	logger.info(`kanbanViewUpdate(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_kanbanViewUpdate} ms`);
    return safeView;
  }

  /**
   * Initialize or update kanban meta for the grouping column
   */
  private async initializeKanbanMetaForGroupingColumn(
    context: NcContext,
    view: View,
    ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering initializeKanbanMetaForGroupingColumn(context=${context},view=${view},ncMeta=${ncMeta})`);
    const kanbanView = await KanbanView.get(context, view.id, ncMeta);

	const _startApi_initializeKanbanMetaForGroupingColumn = Date.now();
	logger.info(`initializeKanbanMetaForGroupingColumn(context=${context}, view=${view}, ncMeta=${ncMeta}): API call took ${Date.now() - _startApi_initializeKanbanMetaForGroupingColumn} ms`);
	logger.debug(`initializeKanbanMetaForGroupingColumn(context=${context},view=${view},ncMeta=${ncMeta}): kanbanView → ${kanbanView}`);
    if (!kanbanView.fk_grp_col_id) {
      return; // No grouping column set
    }

    const model = await Model.get(context, view.fk_model_id, false, ncMeta);
    const column = (await model.getColumns(context, ncMeta)).find(
      (col) => col.id === kanbanView.fk_grp_col_id,
    );

	logger.debug(`initializeKanbanMetaForGroupingColumn(context=${context},view=${view},ncMeta=${ncMeta}): model → ${model}`);
	logger.debug(`initializeKanbanMetaForGroupingColumn(context=${context},view=${view},ncMeta=${ncMeta}): column → ${column}`);
    if (!column || column.uidt !== UITypes.SingleSelect) {
      return; // Only handle SingleSelect columns
    }

    // Update groupingFieldColumn in view meta
    const viewMeta = parseProp(view?.meta) || {};
    await View.update(context, view.id, {
      ...view,
      meta: {
        ...viewMeta,
        groupingFieldColumn: column,
      },
    });

	logger.debug(`initializeKanbanMetaForGroupingColumn(context=${context},view=${view},ncMeta=${ncMeta}): viewMeta → ${viewMeta}`);
    // Update kanban stack meta
    const colOptions = await column.getColOptions(context);
	logger.debug(`initializeKanbanMetaForGroupingColumn(context=${context},view=${view},ncMeta=${ncMeta}): colOptions → ${colOptions}`);
    if (colOptions?.options) {
      const stackMetaObj = parseProp(kanbanView.meta) || {};
	logger.debug(`initializeKanbanMetaForGroupingColumn(context=${context},view=${view},ncMeta=${ncMeta}): stackMetaObj → ${stackMetaObj}`);

      if (!stackMetaObj[column.id]) {
        stackMetaObj[column.id] = [];
      }

      // Build new stack meta based on column options
      const newStackMeta = [];
      const existingStacks = stackMetaObj[column.id] || [];

      // Add uncategorized stack first (preserve its existing order if it exists)
      const existingUncategorized = existingStacks.find(
        (stack) => stack.id === 'uncategorized',
      );
      const uncategorizedStack = existingUncategorized || {
        id: 'uncategorized',
        title: null,
        order: 0,
        color: '#6A7184',
        collapsed: false,
      };
      newStackMeta.push(uncategorizedStack);

      // Process each column option, preserving existing order when possible
      let currentMaxOrder = Math.max(
        ...existingStacks.map((s) => s.order || 0),
        0,
      );

      for (const option of colOptions.options) {
        const existingStack = existingStacks.find(
          (stack) => stack.id === option.id,
        );

        if (existingStack) {
          // Update existing stack with new option data but preserve order and collapsed state
          newStackMeta.push({
            ...option,
            order: existingStack.order, // Preserve existing order
            collapsed: existingStack.collapsed || false,
          });
        } else {
          // Add new stack for new option - assign next available order
          currentMaxOrder += 1; // Increment for each new item
          newStackMeta.push({
            ...option,
            order: currentMaxOrder,
            collapsed: false,
          });
        }
      }

      // Sort by preserved/assigned order
      newStackMeta.sort((a, b) => (a.order || 0) - (b.order || 0));

	logger.debug(`<<< Exiting initializeKanbanMetaForGroupingColumn(context=${context},view=${view},ncMeta=${ncMeta})`);
      // Update kanban view meta
      stackMetaObj[column.id] = newStackMeta;
      await KanbanView.update(context, kanbanView.fk_view_id, {
        meta: stackMetaObj,
      });
    }
  }

  async kanbanOptionsReorder(
    context: NcContext,
    param: {
      kanbanViewId: string;
      optionsOrder: string[];
      req: NcRequest;
      viewWebhookManager?: ViewWebhookManager;
    },
    ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering kanbanOptionsReorder(context=${context},param=${param},ncMeta=${ncMeta})`);
    const kanbanView = await this.kanbanViewGet(context, param, ncMeta);
    const modelView = await View.get(
      context,
      kanbanView.fk_view_id,
      false,
      ncMeta,
    );

	const _startApi_kanbanOptionsReorder = Date.now();
	logger.info(`kanbanOptionsReorder(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _startApi_kanbanOptionsReorder} ms`);
    const viewWebhookManager =
      param.viewWebhookManager ??
      (
        await (
          await new ViewWebhookManagerBuilder(context, ncMeta).withModelId(
            modelView.fk_model_id,
          )
        ).withViewId(modelView.id)
      ).forUpdate();

    const model = await Model.get(
      context,
      modelView.fk_model_id,
      false,
      ncMeta,
    );
    const column = (await model.getColumns(context, ncMeta)).find(
      (col) => col.id === kanbanView.fk_grp_col_id,
    );
    if (!column) {
	logger.debug(`kanbanOptionsReorder(context=${context},param=${param},ncMeta=${ncMeta}): kanbanView → ${kanbanView}`);
	logger.debug(`kanbanOptionsReorder(context=${context},param=${param},ncMeta=${ncMeta}): column → ${column}`);
      NcError.get(context).fieldNotFound(kanbanView.fk_grp_col_id);
    }
    const options = (await column.getColOptions(context))
      .options as SelectOption[];
    const metaOptions: any[] = parseProp(kanbanView.meta)?.[column.id] ?? [];
	logger.debug(`kanbanOptionsReorder(context=${context},param=${param},ncMeta=${ncMeta}): options → ${options}`);
    if (metaOptions.length === 0) {
      metaOptions.push({
        id: 'uncategorized',
        title: null,
        order: 1,
        color: '#6A7184',
        collapsed: false,
      });
    }
    for (const option of options) {
      if (!metaOptions.some((k) => k.id === option.id)) {
        metaOptions.push({
          ...option,
          order: metaOptions.length,
          collapsed: false,
        });
      }
    }
    let maxOrder = 1;
	logger.debug(`kanbanOptionsReorder(context=${context},param=${param},ncMeta=${ncMeta}): maxOrder → ${maxOrder}`);
    const optionsOrderMap = param.optionsOrder.reduce((acc, val, idx) => {
      acc[val] = idx + 1;
	logger.debug(`kanbanOptionsReorder(context=${context},param=${param},ncMeta=${ncMeta}): optionsOrderMap → ${optionsOrderMap}`);
      return acc;
    }, {});

    const unorderedMetaOptions = [];
    for (const metaOption of metaOptions) {
      if (metaOption.id === 'uncategorized') {
        metaOption.order = 1;
      } else if (optionsOrderMap[metaOption.title]) {
        metaOption.order = optionsOrderMap[metaOption.title];
        maxOrder = Math.max(metaOption.order, maxOrder);
      } else {
        unorderedMetaOptions.push(metaOption);
      }
    }
    unorderedMetaOptions.forEach((opt, idx) => {
      opt.order = maxOrder + idx + 1;
    });

    return await this.kanbanViewUpdate(
      context,
      {
        kanbanViewId: param.kanbanViewId,
        kanban: {
          ...kanbanView,
          meta: {
            ...(parseProp(kanbanView.meta) ?? {}),
            [column.id]: metaOptions.sort((a, b) => a.order - b.order),
          },
        },
        req: param.req,
        viewWebhookManager,
      },
      ncMeta,
    );
	logger.debug(`<<< Exiting kanbanOptionsReorder(context=${context},param=${param},ncMeta=${ncMeta})`);

    if (!param.viewWebhookManager) {
      (await viewWebhookManager.withNewViewId(modelView.id)).emit();
    }
  }
}
