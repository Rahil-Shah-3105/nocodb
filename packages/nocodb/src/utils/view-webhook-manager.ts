import { WebhookActions } from 'nocodb-sdk';
import type { NcContext, NcRequest } from 'nocodb-sdk';
import type { MetaService } from '~/meta/meta.service';
import type { Model } from '~/models';
import type { IViewsV3Service } from '~/services/v3/views-v3.types';
import type { ModelWebhookManager } from '~/utils/model-webhook-manager';
import { NcError } from '~/helpers/ncError';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export class ViewWebhookManagerBuilder {
  constructor(
    protected readonly context: NcContext,
    protected readonly ncMeta?: MetaService,
  ) {}
  modelWebhookManager?: ModelWebhookManager;
  modelId?: string;
  oldView?: any;
  withModelManager(modelWebhookManager: ModelWebhookManager) {
	logger.debug(`>>> Entering withModelManager(modelWebhookManager=${modelWebhookManager})`);
    this.modelWebhookManager = modelWebhookManager;
    return this;
  }
  withModel(model: Model) {
	logger.debug(`>>> Entering withModel(model=${model})`);
    this.modelId = model.id;
	logger.debug(`withModel(model=${model}): this.modelId → ${this.modelId}`);
    return this;
  }
  async withModelId(modelId: string) {
	logger.debug(`>>> Entering withModelId(modelId=${modelId})`);
    this.modelId = modelId;
	logger.debug(`withModelId(modelId=${modelId}): this.modelId → ${this.modelId}`);
    return this;
  }
  async withView(view: any) {
	logger.debug(`>>> Entering withView(view=${view})`);
    this.oldView = view;
	logger.debug(`withView(view=${view}): this.oldView → ${this.oldView}`);
    return this;
  }
  async withViewId(viewId: string, req?: NcRequest) {
	logger.debug(`>>> Entering withViewId(viewId=${viewId},req=${req})`);
    // needed to prevent circular dependencies
    const viewsV3Service: IViewsV3Service = Noco.nestApp.get('IViewsV3Service');
    this.oldView = await viewsV3Service.getView(
      this.context,
      {
        viewId,
        req,
      },
      this.ncMeta,
    );
	logger.debug(`<<< Exiting withViewId(viewId=${viewId},req=${req})`);
    return this;
  }

  forCreate() {
	logger.debug('>>> Entering forCreate()');
    if (!this.modelId) {
      NcError.get(this.context).internalServerError(
        `Need to call 'withModel' before running 'forCreate'`,
      );
    }
	logger.debug('<<< Exiting forCreate()');
    return new ViewWebhookManager(
      this.context,
      {
        action: WebhookActions.INSERT,
        modelId: this.modelId!,
        modelWebhookManager: this.modelWebhookManager,
      },
      this.ncMeta,
    );
  }

  forUpdate() {
	logger.debug('>>> Entering forUpdate()');
    if (!this.modelId) {
      NcError.get(this.context).internalServerError(
        `Need to call 'withModel' before running 'forUpdate'`,
      );
    }
	logger.debug('<<< Exiting forUpdate()');
    return new ViewWebhookManager(
      this.context,
      {
        action: WebhookActions.UPDATE,
        modelId: this.modelId!,
        oldView: this.oldView,
        modelWebhookManager: this.modelWebhookManager,
      },
      this.ncMeta,
    );
  }

  forDelete() {
	logger.debug('>>> Entering forDelete()');
    if (!this.modelId) {
      NcError.get(this.context).internalServerError(
        `Need to call 'withModel' before running 'forDelete'`,
      );
    }
	logger.debug('<<< Exiting forDelete()');
    return new ViewWebhookManager(
      this.context,
      {
        action: WebhookActions.DELETE,
        modelId: this.modelId!,
        oldView: this.oldView,
        modelWebhookManager: this.modelWebhookManager,
      },
      this.ncMeta,
    );
  }
}

export class ViewWebhookManager {
  constructor(
    protected readonly context: NcContext,
    protected readonly params: {
      action: WebhookActions;
      modelId: string;
      oldView?: any;
      newView?: any;
      modelWebhookManager?: ModelWebhookManager;
    },
    protected readonly ncMeta?: MetaService,
  ) {}

  protected emitted = false;

  withNewView(view: any) {
	logger.debug(`>>> Entering withNewView(view=${view})`);
    this.params.newView = view;
	logger.debug(`<<< Exiting withNewView(view=${view})`);
    return this;
  }
  async withNewViewId(viewId: string, req?: NcRequest) {
	logger.debug(`>>> Entering withNewViewId(viewId=${viewId},req=${req})`);
    // needed to prevent circular dependencies
    const viewsV3Service: IViewsV3Service = Noco.nestApp.get('IViewsV3Service');
    this.params.newView = await viewsV3Service.getView(
      this.context,
      {
        viewId,
        req,
      },
      this.ncMeta,
    );
	logger.debug(`<<< Exiting withNewViewId(viewId=${viewId},req=${req})`);
    return this;
  }

  getViewId() {
	logger.debug('>>> Entering getViewId()');
	logger.debug('<<< Exiting getViewId()');
    return (this.params.oldView?.id ?? this.params.newView?.id) as string;
  }
  emit() {}
}
