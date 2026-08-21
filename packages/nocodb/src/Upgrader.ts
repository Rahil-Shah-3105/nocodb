import NocoCache from './cache/NocoCache';
import type { Condition } from '~/db/CustomKnex';
import type CustomKnex from '~/db/CustomKnex';
import type { Source } from '~/models';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { MetaService } from '~/meta/meta.service';
import { MetaTable, RootScopes, RootScopeTables } from '~/utils/globals';
import { NcError } from '~/helpers/catchError';

const BATCH_SIZE = 500;

export default class Upgrader extends MetaService {
  protected _upgrader_mode: boolean;
  protected _upgrader_queries: string[] = [];

  constructor() {
	logger.debug('>>> Entering constructor()');
    const ncMeta = Noco.ncMeta;
    super(ncMeta.config, ncMeta.knex);
	logger.debug('<<< Exiting constructor()');
  }

  get upgrader_mode(): boolean {
    return this._upgrader_mode;
  }

  get upgrader_queries(): string[] {
    return this._upgrader_queries;
  }

  public async metaInsert2(
    workspace_id: string,
    base_id: string,
    target: string,
    data: any,
    ignoreIdGeneration?: boolean,
  ): Promise<any> {
    if (!this._upgrader_mode) throw new Error('Upgrader mode is not enabled');

    const insertObj = {
      ...data,
      ...(ignoreIdGeneration
        ? {}
        : { id: data?.id || (await this.genNanoid(target)) }),
    };

    if (workspace_id === base_id) {
	logger.debug(`>>> Entering metaInsert2(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration})`);
      if (!Object.values(RootScopes).includes(workspace_id as RootScopes)) {
        NcError.metaError({
          message: 'Invalid scope',
          sql: '',
        });
      }

      if (!RootScopeTables[workspace_id].includes(target)) {
        NcError.metaError({
          message: 'Table not accessible from this scope',
          sql: '',
        });
      }
    } else {
      if (!workspace_id) {
        NcError.metaError({
          message: 'Workspace ID is required',
          sql: '',
        });
      }

      insertObj.fk_workspace_id = workspace_id;

      if (!base_id && base_id !== RootScopes.WORKSPACE) {
        NcError.metaError({
          message: 'Base ID is required',
          sql: '',
        });
      }
      if (base_id !== RootScopes.WORKSPACE) insertObj.base_id = base_id;
    }

    const qb = this.knexConnection(target).insert({
      ...insertObj,
      created_at: this.now(),
      updated_at: this.now(),
    });

	logger.debug(`metaInsert2(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration}): qb → ${qb}`);
    this.logHelper(workspace_id, base_id, target, qb);

    if (this._upgrader_mode === true) {
      await this.pushUpgraderQuery(qb.toQuery());
      return insertObj;
    }

    await qb;

	logger.debug(`<<< Exiting metaInsert2(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration})`);
    return insertObj;
  }

  public async bulkMetaInsert(
    workspace_id: string,
    base_id: string,
    target: string,
    data: any | any[],
    ignoreIdGeneration?: boolean,
  ): Promise<any> {
    if (!this._upgrader_mode) throw new Error('Upgrader mode is not enabled');

    if (Array.isArray(data) ? !data.length : !data) {
	logger.debug(`>>> Entering bulkMetaInsert(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration})`);
      return [];
    }

    const insertObj = [];
    const at = this.now();
	logger.debug(`bulkMetaInsert(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration}): at → ${at}`);

    const commonProps: Record<string, any> = {
      created_at: at,
      updated_at: at,
    };

    if (workspace_id === base_id) {
      if (!Object.values(RootScopes).includes(workspace_id as RootScopes)) {
        NcError.metaError({
          message: 'Invalid scope',
          sql: '',
        });
      }

      if (!RootScopeTables[workspace_id].includes(target)) {
        NcError.metaError({
          message: 'Table not accessible from this scope',
          sql: '',
        });
      }
    } else {
      if (!workspace_id) {
        NcError.metaError({
          message: 'Workspace ID is required',
          sql: '',
        });
      }

      if (!base_id) {
        NcError.metaError({
          message: 'Base ID is required',
          sql: '',
        });
      }

      commonProps.fk_workspace_id = workspace_id;
	logger.debug(`bulkMetaInsert(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration}): commonProps.fk_workspace_id → ${commonProps.fk_workspace_id}`);
      commonProps.base_id = base_id;
	logger.debug(`bulkMetaInsert(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration}): commonProps.base_id → ${commonProps.base_id}`);
    }

    for (const d of Array.isArray(data) ? data : [data]) {
      const id = d?.id || (await this.genNanoid(target));
	logger.debug(`bulkMetaInsert(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration}): id → ${id}`);
      const tempObj = {
        ...d,
        ...(ignoreIdGeneration ? {} : { id }),
        ...commonProps,
      };
      insertObj.push(tempObj);
    }

    if (this._upgrader_mode === true) {
      await this.pushUpgraderQuery(
        insertObj.map((d) => this.knexConnection(target).insert(d).toQuery()),
      );
      return insertObj;
    }

    await this.knexConnection.batchInsert(target, insertObj);

	logger.debug(`<<< Exiting bulkMetaInsert(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ignoreIdGeneration=${ignoreIdGeneration})`);
    return insertObj;
  }

  public async bulkMetaUpdate(
    workspace_id: string,
    base_id: string,
    target: string,
    data: any | any[],
    ids: string[],
    condition?: { [p: string]: any },
  ): Promise<any> {
    if (!this._upgrader_mode) throw new Error('Upgrader mode is not enabled');

    if (Array.isArray(data) ? !data.length : !data) {
	logger.debug(`>>> Entering bulkMetaUpdate(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ids=${ids},condition=${condition})`);
      return [];
    }

    const query = this.knexConnection(target);
	logger.debug(`bulkMetaUpdate(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ids=${ids},condition=${condition}): query → ${query}`);

    const at = this.now();
	logger.debug(`bulkMetaUpdate(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ids=${ids},condition=${condition}): at → ${at}`);

    if (workspace_id === base_id) {
      if (!Object.values(RootScopes).includes(workspace_id as RootScopes)) {
        NcError.metaError({
          message: 'Invalid scope',
          sql: '',
        });
      }

      if (!RootScopeTables[workspace_id].includes(target)) {
        NcError.metaError({
          message: 'Table not accessible from this scope',
          sql: '',
        });
      }
    } else {
      if (!workspace_id) {
        NcError.metaError({
          message: 'Workspace ID is required',
          sql: '',
        });
      }

      if (!base_id) {
        NcError.metaError({
          message: 'Base ID is required',
          sql: '',
        });
      }
    }

    const updateObj = {
      ...data,
      updated_at: at,
    };

    if (!condition) {
      query.whereIn('id', ids).update(updateObj);
    } else {
      if (![MetaTable.FILE_REFERENCES].includes(target as MetaTable)) {
        NcError.metaError({
          message: 'This table does not support conditional bulk update',
          sql: '',
        });
      }

      query.where(condition);

      // Check if a condition is present in the query builder and throw an error if not.
      this.checkConditionPresent(query, 'update');

      query.update(updateObj);
    }

    this.contextCondition(query, workspace_id, base_id, target);

    if (this._upgrader_mode === true) {
      await this.pushUpgraderQuery(query.toQuery());
      return null;
    }

	logger.debug(`<<< Exiting bulkMetaUpdate(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},ids=${ids},condition=${condition})`);
    return query;
  }

  public async metaDelete(
    workspace_id: string,
    base_id: string,
    target: string,
    idOrCondition: string | { [p: string]: any },
    xcCondition?: Condition,
    force = false,
  ): Promise<void> {
    if (!this._upgrader_mode) throw new Error('Upgrader mode is not enabled');

    const query = this.knexConnection(target);
	logger.debug(`metaDelete(workspace_id=${workspace_id},base_id=${base_id},target=${target},idOrCondition=${idOrCondition},xcCondition=${xcCondition},force=${force}): query → ${query}`);

    if (workspace_id === base_id) {
	logger.debug(`>>> Entering metaDelete(workspace_id=${workspace_id},base_id=${base_id},target=${target},idOrCondition=${idOrCondition},xcCondition=${xcCondition},force=${force})`);
      if (!Object.values(RootScopes).includes(workspace_id as RootScopes)) {
        NcError.metaError({
          message: 'Invalid scope',
          sql: '',
        });
      }

      if (!RootScopeTables[workspace_id].includes(target)) {
        NcError.metaError({
          message: 'Table not accessible from this scope',
          sql: '',
        });
      }
    } else {
      if (!workspace_id) {
        NcError.metaError({
          message: 'Workspace ID is required',
          sql: '',
        });
      }

      if (!base_id && base_id !== RootScopes.WORKSPACE) {
        NcError.metaError({
          message: 'Base ID is required',
          sql: '',
        });
      }
    }

    if (typeof idOrCondition !== 'object') {
      query.where('id', idOrCondition);
    } else if (idOrCondition) {
      query.where(idOrCondition);
    }

    if (xcCondition) {
      query.condition(xcCondition, {});
    }

    // Check if a condition is present in the query builder and throw an error if not.
    if (!force) {
      this.checkConditionPresent(query, 'delete');
    }

    // Apply context condition
    this.contextCondition(query, workspace_id, base_id, target);

    this.logHelper(workspace_id, base_id, target, query);

    if (this._upgrader_mode === true) {
      await this.pushUpgraderQuery(query.del().toQuery());
      return;
    }

	logger.debug(`<<< Exiting metaDelete(workspace_id=${workspace_id},base_id=${base_id},target=${target},idOrCondition=${idOrCondition},xcCondition=${xcCondition},force=${force})`);
    return query.del();
  }

  public async metaUpdate(
    workspace_id: string,
    base_id: string,
    target: string,
    data: any,
    idOrCondition?: string | { [p: string]: any },
    xcCondition?: Condition,
    skipUpdatedAt = false,
    force = false,
  ): Promise<any> {
    if (!this._upgrader_mode) throw new Error('Upgrader mode is not enabled');

    const query = this.knexConnection(target);
	logger.debug(`metaUpdate(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},idOrCondition=${idOrCondition},xcCondition=${xcCondition},skipUpdatedAt=${skipUpdatedAt},force=${force}): query → ${query}`);

    if (workspace_id === base_id) {
	logger.debug(`>>> Entering metaUpdate(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},idOrCondition=${idOrCondition},xcCondition=${xcCondition},skipUpdatedAt=${skipUpdatedAt},force=${force})`);
      if (!Object.values(RootScopes).includes(workspace_id as RootScopes)) {
        NcError.metaError({
          message: 'Invalid scope',
          sql: '',
        });
      }

      if (!RootScopeTables[workspace_id].includes(target)) {
        NcError.metaError({
          message: 'Table not accessible from this scope',
          sql: '',
        });
      }
    } else {
      if (!workspace_id) {
        NcError.metaError({
          message: 'Workspace ID is required',
          sql: '',
        });
      }

      if (!base_id) {
        NcError.metaError({
          message: 'Base ID is required',
          sql: '',
        });
      }
    }

    delete data.created_at;

    if (!skipUpdatedAt) {
      data.updated_at = this.now();
    }

    query.update(data);
    if (typeof idOrCondition !== 'object') {
      query.where('id', idOrCondition);
    } else if (idOrCondition) {
      query.where(idOrCondition);
    }
    if (xcCondition) {
      query.condition(xcCondition);
    }

    // Check if a condition is present in the query builder and throw an error if not.
    if (!force) {
      this.checkConditionPresent(query, 'update');
    }

    // Apply context condition
    this.contextCondition(query, workspace_id, base_id, target);

    this.logHelper(workspace_id, base_id, target, query);

    if (this._upgrader_mode === true) {
      await this.pushUpgraderQuery(query.toQuery());
	logger.debug(`<<< Exiting metaUpdate(workspace_id=${workspace_id},base_id=${base_id},target=${target},data=${data},idOrCondition=${idOrCondition},xcCondition=${xcCondition},skipUpdatedAt=${skipUpdatedAt},force=${force})`);
      return null;
    }

    return await query;
  }

  enableUpgraderMode() {
	logger.debug('>>> Entering enableUpgraderMode()');
    NocoCache.disableCache();
    this._upgrader_mode = true;
	logger.debug(`enableUpgraderMode(): this._upgrader_mode → ${this._upgrader_mode}`);
  }

  async disableUpgraderMode() {
	logger.debug('>>> Entering disableUpgraderMode()');
    NocoCache.enableCache();
    await NocoCache.destroy();
    this._upgrader_mode = false;
	logger.debug(`disableUpgraderMode(): this._upgrader_mode → ${this._upgrader_mode}`);
  }

  pushUpgraderQuery(query: string | string[]) {
	logger.debug(`>>> Entering pushUpgraderQuery(query=${query})`);
    if (Array.isArray(query)) {
      this._upgrader_queries.push(...query);
    } else {
      this._upgrader_queries.push(query);
	logger.debug(`<<< Exiting pushUpgraderQuery(query=${query})`);
    }
  }

  async runUpgraderQueries() {
	logger.debug('>>> Entering runUpgraderQueries()');
    if (!this._upgrader_mode) throw new Error('Upgrader mode is not enabled');

    const queries = this._upgrader_queries.splice(0, BATCH_SIZE);
	logger.debug(`runUpgraderQueries(): queries → ${queries}`);

    if (!queries.length) return [];
	logger.debug('<<< Exiting runUpgraderQueries()');

    const trans = await this.knexConnection.transaction();
	logger.debug(`runUpgraderQueries(): trans → ${trans}`);

    try {
      for (const query of queries) {
        await trans.raw(query);
      }
      await trans.commit();
    } catch (e) {
	logger.error('Exception in runUpgraderQueries():', (e as Error).message, e);
      await trans.rollback();
      throw e;
    }
  }

  static async flushSourceQueries(source: Source, dbDriver: CustomKnex) {
	logger.debug(`>>> Entering flushSourceQueries(source=${source},dbDriver=${dbDriver})`);
    const queries = source.upgraderQueries?.splice(0) ?? [];

	logger.debug(`flushSourceQueries(source=${source},dbDriver=${dbDriver}): queries → ${queries}`);
    if (!queries.length) return;

    const trans = await dbDriver.transaction();
	logger.debug(`flushSourceQueries(source=${source},dbDriver=${dbDriver}): trans → ${trans}`);

    try {
      for (const query of queries) {
        await trans.raw(query);
      }
      await trans.commit();
    } catch (e) {
	logger.error(`Exception in flushSourceQueries(source=${source},dbDriver=${dbDriver}): ${(e as Error).message}`, e);
      await trans.rollback();
	logger.debug(`<<< Exiting flushSourceQueries(source=${source},dbDriver=${dbDriver})`);
      throw e;
    }
  }

  protected async logHelper(_workspace_id, _base_id, _target, _q) {}
}
