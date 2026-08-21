import { WebhookActions } from 'nocodb-sdk';
import type { NcContext } from 'nocodb-sdk';
import type { IColumnsV3Service } from 'src/services/v3/columns-v3.types';
import type { MetaService } from '~/meta/meta.service';
import type { Model } from '~/models';
import type { ModelWebhookManager } from '~/utils/model-webhook-manager';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export class ColumnWebhookManagerBuilder {
  constructor(
    protected readonly context: NcContext,
    protected readonly ncMeta?: MetaService,
  ) {}
  modelWebhookManager?: ModelWebhookManager;
  modelId?: string;
  oldColumns: any[] = [];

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
  addColumn(column: any) {
	logger.debug(`>>> Entering addColumn(column=${column})`);
    if (this.oldColumns.find((col) => col.id === column.id)) {
      return this;
    }
    if (column.system) {
      return this;
    }
    this.oldColumns.push(column);
	logger.debug(`<<< Exiting addColumn(column=${column})`);
    return this;
  }
  async addColumnById(columnId: string) {
	logger.debug(`>>> Entering addColumnById(columnId=${columnId})`);
    if (this.oldColumns.find((col) => col.id === columnId)) {
      return this;
    }
    // needed to prevent circular dependencies
    const columnsV3Service: IColumnsV3Service =
      Noco.nestApp.get('IColumnsV3Service');
    const column = await columnsV3Service.columnGet(
      this.context,
      { columnId },
      this.ncMeta,
    );
    if (column.system) {
	logger.debug(`addColumnById(columnId=${columnId}): column → ${column}`);
      return this;
    }
    this.oldColumns.push(column);
	logger.debug(`<<< Exiting addColumnById(columnId=${columnId})`);
    return this;
  }

  forCreate() {
	logger.debug('>>> Entering forCreate()');
	logger.debug('<<< Exiting forCreate()');
    return new ColumnWebhookManager(this.context, {
      action: WebhookActions.INSERT,
      modelId: this.modelId!,
      modelWebhookManager: this.modelWebhookManager,
      oldColumns: this.oldColumns,
    });
  }

  forUpdate() {
	logger.debug('>>> Entering forUpdate()');
	logger.debug('<<< Exiting forUpdate()');
    return new ColumnWebhookManager(this.context, {
      action: WebhookActions.UPDATE,
      modelId: this.modelId!,
      oldColumns: this.oldColumns,
      modelWebhookManager: this.modelWebhookManager,
    });
  }

  forDelete() {
	logger.debug('>>> Entering forDelete()');
	logger.debug('<<< Exiting forDelete()');
    return new ColumnWebhookManager(
      this.context,
      {
        action: WebhookActions.DELETE,
        modelId: this.modelId!,
        oldColumns: this.oldColumns,
        modelWebhookManager: this.modelWebhookManager,
      },
      this.ncMeta,
    );
  }
}

export class ColumnWebhookManager {
  constructor(
    protected readonly context: NcContext,
    protected readonly params: {
      action: WebhookActions;
      modelId: string;
      oldColumns: any[];
      newColumns?: any[];
      modelWebhookManager?: ModelWebhookManager;
    },
    protected readonly ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering constructor(context=${context},params=${params},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting constructor(context=${context},params=${params},ncMeta=${ncMeta})`);
    this.params.newColumns = this.params.newColumns ?? [];
  }

  protected emitted = false;

  async populateNewColumns() {
	logger.debug('>>> Entering populateNewColumns()');
	logger.debug('<<< Exiting populateNewColumns()');
    return this;
  }
  async addOldColumnById(_param: {
    columnId: string;
    action?: WebhookActions;
    context?: {
      workspace_id: string;
      base_id: string;
    };
  }) {
	logger.debug(`>>> Entering addOldColumnById(_param=${_param})`);
	logger.debug(`<<< Exiting addOldColumnById(_param=${_param})`);
    return this;
  }
  async addOldColumn(_param: {
    column: any;
    action?: WebhookActions;
    context?: {
      workspace_id: string;
      base_id: string;
    };
  }) {
	logger.debug(`>>> Entering addOldColumn(_param=${_param})`);
	logger.debug(`<<< Exiting addOldColumn(_param=${_param})`);
    return this;
  }
  async addNewColumnById(_param: {
    columnId: string;
    action?: WebhookActions;
    context?: {
      workspace_id: string;
      base_id: string;
    };
  }) {
	logger.debug(`>>> Entering addNewColumnById(_param=${_param})`);
	logger.debug(`<<< Exiting addNewColumnById(_param=${_param})`);
    return this;
  }
  async addNewColumn(_param: {
    column: any;
    action?: WebhookActions;
    context?: {
      workspace_id: string;
      base_id: string;
    };
  }) {
	logger.debug(`>>> Entering addNewColumn(_param=${_param})`);
	logger.debug(`<<< Exiting addNewColumn(_param=${_param})`);
    return this;
  }

  emit() {}
}
