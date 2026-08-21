import { NcApiVersion, type NcContext } from 'nocodb-sdk';
import type { IBaseModelSqlV2 } from '~/db/IBaseModelSqlV2';
import { HANDLE_WEBHOOK } from '~/services/hook-handler.service';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export type WebhookContext = {
  context: NcContext;
  user: any;
  baseModel: IBaseModelSqlV2;
  isSingleUpdate?: boolean;
  ignoreWebhook?: boolean;
};

export class UpdateWebhookHandler {
  private constructor(
    private webhookContext: WebhookContext,
    private rowId: any,
  ) {
	logger.debug(`>>> Entering constructor(webhookContext=${webhookContext},rowId=${rowId})`);
    this.webhookContext = webhookContext;
    this.rowId = rowId;
	logger.debug(`constructor(webhookContext=${webhookContext},rowId=${rowId}): this.rowId → ${this.rowId}`);
  }
  protected prevData: any;
  protected nextData: any;

  public static async beginUpdate(payload: WebhookContext, rowId: any) {
	logger.debug(`>>> Entering beginUpdate(payload=${payload},rowId=${rowId})`);
    const webhookHandler = new UpdateWebhookHandler(payload, rowId);
    await webhookHandler.sendBeforeUpdateWebhook();
	logger.debug(`beginUpdate(payload=${payload},rowId=${rowId}): webhookHandler → ${webhookHandler}`);
	logger.debug(`<<< Exiting beginUpdate(payload=${payload},rowId=${rowId})`);
    return webhookHandler;
  }

  getData() {
	logger.debug('>>> Entering getData()');
	logger.debug('<<< Exiting getData()');
    return {
      prevData: this.prevData,
      nextData: this.nextData,
    };
  }

  // // experimental, will be useful after refactoring

  // public static async manageWebhook(
  //   payload: WebhookContext,
  //   prevData: any,
  //   handler: () => Promise<void> | Promise<any>,
  // ) {
  //   const webhookHandler = await this.beginUpdate(payload, prevData);
  //   const handlerResult = await handler();
  //   await webhookHandler.finishUpdate();
  //   return handlerResult;
  // }

  async sendBeforeUpdateWebhook() {
	logger.debug('>>> Entering sendBeforeUpdateWebhook()');
    const hookName = `before.${
      this.webhookContext.isSingleUpdate === false ? 'bulkUpdate' : 'update'
    }`;
    this.prevData = await this.webhookContext.baseModel.readByPk(
      this.rowId,
      false,
      {},
      { ignoreView: true, apiVersion: NcApiVersion.V3 },
    );
    if (this.webhookContext.ignoreWebhook !== false) {
      this.sendWebhook(hookName, this.prevData);
    }
  }
  async finishUpdate() {
	logger.debug('>>> Entering finishUpdate()');
    const hookName = `after.${
      this.webhookContext.isSingleUpdate === false ? 'bulkUpdate' : 'update'
    }`;
    this.nextData = await this.webhookContext.baseModel.readByPk(
      this.rowId,
      false,
      {},
      { ignoreView: true, apiVersion: NcApiVersion.V3 },
    );
    if (this.webhookContext.ignoreWebhook !== false) {
      this.sendWebhook(hookName, this.prevData, this.nextData);
    }
  }
  sendWebhook(hookName: string, prevData: any, nextData?: any) {
	logger.debug(`>>> Entering sendWebhook(hookName=${hookName},prevData=${prevData},nextData=${nextData})`);
    Noco.eventEmitter.emit(HANDLE_WEBHOOK, {
      context: {
        ...this.webhookContext.context,
        cache: false,
        cacheMap: undefined,
      },
      hookName,
      prevData,
      newData: nextData,
      user: this.webhookContext.user,
      viewId: this.webhookContext.baseModel.getViewId(),
      modelId: this.webhookContext.baseModel.model.id,
      tnPath: this.webhookContext.baseModel.tnPath,
    });
	logger.debug(`<<< Exiting sendWebhook(hookName=${hookName},prevData=${prevData},nextData=${nextData})`);
  }
}
