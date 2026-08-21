import type { IBaseModelSqlV2 } from '~/db/IBaseModelSqlV2';
const logger = new Logger('CacheMgr');
import { UpdateWebhookHandler } from '~/db/update-webhook-handler';

export type RelationUpdateWebhookContext = {
  user: any;
  parentBaseModel: IBaseModelSqlV2;
  childBaseModel: IBaseModelSqlV2;
  ignoreWebhook?: boolean;
};
export class RelationUpdateWebhookHandler {
  private constructor(
    private relationWebhookContext: RelationUpdateWebhookContext,
    private parentRowId: any,
    private childRowId: any,
  ) {}

  parentUpdateWebhookHandler: UpdateWebhookHandler;
  childUpdateWebhookHandler: UpdateWebhookHandler;
  affectedChildUpdateWebhookHandler: UpdateWebhookHandler;
  affectedParentUpdateWebhookHandler: UpdateWebhookHandler;

  public static async beginUpdate(
    payload: RelationUpdateWebhookContext,
    rowId: {
      parent: any;
      child: any;
    },
  ) {
	logger.debug(`>>> Entering beginUpdate(payload=${payload},rowId=${rowId})`);
    const relationUpdateWebhookHandler = new RelationUpdateWebhookHandler(
      payload,
      rowId.parent,
      rowId.child,
    );
    await relationUpdateWebhookHandler.sendBeforeUpdateWebhook();
	logger.debug(`beginUpdate(payload=${payload},rowId=${rowId}): relationUpdateWebhookHandler → ${relationUpdateWebhookHandler}`);
	logger.debug(`<<< Exiting beginUpdate(payload=${payload},rowId=${rowId})`);
    return relationUpdateWebhookHandler;
  }

  // // experimental, will be useful after refactoring

  // public static async manageWebhook(
  //   payload: RelationUpdateWebhookContext,
  //   rowId: {
  //     parent: any;
  //     child: any;
  //   },
  //   handler: () => Promise<void> | Promise<any>,
  // ) {
  //   const relationUpdateWebhookHandler = await this.beginUpdate(payload, rowId);
  //   const handlerResult = await handler();
  //   await relationUpdateWebhookHandler.finishUpdate();
  //   return handlerResult;
  // }

  async sendBeforeUpdateWebhook() {
	logger.debug('>>> Entering sendBeforeUpdateWebhook()');
    this.parentUpdateWebhookHandler = await UpdateWebhookHandler.beginUpdate(
      {
        context: this.relationWebhookContext.parentBaseModel.context,
        user: this.relationWebhookContext.user,
        baseModel: this.relationWebhookContext.parentBaseModel,
        isSingleUpdate: true,
        ignoreWebhook: this.relationWebhookContext.ignoreWebhook,
      },
      this.parentRowId,
    );

    if (
      this.relationWebhookContext.parentBaseModel.model.id !==
        this.relationWebhookContext.childBaseModel.model.id ||
      this.parentRowId !== this.childRowId
    ) {
	logger.debug('<<< Exiting sendBeforeUpdateWebhook()');
      this.childUpdateWebhookHandler = await UpdateWebhookHandler.beginUpdate(
        {
          context: this.relationWebhookContext.childBaseModel.context,
          user: this.relationWebhookContext.user,
          baseModel: this.relationWebhookContext.childBaseModel,
          isSingleUpdate: true,
          ignoreWebhook: this.relationWebhookContext.ignoreWebhook,
        },
        this.childRowId,
      );
    }
  }

  async addAffectedParentId(parentRowId: any) {
	logger.debug(`>>> Entering addAffectedParentId(parentRowId=${parentRowId})`);
    this.affectedParentUpdateWebhookHandler =
      await UpdateWebhookHandler.beginUpdate(
        {
          context: this.relationWebhookContext.parentBaseModel.context,
          user: this.relationWebhookContext.user,
          baseModel: this.relationWebhookContext.parentBaseModel,
          isSingleUpdate: true,
          ignoreWebhook: this.relationWebhookContext.ignoreWebhook,
        },
        parentRowId,
      );
	logger.debug(`<<< Exiting addAffectedParentId(parentRowId=${parentRowId})`);
  }

  async addAffectedChildId(childRowId: any) {
	logger.debug(`>>> Entering addAffectedChildId(childRowId=${childRowId})`);
    this.affectedChildUpdateWebhookHandler =
      await UpdateWebhookHandler.beginUpdate(
        {
          context: this.relationWebhookContext.childBaseModel.context,
          user: this.relationWebhookContext.user,
          baseModel: this.relationWebhookContext.childBaseModel,
          isSingleUpdate: true,
          ignoreWebhook: this.relationWebhookContext.ignoreWebhook,
        },
        childRowId,
      );
	logger.debug(`<<< Exiting addAffectedChildId(childRowId=${childRowId})`);
  }

  async finishUpdate() {
	logger.debug('>>> Entering finishUpdate()');
    await this.parentUpdateWebhookHandler.finishUpdate();
    if (this.childUpdateWebhookHandler) {
      await this.childUpdateWebhookHandler.finishUpdate();
      if (this.affectedChildUpdateWebhookHandler) {
        await this.affectedChildUpdateWebhookHandler.finishUpdate();
      }
      if (this.affectedParentUpdateWebhookHandler) {
        await this.affectedParentUpdateWebhookHandler.finishUpdate();
		logger.debug('<<< Exiting finishUpdate()');
      }
    }
  }
}
