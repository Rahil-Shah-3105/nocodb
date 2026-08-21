import { Injectable } from '@nestjs/common';
import { AppEvents, EventType, ViewTypes } from 'nocodb-sdk';
import type {
  FormUpdateReqType,
  UserType,
  ViewCreateReqType,
} from 'nocodb-sdk';
import type { NcRequest } from '~/interface/config';
import { MetaService } from '~/meta/meta.service';
import { NcContext } from '~/interface/config';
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
import { FormView, Model, Source, User, View } from '~/models';
import NocoCache from '~/cache/NocoCache';
import { CacheScope } from '~/utils/globals';
import NocoSocket from '~/socket/NocoSocket';
const logger = new Logger('CacheMgr');

@Injectable()
export class FormsService {
  constructor(protected readonly appHooksService: AppHooksService) {}

  async formViewGet(context: NcContext, param: { formViewId: string }) {
	logger.debug(`>>> Entering formViewGet(context=${context},param=${param})`);
	logger.debug(`<<< Exiting formViewGet(context=${context},param=${param})`);
    return await FormView.getWithInfo(context, param.formViewId);
  }

  @TraceCommand(OperationName.formViewCreate)
  async formViewCreate(
    context: NcContext,
    param: {
      tableId: string;
      body: ViewCreateReqType;
      user: UserType;
      req: NcRequest;
      ownedBy?: string;
      viewWebhookManager?: ViewWebhookManager;
    },
    ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering formViewCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
	const _start_formViewCreate = Date.now();
    if (param?.ownedBy) {
      await assertNotSandbox(
        context,
        'Personal views cannot be created in a sandbox. Create them on the production base.',
      );
    }

    validatePayload(
      'swagger.json#/components/schemas/ViewCreateReq',
      param.body,
    );

    if (context.schema_locked) {
      NcError.get(context).schemaLocked();
    }

    await assertPersonalViewAllowed(context, param.body.lock_type);

    const model = await Model.get(context, param.tableId, false, ncMeta);
	logger.debug(`formViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): model → ${model}`);

    if (model.synced) {
      NcError._.prohibitedSyncTableOperation({
        modelName: model.title,
        operation: 'create_form_view',
      });
    }

    const source = await Source.get(context, model.source_id);
	logger.debug(`formViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): source → ${source}`);

    if (source.is_data_readonly) {
      NcError.get(context).sourceDataReadOnly(source.alias);
    }

    param.body.title = param.body.title?.trim();
    const existingView = await View.getByTitleOrId(
      context,
      {
        titleOrId: param.body.title,
        fk_model_id: param.tableId,
      },
      ncMeta,
    );
    if (existingView) {
      NcError.get(context).duplicateAlias({
        type: 'view',
        alias: param.body.title,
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
          ...param.body,
          // todo: sanitize
          fk_model_id: param.tableId,
          type: ViewTypes.FORM,
          base_id: model.base_id,
          source_id: model.source_id,
          created_by: param.user?.id,
          owned_by: param.ownedBy || param.user?.id,
        },
        model,
        req: param.req,
      },
      ncMeta,
    );

    // populate  cache and add to list since the list cache already exist
    const view = await View.get(context, id, false, ncMeta);
    await NocoCache.appendToList(
      context,
      CacheScope.VIEW,
      [view.fk_model_id],
      `${CacheScope.VIEW}:${id}`,
    );

	logger.debug(`formViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): view → ${view}`);
    let owner = param.req.user;
	logger.debug(`formViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): owner → ${owner}`);

    if (param.ownedBy) {
      owner = await User.get(param.ownedBy, ncMeta);
    }

    this.appHooksService.emit(AppEvents.FORM_CREATE, {
      user: param.user,
      view,
      req: param.req,
      owner,
      context,
    });

    await view.getViewWithInfo(context);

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

	logger.info(`formViewCreate(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_formViewCreate} ms`);
	logger.debug(`<<< Exiting formViewCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
    return view;
  }

  @TraceCommand(OperationName.formViewUpdate)
  async formViewUpdate(
    context: NcContext,
    param: {
      formViewId: string;
      form: FormUpdateReqType;
      req: NcRequest;
      viewWebhookManager?: ViewWebhookManager;
    },
    ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering formViewUpdate(context=${context},param=${param},ncMeta=${ncMeta})`);
    validatePayload(
      'swagger.json#/components/schemas/FormUpdateReq',
      param.form,
    );
	const _start_formViewUpdate = Date.now();
    const view = await View.get(context, param.formViewId, false, ncMeta);
	logger.debug(`formViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): view → ${view}`);

    if (!view) {
      NcError.get(context).viewNotFound(param.formViewId);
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

    const oldFormView = await FormView.get(context, param.formViewId, ncMeta);
	logger.debug(`formViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): oldFormView → ${oldFormView}`);

    await FormView.update(context, param.formViewId, param.form, ncMeta);

    let owner = param.req.user;
	logger.debug(`formViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): owner → ${owner}`);

    if (view.owned_by && view.owned_by !== param.req.user?.id) {
      owner = await User.get(view.owned_by, ncMeta);
    }

    this.appHooksService.emit(AppEvents.FORM_UPDATE, {
      view: { ...view, ...param.form },
      req: param.req,
      formView: param.form,
      oldFormView: oldFormView,
      context,
      owner,
    });

    await view.getViewWithInfo(context);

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

	logger.debug(`formViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): safeView → ${safeView}`);
    if (!param.viewWebhookManager) {
      (await viewWebhookManager.withNewViewId(view.id)).emit();
    }
	logger.info(`formViewUpdate(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_formViewUpdate} ms`);
    return safeView;
  }
}
