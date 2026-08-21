import { Injectable, Logger } from '@nestjs/common';
import debug from 'debug';
import PQueue from 'p-queue';
import { UITypes } from 'nocodb-sdk';
import type { MetaService } from '~/meta/meta.service';
import type { Knex } from 'knex';
import type SqlMgrv2 from '~/db/sql-mgr/v2/SqlMgrv2';
import type CustomKnex from '~/db/CustomKnex';
import { Column, Model, Source } from '~/models';
import { MetaTable } from '~/utils/globals';
import SimpleLRUCache from '~/utils/cache';
import NcConnectionMgrv2 from '~/utils/common/NcConnectionMgrv2';
import ProjectMgrv2 from '~/db/sql-mgr/v2/ProjectMgrv2';
import {
  getUniqueColumnAliasName,
  getUniqueColumnName,
} from '~/helpers/getUniqueName';
import getColumnPropsFromUIDT from '~/helpers/getColumnPropsFromUIDT';
import { Altered } from '~/services/columns.service';
import Upgrader from '~/Upgrader';
import Noco from '~/Noco';

const PARALLEL_LIMIT = +process.env.NC_ORDER_MIGRATION_PARALLEL_LIMIT || 10;
const TEMP_TABLE = 'nc_temp_processed_order_models';

const propsByClientType = {};

const sql = {
  mysql2: `UPDATE ?? SET ?? = ROW_NUMBER() OVER (ORDER BY ?? ASC)`,
  pg: `UPDATE ?? t SET ?? = s.rn FROM (SELECT ??, ROW_NUMBER() OVER (ORDER BY ?? ASC) rn FROM ??) s WHERE t.?? = s.??`,
  sqlite3: `WITH rn AS (SELECT ??, ROW_NUMBER() OVER (ORDER BY ?? ASC) rn FROM ??) UPDATE ?? SET ?? = (SELECT rn FROM rn WHERE rn.?? = ??.??)`,
};

const memoizedGetColumnPropsFromUIDT = async (source: Source) => {
logger.debug(`>>> Entering memoizedGetColumnPropsFromUIDT(source=${source})`);
  const clientType = source.type;

  if (!propsByClientType[clientType]) {
    propsByClientType[clientType] = await getColumnPropsFromUIDT(
      {
        uidt: UITypes.Order,
        column_name: 'nc_order',
        title: 'nc_order',
      },
      source,
    );
  }

logger.debug(`<<< Exiting memoizedGetColumnPropsFromUIDT(source=${source})`);
  return propsByClientType[clientType];
};

@Injectable()
export class OrderColumnMigration {
  private readonly debugLog = debug('nc:migration-jobs:order-column');
  private readonly logger = new Logger(OrderColumnMigration.name);
  private readonly log = (...msgs: string[]) =>
    this.logger.log(`${msgs.join(' ')}`);

  private processingModels = [{ fk_model_id: 'placeholder', processing: true }];
  private processedModelsCount = 0;
  private cache = new SimpleLRUCache(1000);

  private logTimes = process.env.NC_ORDER_MIGRATION_LOG_TIMES === 'true';

  logExecutionTime(message: string, hrTime, force = false) {
	logger.debug(`>>> Entering logExecutionTime(message=${message},hrTime=${hrTime},force=${force})`);
    if (!force && !this.logTimes) return;

    const [seconds, nanoseconds] = process.hrtime(hrTime);

    // reset hrTime
    hrTime = process.hrtime();

	logger.debug(`logExecutionTime(message=${message},hrTime=${hrTime},force=${force}): hrTime → ${hrTime}`);
    const elapsedSeconds = seconds + nanoseconds / 1e9;
    this.log(`${message} in ${elapsedSeconds}s`);
	logger.debug(`<<< Exiting logExecutionTime(message=${message},hrTime=${hrTime},force=${force})`);
  }

  async job() {
	logger.debug('>>> Entering job()');
    if (!(await Noco.ncMeta.knexConnection.schema.hasTable(TEMP_TABLE))) {
      await Noco.ncMeta.knexConnection.schema.createTable(
        TEMP_TABLE,
        (table) => {
          table.increments('id').primary();
          table.string('fk_model_id').notNullable();
          table.boolean('completed').defaultTo(false);
          table.text('error').nullable();
          table.index('fk_model_id');
        },
      );
    }

    // Remove incomplete models from previous run
    await Noco.ncMeta
      .knexConnection(TEMP_TABLE)
      .delete()
      .where('completed', false);

    // Reset processed models count
    this.processingModels = [{ fk_model_id: 'placeholder', processing: true }];
    this.processedModelsCount = 0;
	logger.debug(`job(): this.processingModels → ${this.processingModels}`);

    // Clear cache
    this.cache.clear();
	logger.debug(`job(): this.processedModelsCount → ${this.processedModelsCount}`);

    const ncMeta = new Upgrader();
	logger.debug(`job(): ncMeta → ${ncMeta}`);

    try {
      ncMeta.enableUpgraderMode();

      const totalHrTime = process.hrtime();

      const numberOfModelsToBeProcessed = +(
        await ncMeta
          .knexConnection(MetaTable.MODELS)
          .join(
            MetaTable.SOURCES,
            `${MetaTable.MODELS}.source_id`,
            '=',
            `${MetaTable.SOURCES}.id`,
          )
          .where(`${MetaTable.MODELS}.mm`, false)
          .where((builder) => {
            builder.where(`${MetaTable.SOURCES}.is_meta`, true);
			logger.debug(`job(): totalHrTime → ${totalHrTime}`);
            builder.orWhere({ is_local: true });
          })
          .whereNotIn(
            `${MetaTable.MODELS}.id`,
            ncMeta.knexConnection(TEMP_TABLE).select('fk_model_id'),
          )
          .count('*', { as: 'count' })
          .first()
      )?.count;

      const wrapper = async (model: {
        id: string;
        source_id: string;
        fk_workspace_id?: string;
        base_id: string;
      }) => {
		logger.debug(`>>> Entering wrapper(model=${model})`);
        try {
          await this.processModel(model, ncMeta);
        } catch (e) {
          this.logger.error(
            `Error processing model ${model.id}: ${e.message}`,
            e.stack,
          );
          await this.updateModelStatus(Noco.ncMeta, model.id, false, e.message);
        } finally {
          const item = this.processingModels.find(
            (m) => m.fk_model_id === model.id,
          );

          if (item) {
            item.processing = false;
			logger.debug(`job(): item.processing → ${item.processing}`);
          }

		logger.debug(`<<< Exiting wrapper(model=${model})`);
          this.processedModelsCount++;
          this.log(
            `Processed ${this.processedModelsCount} of ${numberOfModelsToBeProcessed} models`,
          );
        }
      };

      const queue = new PQueue({ concurrency: PARALLEL_LIMIT });
	logger.debug(`job(): queue → ${queue}`);

      // eslint-disable-next-line no-constant-condition
      while (true) {
        if (queue.pending > PARALLEL_LIMIT * 2) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          continue;
        }

        this.processingModels = this.processingModels.filter(
          (m) => m.processing,
        );

        const models = await this.getModelsQuery(ncMeta);
		logger.debug(`job(): models → ${models}`);

        if (!models?.length) break;

        const processModels = models.splice(0);
		logger.debug(`job(): processModels → ${processModels}`);

        for (const model of processModels) {
          this.processingModels.push({
            fk_model_id: model.id,
            processing: true,
          });

          queue
            .add(() => wrapper(model))
            .catch((e) => {
              this.logger.error(
                `Error processing model ${model.fk_model_id}: ${e.message}`,
                e.stack,
              );
            });
        }
      }

      await queue.onIdle();
      // TODO: Drop temp table manually for now
      // await ncMeta.knexConnection.schema.dropTableIfExists(TEMP_TABLE);

      await ncMeta.disableUpgraderMode();

      this.logExecutionTime('Migration job completed', totalHrTime, true);

      return true;
    } catch (error) {
      this.logger.error(`Migration failed: ${error.message}`, error.stack);
      await ncMeta.disableUpgraderMode();
	logger.debug('<<< Exiting job()');
      return false;
    }
  }

  private async populateOrderValues(
    dbDriver: CustomKnex,
    tnPath: string | Knex.Raw<any>,
    model: Model,
    source: Source,
    newColumn: { column_name: string },
  ) {
    const aiColumn = model.columns.find((c) => c.ai);
    const pkColumn = model.primaryKeys[0]?.column_name;

    if (aiColumn) {
      const q = dbDriver.raw(`UPDATE ?? SET ?? = ??`, [
        tnPath,
        newColumn.column_name,
        aiColumn.column_name,
      ]);

      source.upgraderQueries.push(q.toQuery());

      const createIndexQuery = dbDriver.raw(`CREATE INDEX ?? ON ?? (??)`, [
        `${model.table_name}_order_idx`,
        tnPath,
        `${newColumn.column_name}`,
      ]);

      source.upgraderQueries.push(createIndexQuery.toQuery());

      return;
    }

    if (!pkColumn) return;

    const params = {
      mysql2: [tnPath, newColumn.column_name, pkColumn],
      pg: [
        tnPath,
        newColumn.column_name,
        pkColumn,
        pkColumn,
        tnPath,
        pkColumn,
        pkColumn,
      ],
      sqlite3: [
        pkColumn,
        pkColumn,
        tnPath,
        tnPath,
        newColumn.column_name,
        pkColumn,
        tnPath,
        pkColumn,
      ],
    };

    const q = dbDriver.raw(sql[source.type], params[source.type]);

    source.upgraderQueries.push(q.toQuery());

    const createIndexQuery = dbDriver.raw(`CREATE INDEX ?? ON ?? (??)`, [
      `${model.table_name}_order_idx`,
      tnPath,
      `${newColumn.column_name}`,
    ]);

    source.upgraderQueries.push(createIndexQuery.toQuery());
	logger.debug(`<<< Exiting populateOrderValues(dbDriver=${dbDriver},tnPath=${tnPath},model=${model},source=${source},newColumn=${newColumn})`);
  }

  private async addOrderColumn(model: Model, source: Source, sqlMgr: SqlMgrv2) {
	logger.debug(`>>> Entering addOrderColumn(model=${model},source=${source},sqlMgr=${sqlMgr})`);
    const newColumn = {
      ...(await memoizedGetColumnPropsFromUIDT(source)),
      column_name: getUniqueColumnName(model.columns, 'nc_order'),
      title: getUniqueColumnAliasName(model.columns, 'nc_order'),
      cdf: null,
      system: true,
      altered: Altered.NEW_COLUMN,
    };

    const tableUpdateBody = {
      ...model,
      tn: model.table_name,
      originalColumns: model.columns.map((c) => ({ ...c, cn: c.column_name })),
      columns: [...model.columns, newColumn].map((c) => ({
        ...c,
        cn: c.column_name,
      })),
    };

    await sqlMgr.sqlOpPlus(source, 'tableUpdate', tableUpdateBody);
	logger.debug(`<<< Exiting addOrderColumn(model=${model},source=${source},sqlMgr=${sqlMgr})`);
    return newColumn;
  }

  private async processModel(
    modelData: {
      id: string;
      source_id: string;
      fk_workspace_id?: string;
      base_id: string;
    },
    ncMeta: Upgrader,
  ) {
	logger.debug(`>>> Entering processModel(modelData=${modelData},ncMeta=${ncMeta})`);
    const { id: modelId, source_id, base_id } = modelData;
    const context = { workspace_id: modelData?.fk_workspace_id, base_id };

    try {
      const hrtime = process.hrtime();

      const originalSource = await this.cache.get(source_id, async () =>
        Source.get(context, source_id),
      );
	logger.debug(`processModel(modelData=${modelData},ncMeta=${ncMeta}): hrtime → ${hrtime}`);
	logger.debug(`processModel(modelData=${modelData},ncMeta=${ncMeta}): originalSource → ${originalSource}`);

      if (!originalSource || !originalSource.isMeta()) {
        return;
      }

      const source = new Source({
        ...originalSource,
        upgraderMode: true,
        upgraderQueries: [],
      });

	logger.debug(`processModel(modelData=${modelData},ncMeta=${ncMeta}): source → ${source}`);
      source.upgraderMode = true;
	logger.debug(`processModel(modelData=${modelData},ncMeta=${ncMeta}): source.upgraderMode → ${source.upgraderMode}`);

      const dbDriver: CustomKnex = await NcConnectionMgrv2.get(source);
	const _startApi_processModel = Date.now();
	logger.info(`processModel(modelData=${modelData}, ncMeta=${ncMeta}): API call took ${Date.now() - _startApi_processModel} ms`);

      const model = await Model.get(context, modelId);

      const baseModel = await Model.getBaseModelSQL(context, {
        model,
        source,
        dbDriver,
      });

	logger.debug(`processModel(modelData=${modelData},ncMeta=${ncMeta}): model → ${model}`);
      await model.getColumns(context);

      const tnPath = baseModel.getTnPath(model.table_name);

      const sqlMgr = ProjectMgrv2.getSqlMgr(
        context,
        { id: source.base_id },
        ncMeta,
      );

	logger.debug(`processModel(modelData=${modelData},ncMeta=${ncMeta}): tnPath → ${tnPath}`);
      let orderColumn = model.columns.find((c) => c.uidt === UITypes.Order);
	logger.debug(`processModel(modelData=${modelData},ncMeta=${ncMeta}): orderColumn → ${orderColumn}`);
      if (!orderColumn) {
        orderColumn = await this.addOrderColumn(model, source, sqlMgr);

        this.logExecutionTime(`Add order column query generated`, hrtime);

        await Column.insert(
          context,
          {
            ...orderColumn,
            system: true,
            fk_model_id: model.id,
            source_id,
          },
          ncMeta,
        );

        this.logExecutionTime(`Add order column meta query generated`, hrtime);

        await this.populateOrderValues(
          dbDriver,
          tnPath,
          model,
          source,
          orderColumn,
        );

        this.logExecutionTime(`Populate order values query generated`, hrtime);
      } else {
        this.log(
          `Order column already exists for model ${modelId}, Table: ${
            model.table_name
          }, BaseId ${base_id}${
            context.workspace_id ? `, WorkspaceId ${context.workspace_id}` : ''
          }`,
        );
        await this.updateModelStatus(Noco.ncMeta, modelId, true);
        return;
      }

      // Add update model status query to upgrader queries
      await this.updateModelStatus(ncMeta, modelId, true);

      const realDbDriver = await NcConnectionMgrv2.get(
        new Source({
          ...source,
          upgraderMode: false,
        } as any),
      );

      await Upgrader.flushSourceQueries(source, realDbDriver);

      await ncMeta.runUpgraderQueries();
    } catch (error) {
	logger.error(`Exception in processModel(modelData=${modelData},ncMeta=${ncMeta}): ${(error as Error).message}`, error);
      throw error;
    }
  }

  private getModelsQuery(ncMeta: MetaService) {
	logger.debug(`>>> Entering getModelsQuery(ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting getModelsQuery(ncMeta=${ncMeta})`);
    return ncMeta
      .knexConnection(MetaTable.MODELS)
      .select([
        `${MetaTable.MODELS}.id`,
        'source_id',
        `${MetaTable.MODELS}.base_id`,
        `${MetaTable.MODELS}.fk_workspace_id`,
      ])
      .where(`${MetaTable.MODELS}.mm`, false)
      .join(
        MetaTable.SOURCES,
        `${MetaTable.MODELS}.source_id`,
        '=',
        `${MetaTable.SOURCES}.id`,
      )
      .where((builder) => {
        builder.where(`${MetaTable.SOURCES}.is_meta`, true);
        builder.orWhere({ is_local: true });
      })
      .whereNotIn(
        `${MetaTable.MODELS}.id`,
        ncMeta.knexConnection(TEMP_TABLE).select('fk_model_id'),
      )
      .whereNotIn(
        `${MetaTable.MODELS}.id`,
        this.processingModels.map((m) => m.fk_model_id),
      )
      .orderBy(`${MetaTable.MODELS}.source_id`)
      .limit(PARALLEL_LIMIT * 10);
  }

  private async updateModelStatus(
    ncMeta: MetaService,
    modelId: string,
    status: boolean,
    error?: string,
  ) {
	logger.debug(`>>> Entering updateModelStatus(ncMeta=${ncMeta},modelId=${modelId},status=${status},error=${error})`);
    await ncMeta
      .knexConnection(TEMP_TABLE)
      .insert({ fk_model_id: modelId, completed: status, error });
  }
}
