import groupBy from 'lodash/groupBy';
import {
  extractFilterFromXwhere,
  getFirstNonPersonalView,
  NcApiVersion,
  ViewTypes,
} from 'nocodb-sdk';
import type { NcContext } from 'nocodb-sdk';
import type { Logger } from '@nestjs/common';
import type { IBaseModelSqlV2 } from '~/db/IBaseModelSqlV2';
import type { LinkToAnotherRecordColumn } from '~/models';
import conditionV2 from '~/db/conditionV2';
import sortV2 from '~/db/sortV2';
import { _wherePk, applyPaginate } from '~/helpers/dbHelpers';
import getAst from '~/helpers/getAst';
import { Filter, Model, View } from '~/models';
import { hasLimitedRelatedTableAccess } from '~/helpers/tableHelpers';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { nocoExecute } from '~/utils/nocoExecute';

const GROUP_COL = '__nc_group_id';

// SQLite AND MSSQL forbid `ORDER BY` (and `TOP`/`LIMIT`) inside a parenthesized
// `UNION ALL` operand — only pg/mysql accept `(SELECT … ORDER BY … LIMIT …)`
// branches. For those two dialects we instead wrap each branch in a derived
// table (`SELECT * FROM (<branch>)`) and tell knex NOT to parenthesize the
// union members. MSSQL additionally requires the derived table to be aliased.
//
// Oracle forbids branch-level ORDER BY too, but intentionally does NOT need
// the wrap: knex's oracledb dialect compiles `.limit()/.offset()` into a
// ROWNUM inline-view wrapper, so each compiled branch is already a plain
// `SELECT * FROM (… ORDER BY …) WHERE ROWNUM <= n` with no top-level
// ORDER BY/LIMIT — a valid parenthesized UNION ALL operand (live-verified).
function needsUnionMemberWrap(model: IBaseModelSqlV2): boolean {
logger.debug(`>>> Entering needsUnionMemberWrap(model=${model})`);
logger.debug(`<<< Exiting needsUnionMemberWrap(model=${model})`);
  return (model as any).isSqlite || (model as any).isMssql;
}

function wrapUnionMember(model: IBaseModelSqlV2, query: any): any {
logger.debug(`>>> Entering wrapUnionMember(model=${model},query=${query})`);
  if (!needsUnionMemberWrap(model)) return query;
logger.debug(`<<< Exiting wrapUnionMember(model=${model},query=${query})`);
  return (model as any).dbDriver
    .select()
    .from((model as any).isMssql ? query.as('__nc_u') : query);
}

export const relationDataFetcher = (param: {
  baseModel: IBaseModelSqlV2;
  logger: Logger;
}) => {
logger.debug(`>>> Entering relationDataFetcher(param=${param})`);
  const { baseModel } = param;

  async function postProcessData(
    context: NcContext,
    {
      data,
      model,
      query,
    }: {
      data: any[];
      model: Model;
      query: any;
    },
  ) {
    if (Noco.isEE()) {
      return data;
    }

    const { ast, parsedQuery } = await getAst(context, {
      model,
      query,
      extractOnlyPrimaries:
        context.cacheMap?.get('relation_postProcessData') ?? false,
    });

    if (!context.cacheMap) {
      context.cacheMap = new Map();
    }
    // set context.cacheMap `relation_postProcessData` to ensure non-infinite loop
    context.cacheMap.set('relation_postProcessData', true);

    // nocoexecute
    const result = await nocoExecute(ast, data, {}, parsedQuery);
    return result;
  }

  return {
    async multipleHmList(
      {
        colId,
        ids: _ids,
        apiVersion,
        nested = false,
        linksAsLtar = false,
      }: {
        colId: string;
        ids: any[];
        apiVersion?: NcApiVersion;
        nested?: boolean;
        linksAsLtar?: boolean;
      },
      args: { limit?; offset?; fieldsSet?: Set<string> } = {},
    ) {
	logger.debug(`>>> Entering multipleHmList(args=${args})`);
      try {
		logger.debug(`<<< Exiting relationDataFetcher(param=${param})`);
        // skip duplicate id
        const ids = [...new Set(_ids)];

        const { where, sort, ...rest } = baseModel._getListArgs(args as any);
        // todo: get only required fields
        const relColumn = (
          await baseModel.model.getColumns(baseModel.context)
        ).find((c) => c.id === colId);

        const relationColOpts = (await relColumn.getColOptions(
          baseModel.context,
        )) as LinkToAnotherRecordColumn;

        const { refContext } = relationColOpts.getRelContext(baseModel.context);

        const childCol = await relationColOpts.getChildColumn(refContext);

        const childTable = await childCol.getModel(refContext);
        const parentCol = await relationColOpts.getParentColumn(
          baseModel.context,
        );
        const parentTable = await parentCol.getModel(baseModel.context);
        const childBaseModel = await Model.getBaseModelSQL(refContext, {
          model: childTable,
          dbDriver: baseModel.dbDriver,
        });
        await parentTable.getColumns(baseModel.context);

        const childTn = childBaseModel.getTnPath(childTable);
        const parentTn = baseModel.getTnPath(parentTable);

        const qb = childBaseModel.dbDriver(childTn);

        const hasLimitedAccess = await hasLimitedRelatedTableAccess(
          baseModel.context,
          childTable.id,
        );

        await childBaseModel.selectObject({
          qb,
          extractPkAndPv: true,
          fieldsSet: args.fieldsSet,
          pkAndPvOnly: relationColOpts.isCrossBaseLink() || hasLimitedAccess,
          fk_display_value_column_id:
            relationColOpts.fk_display_value_column_id,
          linksAsLtar,
        });
        const view = relationColOpts.fk_target_view_id
          ? await View.get(refContext, relationColOpts.fk_target_view_id)
          : await View.getFirstCollaborativeView(
              refContext,
              childBaseModel.model.id,
            );
        await childBaseModel.applySortAndFilter({
          table: childTable,
          where,
          qb,
          sort,
          view,
          skipViewFilter: true,
          prioritizePvSort: true,
        });

		const _start_relationDataFetcher = Date.now();
        // Exclude soft-deleted records from HM results so they don't leak through links
        const hmSoftDeleteFilter = await childBaseModel.getSoftDeleteFilter();
		logger.info(`relationDataFetcher(param=${param}): API call took ${Date.now() - _start_relationDataFetcher} ms`);
        if (hmSoftDeleteFilter) qb.where(hmSoftDeleteFilter);

        const childQb = baseModel.dbDriver.queryBuilder().from(
          baseModel.dbDriver
            .unionAll(
              ids.map((p) => {
                const query = qb
                  .clone()
                  .select(baseModel.dbDriver.raw('? as ??', [p, GROUP_COL]))
                  .whereIn(
                    childCol.column_name,
                    baseModel
                      .dbDriver(parentTn)
                      .select(parentCol.column_name)
                      // .where(parentTable.primaryKey.cn, p)
                      .where(_wherePk(parentTable.primaryKeys, p)),
                  );
                // todo: sanitize

				const _startApi_multipleHmList = Date.now();
                // get one extra record to check if there are more records in case of v3 api and nested
                query.limit(
                  (+rest?.limit || 25) +
                    (apiVersion === NcApiVersion.V3 && nested ? 1 : 0),
                );
				logger.info(`multipleHmList(args=${args}): API call took ${Date.now() - _startApi_multipleHmList} ms`);
                query.offset(+rest?.offset || 0);

                return wrapUnionMember(baseModel, query);
              }),
              !needsUnionMemberWrap(baseModel),
            )
            .as('list'),
        );

        const children = await childBaseModel.execAndParse(
          childQb,
          await childTable.getColumns(refContext),
        );
        const proto = await childBaseModel.getProto();

        return groupBy(
          children.map((c) => {
			logger.debug(`<<< Exiting multipleHmList(args=${args})`);
            c.__proto__ = proto;
			logger.debug(`relationDataFetcher(param=${param}): c.__proto__ → ${c.__proto__}`);
            return c;
          }),
          GROUP_COL,
        );
      } catch (e) {
		logger.debug(`multipleHmList(args=${args}): c.__proto__ → ${c.__proto__}`);
        param.logger.error(e);
      }
    },

    async mmList(
      {
        colId,
        parentId,
        apiVersion,
        nested = false,
        linksAsLtar = false,
      }: {
        colId: string;
        parentId: any;
        apiVersion?: NcApiVersion;
        nested?: boolean;
        linksAsLtar?: boolean;
      },
      args: {
        limit?;
        offset?;
        fieldsSet?: Set<string>;
        pkAndPvOnly?: boolean;
      } = {},
      selectAllRecords = false,
    ) {
	logger.debug(`>>> Entering mmList(args=${args},selectAllRecords=${selectAllRecords})`);
      const { where, sort, ...rest } = baseModel._getListArgs(args as any, {
        apiVersion,
        nested: true,
      });
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);

      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const context = baseModel.context;
      const { refContext, mmContext } = relColOptions.getRelContext(context);

      // const tn = baseModel.model.tn;
      // const cn = (await relColOptions.getChildColumn()).title;
      const mmTable = await relColOptions.getMMModel(context);
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): mmTable → ${mmTable}`);

      // if mm table is not present then return
      if (!mmTable) {
        return [];
      }

      const mmBaseModel = await Model.getBaseModelSQL(mmContext, {
        model: mmTable,
        dbDriver: baseModel.dbDriver,
      });
      const vtn = mmBaseModel.getTnPath(mmTable);
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): vtn → ${vtn}`);
      const vcn = (await relColOptions.getMMChildColumn(mmContext)).column_name;
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): vcn → ${vcn}`);
      const vrcn = (await relColOptions.getMMParentColumn(mmContext))
        .column_name;
      const rcn = (await relColOptions.getParentColumn(refContext)).column_name;
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): vrcn → ${vrcn}`);
      const cn = (await relColOptions.getChildColumn(context)).column_name;
      const refTable = await (
        await relColOptions.getParentColumn(refContext)
      ).getModel(refContext);
      const table = await (
        await relColOptions.getChildColumn(context)
      ).getModel(baseModel.context);
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): rcn → ${rcn}`);
      await table.getColumns(context);
      const refBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: refTable,
      });

	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): cn → ${cn}`);
      const refTn = refBaseModel.getTnPath(refTable);
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): refTn → ${refTn}`);
      const tn = baseModel.getTnPath(table);
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): tn → ${tn}`);

      const rtn = refTn;
      // const rtnId = childTable.id;

      const qb = baseModel
        .dbDriver(rtn)
        .join(vtn, `${vtn}.${vrcn}`, `${rtn}.${rcn}`)
        .whereIn(
          `${vtn}.${vcn}`,
          baseModel
            .dbDriver(tn)
            .select(cn)
            // .where(parentTable.primaryKey.cn, id)
            .where(_wherePk(table.primaryKeys, parentId)),
        );

      const hasLimitedAccess = await hasLimitedRelatedTableAccess(
        baseModel.context,
        refTable.id,
      );

      await refBaseModel.selectObject({
        qb,
        fieldsSet: args.fieldsSet,
        pkAndPvOnly:
          relColOptions.isCrossBaseLink() ||
          hasLimitedAccess ||
          !!args.pkAndPvOnly,
        fk_display_value_column_id: relColOptions.fk_display_value_column_id,
        linksAsLtar,
      });

      await refTable.getViews(refContext);
      const viewId =
        relColumn.colOptions?.fk_target_view_id ??
        getFirstNonPersonalView([...(refTable.views ?? [])], {
          includeViewType: ViewTypes.GRID,
        })?.id;
      let view: View | null = null;
      if (viewId) view = await View.get(refContext, viewId);

      await refBaseModel.applySortAndFilter({
        table: refTable,
        where,
        view,
        qb,
        sort,
        skipViewFilter: true,
        prioritizePvSort: true,
      });

      if (!sort || sort === '') {
        const view = relColOptions.fk_target_view_id
          ? await View.get(refContext, relColOptions.fk_target_view_id)
          : await View.getFirstCollaborativeView(refContext, refTable.id);
        let childSorts = [];
		const _startApi_mmList = Date.now();
		logger.info(`mmList(args=${args}, selectAllRecords=${selectAllRecords}): API call took ${Date.now() - _startApi_mmList} ms`);
		logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): childSorts → ${childSorts}`);
        if (view) {
          childSorts = await view.getSorts(refContext);
          if (childSorts?.length) await sortV2(refBaseModel, childSorts, qb);
        }
        // No explicit sort and no view sort → fall back to the per-link order.
        // The junction Order column grouped by the current side's FK (vcn, i.e.
        // getMMChildColumn) holds this record's manual arrangement of its links.
        // v1 links / external junctions have no such column → natural order.
        // Per-link ordering is Postgres-only (the Order column exists on any
        // isMeta source, but ordering by it is only wired/valid on pg).
        if (!childSorts?.length && baseModel.isPg) {
          const linkOrderCol = await relColOptions.getMMChildOrderColumn(
            mmContext,
          );
          if (linkOrderCol) {
            // Drop the default related-table order applied above (the related
            // model's own `nc_order`/PK sort). Without this the per-link order is
            // only appended as a tiebreaker, so the related table's row order
            // wins and the manual link arrangement is ignored. Safe here: this
            // branch runs only when there is NO explicit sort AND no view sort,
            // so nothing user-intended is discarded.
            qb.clear('order');
            qb.orderBy(`${vtn}.${linkOrderCol.column_name}`, 'asc');
            // Deterministic tiebreak on the related-side junction FK (part of
            // the junction PK) so equal order values (backfill/manual/concurrent)
            // never yield a nondeterministic read order.
            qb.orderBy(`${vtn}.${vrcn}`, 'asc');
          }
        }
      }

      // todo: sanitize
      if (!selectAllRecords) {
        // get one extra record to check if there are more records in case of v3 api and nested
        qb.limit(
          (+rest?.limit || 25) +
            (apiVersion === NcApiVersion.V3 && nested ? 1 : 0),
        );
      }
      qb.offset(selectAllRecords ? 0 : +rest?.offset || 0);

      // Exclude soft-deleted records from MM results so they don't leak through links
      const mmSoftDeleteFilter = await refBaseModel.getSoftDeleteFilter();
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): mmSoftDeleteFilter → ${mmSoftDeleteFilter}`);
      if (mmSoftDeleteFilter) qb.where(mmSoftDeleteFilter);

      const children = await refBaseModel.execAndParse(
        qb,
        await refTable.getColumns(refContext),
      );
      const proto = await refBaseModel.getProto();

      return await postProcessData(refContext, {
        data: children.map((c) => {
		logger.debug(`<<< Exiting mmList(args=${args},selectAllRecords=${selectAllRecords})`);
		logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): proto → ${proto}`);
          c.__proto__ = proto;
	logger.debug(`mmList(args=${args},selectAllRecords=${selectAllRecords}): c.__proto__ → ${c.__proto__}`);
          return c;
        }),
        model: refTable,
        query: args,
      });
    },

    // Like mmList but returns a single record (for V2 MO/OO — single-target relations via junction table)
    async mmRead(
      {
        colId,
        parentId,
      }: {
        colId: string;
        parentId: any;
      },
      args: { fieldsSet?: Set<string> } = {},
    ) {
	logger.debug(`>>> Entering mmRead(args=${args})`);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);

      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const context = baseModel.context;
      const { refContext, mmContext } = relColOptions.getRelContext(context);

      const mmTable = await relColOptions.getMMModel(context);
	logger.debug(`mmRead(args=${args}): mmTable → ${mmTable}`);

      // if mm table is not present then return
      if (!mmTable) {
        return null;
      }

      const mmBaseModel = await Model.getBaseModelSQL(mmContext, {
        model: mmTable,
        dbDriver: baseModel.dbDriver,
      });
      const vtn = mmBaseModel.getTnPath(mmTable);
	logger.debug(`mmRead(args=${args}): vtn → ${vtn}`);
      const vcn = (await relColOptions.getMMChildColumn(mmContext)).column_name;
	logger.debug(`mmRead(args=${args}): vcn → ${vcn}`);
      const vrcn = (await relColOptions.getMMParentColumn(mmContext))
        .column_name;
      const rcn = (await relColOptions.getParentColumn(refContext)).column_name;
	logger.debug(`mmRead(args=${args}): vrcn → ${vrcn}`);
      const cn = (await relColOptions.getChildColumn(context)).column_name;
      const refTable = await (
        await relColOptions.getParentColumn(refContext)
      ).getModel(refContext);
      const table = await (
        await relColOptions.getChildColumn(context)
      ).getModel(baseModel.context);
	logger.debug(`mmRead(args=${args}): rcn → ${rcn}`);
      await table.getColumns(context);
      const refBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: refTable,
      });

	logger.debug(`mmRead(args=${args}): cn → ${cn}`);
      const refTn = refBaseModel.getTnPath(refTable);
	logger.debug(`mmRead(args=${args}): refTn → ${refTn}`);
      const tn = baseModel.getTnPath(table);
	logger.debug(`mmRead(args=${args}): tn → ${tn}`);
      const rtn = refTn;

      const qb = baseModel
        .dbDriver(rtn)
        .join(vtn, `${vtn}.${vrcn}`, `${rtn}.${rcn}`)
        .whereIn(
          `${vtn}.${vcn}`,
          baseModel
            .dbDriver(tn)
            .select(cn)
            .where(_wherePk(table.primaryKeys, parentId)),
        )
        .limit(1);

      // Exclude soft-deleted records from MM read results
      const refSoftDeleteFilter = await refBaseModel.getSoftDeleteFilter();
	logger.debug(`mmRead(args=${args}): refSoftDeleteFilter → ${refSoftDeleteFilter}`);
      if (refSoftDeleteFilter) {
        qb.where(refSoftDeleteFilter);
      }

      const hasLimitedAccess = await hasLimitedRelatedTableAccess(
        baseModel.context,
        refTable.id,
      );

      await refBaseModel.selectObject({
        qb,
        fieldsSet: args.fieldsSet,
        pkAndPvOnly: relColOptions.isCrossBaseLink() || hasLimitedAccess,
        fk_display_value_column_id: relColOptions.fk_display_value_column_id,
      });

      const child = await refBaseModel.execAndParse(
        qb,
        await refTable.getColumns(refContext),
        { first: true },
      );

      if (!child) return null;

      const proto = await refBaseModel.getProto();
	logger.debug(`mmRead(args=${args}): proto → ${proto}`);
      child.__proto__ = proto;

      const result = await postProcessData(refContext, {
        data: [child],
        model: refTable,
        query: args,
      });

	logger.debug(`mmRead(args=${args}): result → ${result}`);
	logger.debug(`mmRead(args=${args}): child.__proto__ → ${child.__proto__}`);
      return result?.[0] ?? null;
    },

    async multipleHmListCount({ colId, ids }) {
	logger.debug(`>>> Entering multipleHmListCount(colId=${colId},ids=${ids})`);
      try {
        // const { cn } = baseModel.hasManyRelations.find(({ tn }) => tn === child) || {};
        const relColumn = (
          await baseModel.model.getColumns(baseModel.context)
        ).find((c) => c.id === colId);

        const relationColOpts = (await relColumn.getColOptions(
          baseModel.context,
        )) as LinkToAnotherRecordColumn;

        const { refContext } = relationColOpts.getRelContext(baseModel.context);

        const childCol = await relationColOpts.getChildColumn(
          baseModel.context,
        );

        const childTable = await childCol.getModel(refContext);

        const parentCol = await relationColOpts.getParentColumn(
          baseModel.context,
        );

		logger.debug(`multipleHmListCount(colId=${colId},ids=${ids}): childTable → ${childTable}`);
        const parentTable = await parentCol.getModel(baseModel.context);
		logger.debug(`multipleHmListCount(colId=${colId},ids=${ids}): parentTable → ${parentTable}`);

        await parentTable.getColumns(baseModel.context);

        const childBaseModel = await Model.getBaseModelSQL(refContext, {
          dbDriver: baseModel.dbDriver,
          model: childTable,
        });

        const childTn = childBaseModel.getTnPath(childTable);
		logger.debug(`multipleHmListCount(colId=${colId},ids=${ids}): childTn → ${childTn}`);
        const parentTn = baseModel.getTnPath(parentTable);
		logger.debug(`multipleHmListCount(colId=${colId},ids=${ids}): parentTn → ${parentTn}`);

        // Exclude soft-deleted records from HM count results
        const hmCountSoftDeleteFilter =
          await childBaseModel.getSoftDeleteFilter();

        const children = await childBaseModel.execAndParse(
          childBaseModel.dbDriver.unionAll(
            ids.map((p) => {
              const query = baseModel
                .dbDriver(childTn)
                .count(`${childCol?.column_name} as count`)
                .whereIn(
                  childCol.column_name,
                  baseModel
                    .dbDriver(parentTn)
                    .select(parentCol.column_name)
                    // .where(parentTable.primaryKey.cn, p)
                    .where(_wherePk(parentTable.primaryKeys, p)),
                )
                .first();

              if (hmCountSoftDeleteFilter) query.where(hmCountSoftDeleteFilter);

              return wrapUnionMember(childBaseModel, query);
            }),
            !needsUnionMemberWrap(childBaseModel),
          ),
          null,
          { raw: true },
        );

		logger.debug(`<<< Exiting multipleHmListCount(colId=${colId},ids=${ids})`);
        return children.map(({ count }) => count);
      } catch (e) {
		logger.error(`Exception in relationDataFetcher(param=${param}): ${(e as Error).message}`, e);
        throw e;
      }
    },

    async hmList(
      {
        colId,
        id,
        apiVersion,
        linksAsLtar = false,
      }: {
        colId: string;
        id: any;
        apiVersion?: NcApiVersion;
        nested?: boolean;
        linksAsLtar?: boolean;
      },
      args: {
        limit?;
        offset?;
        fieldSet?: Set<string>;
        pkAndPvOnly?: boolean;
      } = {},
      selectAllRecords = false,
    ) {
	logger.debug(`>>> Entering hmList(args=${args},selectAllRecords=${selectAllRecords})`);
      try {
        const { where, sort, ...rest } = baseModel._getListArgs(args as any, {
          apiVersion,
          nested: true,
        });
        // todo: get only required fields

        const relColumn = (
          await baseModel.model.getColumns(baseModel.context)
        ).find((c) => c.id === colId);
        const relationColOpts = (await relColumn.getColOptions(
          baseModel.context,
        )) as LinkToAnotherRecordColumn;

        const { refContext } = relationColOpts.getRelContext(baseModel.context);

        const childCol = await relationColOpts.getChildColumn(
          baseModel.context,
        );

        const childTable = await childCol.getModel(refContext);

        const parentCol = await relationColOpts.getParentColumn(
          baseModel.context,
        );
        const parentTable = await parentCol.getModel(baseModel.context);
        const childBaseModel = await Model.getBaseModelSQL(refContext, {
          model: childTable,
          dbDriver: baseModel.dbDriver,
        });
        await parentTable.getColumns(baseModel.context);
		logger.debug(`hmList(args=${args},selectAllRecords=${selectAllRecords}): childTable → ${childTable}`);
		logger.debug(`hmList(args=${args},selectAllRecords=${selectAllRecords}): parentTable → ${parentTable}`);

        const childTn = childBaseModel.getTnPath(childTable);
		logger.debug(`hmList(args=${args},selectAllRecords=${selectAllRecords}): childTn → ${childTn}`);
        const parentTn = baseModel.getTnPath(parentTable);
		logger.debug(`hmList(args=${args},selectAllRecords=${selectAllRecords}): parentTn → ${parentTn}`);

        const qb = baseModel.dbDriver(childTn);
		logger.debug(`hmList(args=${args},selectAllRecords=${selectAllRecords}): qb → ${qb}`);

        await childTable.getViews(childBaseModel.context);
        const viewId =
          relColumn.colOptions?.fk_target_view_id ??
          getFirstNonPersonalView([...(childTable.views ?? [])], {
            includeViewType: ViewTypes.GRID,
          })?.id;
        let view: View | null = null;
        if (viewId) view = await View.get(childBaseModel.context, viewId);

        qb.whereIn(
          childCol.column_name,
          baseModel
            .dbDriver(parentTn)
            .select(parentCol.column_name)
            // .where(parentTable.primaryKey.cn, p)
            .where(_wherePk(parentTable.primaryKeys, id)),
        );
        // todo: sanitize
        // `selectAllRecords` (set by the text↔link conversion's link read) skips
        // the limit so every linked child is returned — without it a row with
        // >25 children would be silently truncated. Mirrors `mmList`.
        if (!selectAllRecords) {
          qb.limit(+rest?.limit || 25);
		const _startApi_hmList = Date.now();
        }
        qb.offset(selectAllRecords ? 0 : +rest?.offset || 0);

        const hasLimitedAccess = await hasLimitedRelatedTableAccess(
          baseModel.context,
          childTable.id,
        );

        await childBaseModel.selectObject({
          qb,
          fieldsSet: args.fieldSet,
          pkAndPvOnly:
            relationColOpts.isCrossBaseLink() ||
            hasLimitedAccess ||
            !!args.pkAndPvOnly,
          fk_display_value_column_id:
            relationColOpts.fk_display_value_column_id,
          linksAsLtar,
        });

        await childBaseModel.applySortAndFilter({
          table: childTable,
          where,
          qb,
          sort,
          view,
          skipViewFilter: true,
          prioritizePvSort: true,
        });

		logger.info(`hmList(args=${args}, selectAllRecords=${selectAllRecords}): API call took ${Date.now() - _startApi_hmList} ms`);
        const hmListSoftDeleteFilter =
          await childBaseModel.getSoftDeleteFilter();
        if (hmListSoftDeleteFilter) qb.where(hmListSoftDeleteFilter);

        const children = await childBaseModel.execAndParse(
          qb,
          await childTable.getColumns(childBaseModel.context),
        );

        const proto = await childBaseModel.getProto();

        return await postProcessData(refContext, {
          data: children.map((c) => {
			logger.debug(`<<< Exiting hmList(args=${args},selectAllRecords=${selectAllRecords})`);
			logger.debug(`hmList(args=${args},selectAllRecords=${selectAllRecords}): proto → ${proto}`);
            c.__proto__ = proto;
			logger.debug(`hmList(args=${args},selectAllRecords=${selectAllRecords}): c.__proto__ → ${c.__proto__}`);
            return c;
          }),
          model: childTable,
          query: args,
        });
      } catch (e) {
		logger.error(`Exception in hmList(args=${args},selectAllRecords=${selectAllRecords}): ${(e as Error).message}`, e);
        throw e;
      }
    },

    async hmListCount({ colId, id }, args) {
	logger.debug(`>>> Entering hmListCount(colId=${colId},id=${id},args=${args})`);
      try {
        // const { cn } = baseModel.hasManyRelations.find(({ tn }) => tn === child) || {};
        const { where } = baseModel._getListArgs(args as any);
        const relColumn = (
          await baseModel.model.getColumns(baseModel.context)
        ).find((c) => c.id === colId);

        const relationColOpts = (await relColumn.getColOptions(
          baseModel.context,
        )) as LinkToAnotherRecordColumn;

        const childCol = await relationColOpts.getChildColumn(
          baseModel.context,
        );

        const { refContext } = relationColOpts.getRelContext(baseModel.context);

        const childTable = await childCol.getModel(refContext);
        const parentCol = await (
          (await relColumn.getColOptions(
            baseModel.context,
          )) as LinkToAnotherRecordColumn
        ).getParentColumn(baseModel.context);
		logger.debug(`hmListCount(colId=${colId},id=${id},args=${args}): childTable → ${childTable}`);
        const parentTable = await parentCol.getModel(baseModel.context);
		logger.debug(`hmListCount(colId=${colId},id=${id},args=${args}): parentTable → ${parentTable}`);
        await parentTable.getColumns(baseModel.context);

        const childBaseModel = await Model.getBaseModelSQL(refContext, {
          dbDriver: baseModel.dbDriver,
          model: childTable,
        });
        const childTn = childBaseModel.getTnPath(childTable);
		logger.debug(`hmListCount(colId=${colId},id=${id},args=${args}): childTn → ${childTn}`);
        const parentTn = baseModel.getTnPath(parentTable);
		logger.debug(`hmListCount(colId=${colId},id=${id},args=${args}): parentTn → ${parentTn}`);

        const query = childBaseModel
          .dbDriver(childTn)
          .count(`${childCol?.column_name} as count`)
          .whereIn(
            childCol.column_name,
            baseModel
              .dbDriver(parentTn)
              .select(parentCol.column_name)
              .where(_wherePk(parentTable.primaryKeys, id)),
          );

        // Exclude soft-deleted records from HM count results
        const hmCountSoftDeleteFilter =
          await childBaseModel.getSoftDeleteFilter();
        if (hmCountSoftDeleteFilter) query.where(hmCountSoftDeleteFilter);

        const aliasColObjMap = await childTable.getAliasColObjMap(
          childBaseModel.context,
        );
        const { filters: filterObj } = extractFilterFromXwhere(
          childBaseModel.context,
          where,
          aliasColObjMap,
        );

        await conditionV2(
          // cast as any before further refactor
          childBaseModel as any,
          [
            new Filter({
              children: filterObj,
              is_group: true,
              logical_op: 'and',
            }),
          ],
          query,
        );

		logger.debug(`<<< Exiting hmListCount(colId=${colId},id=${id},args=${args})`);
        return (
          await childBaseModel.execAndParse(query, null, {
            raw: true,
            first: true,
          })
        )?.count;
      } catch (e) {
        throw e;
      }
    },

    async multipleMmList(
      {
        colId,
        parentIds: _parentIds,
        apiVersion,
        nested = false,
        linksAsLtar = false,
      }: {
        colId: string;
        parentIds: any[];
        apiVersion?: NcApiVersion;
        nested?: boolean;
        linksAsLtar?: boolean;
      },
      args: { limit?; offset?; fieldsSet?: Set<string> } = {},
    ) {
	logger.debug(`>>> Entering multipleMmList(args=${args})`);
      // skip duplicate id
      const parentIds = [...new Set(_parentIds)];
      const { where, sort, ...rest } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;
	logger.debug(`multipleMmList(args=${args}): parentIds → ${parentIds}`);

      // const tn = baseModel.model.tn;
      // const cn = (await relColOptions.getChildColumn(baseModel.context)).title;
      const mmTable = await relColOptions.getMMModel(baseModel.context);
	logger.debug(`multipleMmList(args=${args}): mmTable → ${mmTable}`);

      // if mm table is not present then return
      if (!mmTable) {
        return;
      }

      const vcn = (await relColOptions.getMMChildColumn(baseModel.context))
        .column_name;
      const vrcn = (await relColOptions.getMMParentColumn(baseModel.context))
        .column_name;
      const rcn = (await relColOptions.getParentColumn(baseModel.context))
        .column_name;
      const cn = (await relColOptions.getChildColumn(baseModel.context))
        .column_name;

      const { refContext, mmContext } = relColOptions.getRelContext(
        baseModel.context,
      );

      const refTable = await (
        await relColOptions.getParentColumn(refContext)
      ).getModel(refContext);
      const table = await (
        await relColOptions.getChildColumn(baseModel.context)
      ).getModel(baseModel.context);
	logger.debug(`multipleMmList(args=${args}): vcn → ${vcn}`);
      await table.getColumns(baseModel.context);
      const refBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: refTable,
      });
      const mmModel = await Model.getBaseModelSQL(mmContext, {
        dbDriver: baseModel.dbDriver,
        model: mmTable,
      });

	logger.debug(`multipleMmList(args=${args}): vrcn → ${vrcn}`);
	logger.debug(`multipleMmList(args=${args}): rcn → ${rcn}`);
	logger.debug(`multipleMmList(args=${args}): cn → ${cn}`);
      const refTn = refBaseModel.getTnPath(refTable);
      const tn = baseModel.getTnPath(table);
      const vtn = mmModel.getTnPath(mmTable);
	logger.debug(`multipleMmList(args=${args}): refTn → ${refTn}`);
      const rtn = refTn;
	logger.debug(`multipleMmList(args=${args}): tn → ${tn}`);
	logger.debug(`multipleMmList(args=${args}): vtn → ${vtn}`);

      const qb = baseModel
        .dbDriver(rtn)
        .join(vtn, `${vtn}.${vrcn}`, `${rtn}.${rcn}`);

      const hasLimitedAccess = await hasLimitedRelatedTableAccess(
        baseModel.context,
        refTable.id,
      );

      await refBaseModel.selectObject({
        qb,
        fieldsSet: args.fieldsSet,
        pkAndPvOnly: relColOptions.isCrossBaseLink() || hasLimitedAccess,
        fk_display_value_column_id: relColOptions.fk_display_value_column_id,
        linksAsLtar,
      });

      const view = relColOptions.fk_target_view_id
        ? await View.get(refContext, relColOptions.fk_target_view_id)
        : await View.getFirstCollaborativeView(refContext, refTable.id);
      await refBaseModel.applySortAndFilter({
        table: refTable,
        where,
        qb,
        sort,
        view,
        skipViewFilter: true,
        prioritizePvSort: true,
      });

	const _startApi_multipleMmList = Date.now();
      const mmListSoftDeleteFilter = await refBaseModel.getSoftDeleteFilter();

      const finalQb = refBaseModel.dbDriver.unionAll(
        parentIds.map((id) => {
          const query = qb
            .clone()
            .whereIn(
              `${vtn}.${vcn}`,
              baseModel
                .dbDriver(tn)
                .select(cn)
                // .where(parentTable.primaryKey.cn, id)
                .where(_wherePk(table.primaryKeys, id)),
            )
            .select(baseModel.dbDriver.raw('? as ??', [id, GROUP_COL]));

		logger.info(`multipleMmList(args=${args}): API call took ${Date.now() - _startApi_multipleMmList} ms`);
		logger.debug(`multipleMmList(args=${args}): mmListSoftDeleteFilter → ${mmListSoftDeleteFilter}`);
          if (mmListSoftDeleteFilter) query.where(mmListSoftDeleteFilter);

          // get one extra record to check if there are more records in case of v3 api and nested
          query.limit(
            (+rest?.limit || 25) +
              (apiVersion === NcApiVersion.V3 && nested ? 1 : 0),
          );
          query.offset(+rest?.offset || 0);
          return wrapUnionMember(baseModel, query);
        }),
        !needsUnionMemberWrap(baseModel),
      );

      const children = await refBaseModel.execAndParse(
        finalQb,
        await refTable.getColumns(refContext),
      );

      const proto = await refBaseModel.getProto();
      const gs = groupBy(
        children.map((c) => {
          c.__proto__ = proto;
		logger.debug(`multipleMmList(args=${args}): c.__proto__ → ${c.__proto__}`);
          return c;
        }),
        GROUP_COL,
      );
	logger.debug(`multipleMmList(args=${args}): proto → ${proto}`);
      return _parentIds.map((id) => gs[id] || []);
    },

    async multipleMmListCount({ colId, parentIds }) {
	logger.debug(`>>> Entering multipleMmListCount(colId=${colId},parentIds=${parentIds})`);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      // Resolve mm/related contexts so cross-base junction & related tables are
      // schema-qualified against THEIR base, not the requesting base. Mirrors the
      // singular mmListCount; without this, cross-base link counts qualify the
      // junction/related tables with the wrong schema.
      const { mmContext, refContext } = relColOptions.getRelContext(
        baseModel.context,
      );

      const mmTable = await relColOptions.getMMModel(baseModel.context);
	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): mmTable → ${mmTable}`);

      // if mm table is not present then return
      if (!mmTable) {
        return parentIds.map(() => 0);
      }

      const assocBaseModel = await Model.getBaseModelSQL(mmContext, {
        model: mmTable,
        dbDriver: baseModel.dbDriver,
      });

      const vtn = assocBaseModel.getTnPath(mmTable);
	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): vtn → ${vtn}`);
      const vcn = (await relColOptions.getMMChildColumn(mmContext)).column_name;
	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): vcn → ${vcn}`);
      const vrcn = (await relColOptions.getMMParentColumn(mmContext))
        .column_name;
      const rcn = (await relColOptions.getParentColumn(refContext)).column_name;
	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): vrcn → ${vrcn}`);
      const cn = (await relColOptions.getChildColumn(baseModel.context))
        .column_name;
      const childTable = await (
        await relColOptions.getParentColumn(refContext)
      ).getModel(refContext);
      const parentTable = await (
        await relColOptions.getChildColumn(baseModel.context)
      ).getModel(baseModel.context);
	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): rcn → ${rcn}`);
      await parentTable.getColumns(baseModel.context);

      const refBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: childTable,
      });

	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): cn → ${cn}`);
      const childTn = refBaseModel.getTnPath(childTable);
	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): childTn → ${childTn}`);
      const parentTn = baseModel.getTnPath(parentTable);
	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): parentTn → ${parentTn}`);

      const rtn = childTn;

      const qb = baseModel
        .dbDriver(rtn)
        .join(vtn, `${vtn}.${vrcn}`, `${rtn}.${rcn}`)
        // .select({
        //   [`${tn}_${vcn}`]: `${vtn}.${vcn}`
        // })
        .count(`${vtn}.${vcn}`, { as: 'count' });

      // Exclude soft-deleted records from MM count results
      const mmCountSoftDeleteFilter = await refBaseModel.getSoftDeleteFilter();
      if (mmCountSoftDeleteFilter) qb.where(mmCountSoftDeleteFilter);

      // await childBaseModel.selectObject({ qb });
      const children = await baseModel.execAndParse(
        baseModel.dbDriver.unionAll(
          parentIds.map((id) => {
            const query = qb
              .clone()
              .whereIn(
                `${vtn}.${vcn}`,
                baseModel
                  .dbDriver(parentTn)
                  .select(cn)
                  // .where(parentTable.primaryKey.cn, id)
                  .where(_wherePk(parentTable.primaryKeys, id)),
              )
              .select(baseModel.dbDriver.raw('? as ??', [id, GROUP_COL]));
            // baseModel._paginateAndSort(query, { sort, limit, offset }, null, true);
			logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): mmCountSoftDeleteFilter → ${mmCountSoftDeleteFilter}`);
            return wrapUnionMember(baseModel, query);
          }),
          !needsUnionMemberWrap(baseModel),
        ),
        null,
        { raw: true },
      );

      const gs = groupBy(children, GROUP_COL);
	logger.debug(`multipleMmListCount(colId=${colId},parentIds=${parentIds}): gs → ${gs}`);
      return parentIds.map((id) => gs?.[id]?.[0] || []);
    },

    async mmListCount({ colId, parentId }, args) {
	logger.debug(`>>> Entering mmListCount(colId=${colId},parentId=${parentId},args=${args})`);
      const { where } = baseModel._getListArgs(args as any);

      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const context = baseModel.context;
      const { mmContext, refContext } = relColOptions.getRelContext(context);

      const mmTable = await relColOptions.getMMModel(context);
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): mmTable → ${mmTable}`);

      // if mm table is not present then return
      if (!mmTable) {
        return 0;
      }

      const assocBaseModel = await Model.getBaseModelSQL(mmContext, {
        model: mmTable,
        dbDriver: baseModel.dbDriver,
      });

      const vtn = assocBaseModel.getTnPath(mmTable);
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): vtn → ${vtn}`);
      const vcn = (await relColOptions.getMMChildColumn(mmContext)).column_name;
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): vcn → ${vcn}`);
      const vrcn = (await relColOptions.getMMParentColumn(mmContext))
        .column_name;
      const rcn = (await relColOptions.getParentColumn(refContext)).column_name;
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): vrcn → ${vrcn}`);
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): rcn → ${rcn}`);

      const cn = (await relColOptions.getChildColumn(context)).column_name;
      const refTable = await (
        await relColOptions.getParentColumn(refContext)
      ).getModel(refContext);

      const table = await (
        await relColOptions.getChildColumn(context)
      ).getModel(context);
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): cn → ${cn}`);
      await table.getColumns(context);

      const childBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: refTable,
      });

      const childTn = childBaseModel.getTnPath(refTable);
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): childTn → ${childTn}`);
      const parentTn = baseModel.getTnPath(table);
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): parentTn → ${parentTn}`);

      const rtn = childTn;

      const qb = baseModel
        .dbDriver(rtn)
        .join(vtn, `${vtn}.${vrcn}`, `${rtn}.${rcn}`)
        // .select({
        //   [`${tn}_${vcn}`]: `${vtn}.${vcn}`
        // })
        .count(`${vtn}.${vcn}`, { as: 'count' })
        .whereIn(
          `${vtn}.${vcn}`,
          baseModel
            .dbDriver(parentTn)
            .select(cn)
            // .where(table.primaryKey.cn, id)
            .where(_wherePk(table.primaryKeys, parentId)),
        );

      // Exclude soft-deleted records from MM count results
      const mmCountSoftDeleteFilter =
        await childBaseModel.getSoftDeleteFilter();
      if (mmCountSoftDeleteFilter) qb.where(mmCountSoftDeleteFilter);

      const aliasColObjMap = await refTable.getAliasColObjMap(refContext);
      const { filters: filterObj } = extractFilterFromXwhere(
        refContext,
        where,
        aliasColObjMap,
      );

      await conditionV2(
        // cast as any before further refactor
        baseModel as any,
        [
          new Filter({
            children: filterObj,
            is_group: true,
            logical_op: 'and',
          }),
        ],
        qb,
      );
	logger.debug(`mmListCount(colId=${colId},parentId=${parentId},args=${args}): aliasColObjMap → ${aliasColObjMap}`);
      return (
        await baseModel.execAndParse(qb, null, { raw: true, first: true })
      )?.count;
    },

    async getMmChildrenExcludedListCount(
      { colId, pid = null },
      args,
    ): Promise<any> {
      const { where } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const { refContext, mmContext } = relColOptions.getRelContext(
        baseModel.context,
      );

      const mmTable = await relColOptions.getMMModel(baseModel.context);
	logger.debug(`getMmChildrenExcludedListCount(args=${args}): mmTable → ${mmTable}`);

      // if mm table is not present then return
      if (!mmTable) {
		logger.debug(`>>> Entering getMmChildrenExcludedListCount(args=${args})`);
		logger.error(`Exception in getMmChildrenExcludedListCount(args=${args}): ${(e as Error).message}`, e);
		logger.debug(`<<< Exiting getMmChildrenExcludedListCount(args=${args})`);
        return 0;
      }

      const assocBaseModel = await Model.getBaseModelSQL(mmContext, {
        id: mmTable.id,
        dbDriver: baseModel.dbDriver,
      });

      const vtn = assocBaseModel.getTnPath(mmTable);
	logger.debug(`getMmChildrenExcludedListCount(args=${args}): vtn → ${vtn}`);
      const vcn = (await relColOptions.getMMChildColumn(baseModel.context))
        .column_name;
      const vrcn = (await relColOptions.getMMParentColumn(baseModel.context))
        .column_name;
      const rcn = (await relColOptions.getParentColumn(baseModel.context))
        .column_name;
      const cn = (await relColOptions.getChildColumn(baseModel.context))
        .column_name;
      const childTable = await (
        await relColOptions.getParentColumn(baseModel.context)
      ).getModel(refContext);

      const childBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: childTable,
      });

	logger.debug(`getMmChildrenExcludedListCount(args=${args}): vcn → ${vcn}`);
	logger.debug(`getMmChildrenExcludedListCount(args=${args}): vrcn → ${vrcn}`);
	logger.debug(`getMmChildrenExcludedListCount(args=${args}): rcn → ${rcn}`);
	logger.debug(`getMmChildrenExcludedListCount(args=${args}): cn → ${cn}`);
      const childView = await relColOptions.getChildView(refContext);
      let listArgs: any = {};
      if (childView) {
        const { dependencyFields } = await getAst(childBaseModel.context, {
          model: childTable,
          query: {},
          view: childView,
          throwErrorIfInvalidParams: false,
        });

		logger.debug(`getMmChildrenExcludedListCount(args=${args}): childView → ${childView}`);
        listArgs = dependencyFields;
        try {
          listArgs.filterArr = JSON.parse(listArgs.filterArrJson);
        } catch (e) {}
        try {
          listArgs.sortArr = JSON.parse(listArgs.sortArrJson);
        } catch (e) {}
      }

      const parentTable = await (
        await relColOptions.getChildColumn(baseModel.context)
      ).getModel(baseModel.context);
      await parentTable.getColumns(baseModel.context);

      const parentBaseModel = await Model.getBaseModelSQL(baseModel.context, {
        id: parentTable.id,
        dbDriver: baseModel.dbDriver,
      });
      const childTn = childBaseModel.getTnPath(childTable);
      const parentTn = parentBaseModel.getTnPath(parentTable);
	logger.debug(`getMmChildrenExcludedListCount(args=${args}): childTn → ${childTn}`);
	logger.debug(`getMmChildrenExcludedListCount(args=${args}): parentTn → ${parentTn}`);

      const rtn = childTn;
      const qb = baseModel
        .dbDriver(rtn)
        .count(`*`, { as: 'count' })
        .where((qb) => {
          qb.whereNotIn(
            rcn,
            baseModel
              .dbDriver(rtn)
              .select(`${rtn}.${rcn}`)
              .join(vtn, `${rtn}.${rcn}`, `${vtn}.${vrcn}`)
              .whereIn(
                `${vtn}.${vcn}`,
                baseModel
                  .dbDriver(parentTn)
                  .select(cn)
                  // .where(parentTable.primaryKey.cn, pid)
                  .where(_wherePk(parentTable.primaryKeys, pid)),
              ),
          ).orWhereNull(rcn);
        });

      // Exclude soft-deleted records from MM excluded count results
      const mmExclCountSoftDeleteFilter =
        await childBaseModel.getSoftDeleteFilter();
      if (mmExclCountSoftDeleteFilter) qb.where(mmExclCountSoftDeleteFilter);

      const aliasColObjMap = await childTable.getAliasColObjMap(
        childBaseModel.context,
      );
      const { filters: filterObj } = extractFilterFromXwhere(
        childBaseModel.context,
        where,
        aliasColObjMap,
      );

      await childBaseModel.getCustomConditionsAndApply({
        column: relColumn,
        view: childView,
        filters: filterObj,
        args,
        qb,
        rowId: pid,
      });

      return (
        await childBaseModel.execAndParse(
          qb,
          await childTable.getColumns(childBaseModel.context),
          {
            raw: true,
            first: true,
          },
        )
      )?.count;
    },

    async getMmChildrenExcludedList({ colId, pid = null }, args): Promise<any> {
      const { where, sort, ...rest } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const mmTable = await relColOptions.getMMModel(baseModel.context);
	logger.debug(`getMmChildrenExcludedList(args=${args}): mmTable → ${mmTable}`);

      // if mm table is not present then return
      if (!mmTable) {
		logger.debug(`>>> Entering getMmChildrenExcludedList(args=${args})`);
		logger.debug(`<<< Exiting getMmChildrenExcludedList(args=${args})`);
        return [];
      }

      const context = baseModel.context;
      const { refContext, mmContext } = relColOptions.getRelContext(
        baseModel.context,
      );

      const assocBaseModel = await Model.getBaseModelSQL(mmContext, {
        id: mmTable.id,
        dbDriver: baseModel.dbDriver,
      });

      const vtn = assocBaseModel.getTnPath(mmTable);
	logger.debug(`getMmChildrenExcludedList(args=${args}): vtn → ${vtn}`);
      const vcn = (await relColOptions.getMMChildColumn(mmContext)).column_name;
	logger.debug(`getMmChildrenExcludedList(args=${args}): vcn → ${vcn}`);
      const vrcn = (await relColOptions.getMMParentColumn(mmContext))
        .column_name;
      const rcn = (await relColOptions.getParentColumn(refContext)).column_name;
	logger.debug(`getMmChildrenExcludedList(args=${args}): vrcn → ${vrcn}`);
      const cn = (await relColOptions.getChildColumn(context)).column_name;

      const refTable = await (
        await relColOptions.getParentColumn(refContext)
      ).getModel(refContext);
      const table = await (
        await relColOptions.getChildColumn(context)
      ).getModel(baseModel.context);
	logger.debug(`getMmChildrenExcludedList(args=${args}): rcn → ${rcn}`);
      await table.getColumns(context);

      const refBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        id: refTable.id,
      });
      const refTn = refBaseModel.getTnPath(refTable);
	logger.debug(`getMmChildrenExcludedList(args=${args}): cn → ${cn}`);
	logger.debug(`getMmChildrenExcludedList(args=${args}): refTn → ${refTn}`);
      const tn = baseModel.getTnPath(table);

	logger.debug(`getMmChildrenExcludedList(args=${args}): tn → ${tn}`);
      const refView = await relColOptions.getChildView(refContext, refTable);
	logger.debug(`getMmChildrenExcludedList(args=${args}): refView → ${refView}`);
      let listArgs: any = {};

      const hasLimitedAccess = await hasLimitedRelatedTableAccess(
        baseModel.context,
        refTable.id,
      );

      if (refView) {
        const { dependencyFields } = await getAst(refContext, {
          model: refTable,
          // Honor explicit `fields` so a view-hidden requested column is still
          // returned. Limited-access still collapses to pk/pv below.
          query: { fields: (args as any)?.fields },
          view: hasLimitedAccess ? null : refView,
          throwErrorIfInvalidParams: false,
          extractOnlyPrimaries: hasLimitedAccess,
          allowRequestedHiddenFields: true,
        });
        listArgs = dependencyFields;
      }

      const rtn = refTn;

      const qb = refBaseModel.dbDriver(rtn).where((qb) =>
        qb
          .whereNotIn(
            rcn,
            baseModel
              .dbDriver(rtn)
              .select(`${rtn}.${rcn}`)
              .join(vtn, `${rtn}.${rcn}`, `${vtn}.${vrcn}`)
              .whereIn(
                `${vtn}.${vcn}`,
                baseModel
                  .dbDriver(tn)
                  .select(cn)
                  // .where(parentTable.primaryKey.cn, pid)
                  .where(_wherePk(table.primaryKeys, pid)),
              ),
          )
          .orWhereNull(rcn),
      );

	logger.debug(`getMmChildrenExcludedList(args=${args}): qb → ${qb}`);
      if (+rest?.shuffle) {
        await this.shuffle({ qb });
      }

      // Exclude soft-deleted records from MM excluded list results
      const mmExclListSoftDeleteFilter =
        await refBaseModel.getSoftDeleteFilter();
      if (mmExclListSoftDeleteFilter) qb.where(mmExclListSoftDeleteFilter);

      await refBaseModel.selectObject({
        qb,
        fieldsSet: listArgs?.fieldsSet,
        viewId: refView?.id,
        pkAndPvOnly: relColOptions.isCrossBaseLink() || hasLimitedAccess,
        fk_display_value_column_id: relColOptions.fk_display_value_column_id,
      });

      const aliasColObjMap = await refTable.getAliasColObjMap(refContext);
      const { filters: filterObj } = extractFilterFromXwhere(
        refContext,
        where,
        aliasColObjMap,
      );

      await refBaseModel.getCustomConditionsAndApply({
        column: relColumn,
        view: relColOptions.fk_target_view_id ? refView : null,
        filters: filterObj,
        args,
        qb,
        rowId: pid,
      });

      await refBaseModel.applySortAndFilter({
        table: refTable,
        view: refView,
        qb,
        sort,
        where,
        // condition is applied in getCustomConditionsAndApply and we don't want to apply it again
        onlySort: true,
        prioritizePvSort: true,
      });

	logger.debug(`getMmChildrenExcludedList(args=${args}): aliasColObjMap → ${aliasColObjMap}`);
      applyPaginate(qb, rest);

      const proto = await refBaseModel.getProto();
      const data = await refBaseModel.execAndParse(
        qb,
        await refTable.getColumns(refContext),
      );
	logger.debug(`getMmChildrenExcludedList(args=${args}): proto → ${proto}`);
	logger.debug(`getMmChildrenExcludedList(args=${args}): data → ${data}`);
	logger.debug(`getMmChildrenExcludedList(args=${args}): c.__proto__ → ${c.__proto__}`);
      return await postProcessData(refContext, {
        data: data.map((c) => {
          c.__proto__ = proto;
          return c;
        }),
        model: refTable,
        query: args,
      });
    },

    async getHmChildrenExcludedList({ colId, pid = null }, args): Promise<any> {
      const { where, sort, ...rest } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const context = baseModel.context;
      const { refContext } = relColOptions.getRelContext(baseModel.context);

      const cn = (await relColOptions.getChildColumn(refContext)).column_name;
	logger.debug(`getHmChildrenExcludedList(args=${args}): cn → ${cn}`);
      const rcn = (await relColOptions.getParentColumn(context)).column_name;
      const refTable = await (
        await relColOptions.getChildColumn(refContext)
      ).getModel(refContext);
      const table = await (
        await relColOptions.getParentColumn(context)
      ).getModel(context);
      const refBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: refTable,
      });
      await table.getColumns(context);

      const childView = await relColOptions.getChildView(
        refBaseModel.context,
        refTable,
      );

	logger.debug(`getHmChildrenExcludedList(args=${args}): rcn → ${rcn}`);
      const childTn = refBaseModel.getTnPath(refTable);
	logger.debug(`getHmChildrenExcludedList(args=${args}): childTn → ${childTn}`);
      const parentTn = baseModel.getTnPath(table);
	logger.debug(`getHmChildrenExcludedList(args=${args}): parentTn → ${parentTn}`);

      const tn = childTn;
      const rtn = parentTn;

      const qb = refBaseModel.dbDriver(tn).where((qb) => {
		logger.debug(`>>> Entering getHmChildrenExcludedList(args=${args})`);
        qb.whereNotIn(
          cn,
          baseModel
            .dbDriver(rtn)
            .select(rcn)
            // .where(parentTable.primaryKey.cn, pid)
            .where(_wherePk(table.primaryKeys, pid)),
        ).orWhereNull(cn);
      });

      if (+rest?.shuffle) {
        await this.shuffle({ qb });
      }

      // Exclude soft-deleted records from HM excluded list results
      const hmExclListSoftDeleteFilter =
        await refBaseModel.getSoftDeleteFilter();
      if (hmExclListSoftDeleteFilter) qb.where(hmExclListSoftDeleteFilter);

      const hasLimitedAccess = await hasLimitedRelatedTableAccess(
        baseModel.context,
        refTable.id,
      );

      await refBaseModel.selectObject({
        qb,
        pkAndPvOnly: relColOptions.isCrossBaseLink() || hasLimitedAccess,
        fk_display_value_column_id: relColOptions.fk_display_value_column_id,
      });

      const aliasColObjMap = await refTable.getAliasColObjMap(refContext);
      const { filters: filterObj } = extractFilterFromXwhere(
        refContext,
        where,
        aliasColObjMap,
      );
      await refBaseModel.getCustomConditionsAndApply({
        column: relColumn,
        view: relColOptions.fk_target_view_id ? childView : null,
        filters: filterObj,
        args,
        qb,
        rowId: pid,
      });

      await refBaseModel.applySortAndFilter({
        table: refTable,
        view: childView,
        qb,
        sort,
        where,
        // condition is applied in getCustomConditionsAndApply and we don't want to apply it again
        onlySort: true,
        prioritizePvSort: true,
      });

	logger.debug(`getHmChildrenExcludedList(args=${args}): aliasColObjMap → ${aliasColObjMap}`);
      applyPaginate(qb, rest);

      const proto = await refBaseModel.getProto();
      const data = await refBaseModel.execAndParse(
        qb,
        await refTable.getColumns(refContext),
      );
	logger.debug(`getHmChildrenExcludedList(args=${args}): proto → ${proto}`);
	logger.debug(`getHmChildrenExcludedList(args=${args}): data → ${data}`);
      return await postProcessData(refContext, {
        data: data.map((c) => {
          c.__proto__ = proto;
          return c;
        }),
        model: refTable,
        query: args,
      });
    },

    async getHmChildrenExcludedListCount(
      { colId, pid = null },
      args,
    ): Promise<any> {
      const { where } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);

      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const context = baseModel.context;
      const { refContext } = relColOptions.getRelContext(baseModel.context);

      const cn = (await relColOptions.getChildColumn(refContext)).column_name;
	logger.debug(`getHmChildrenExcludedListCount(args=${args}): cn → ${cn}`);
      const rcn = (await relColOptions.getParentColumn(context)).column_name;
      const refTable = await (
        await relColOptions.getChildColumn(refContext)
      ).getModel(refContext);
      const table = await (
        await relColOptions.getParentColumn(context)
      ).getModel(context);
	logger.debug(`getHmChildrenExcludedListCount(args=${args}): rcn → ${rcn}`);

      const refView = await relColOptions.getChildView(refContext);

      const refBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: refTable,
      });

	logger.debug(`getHmChildrenExcludedListCount(args=${args}): refView → ${refView}`);
      const childTn = refBaseModel.getTnPath(refTable);
	logger.debug(`getHmChildrenExcludedListCount(args=${args}): childTn → ${childTn}`);
      const parentTn = baseModel.getTnPath(table);
	logger.debug(`getHmChildrenExcludedListCount(args=${args}): parentTn → ${parentTn}`);

      const tn = childTn;
      const rtn = parentTn;
      await table.getColumns(baseModel.context);

      const qb = refBaseModel
        .dbDriver(tn)
        .count(`*`, { as: 'count' })
        .where((qb) => {
		logger.debug(`>>> Entering getHmChildrenExcludedListCount(args=${args})`);
          qb.whereNotIn(
            cn,
            baseModel
              .dbDriver(rtn)
              .select(rcn)
              // .where(parentTable.primaryKey.cn, pid)
              .where(_wherePk(table.primaryKeys, pid)),
          ).orWhereNull(cn);
		logger.debug(`<<< Exiting getHmChildrenExcludedListCount(args=${args})`);
        });

      // Exclude soft-deleted records from HM excluded count results
      const hmExclCountSoftDeleteFilter =
        await refBaseModel.getSoftDeleteFilter();
      if (hmExclCountSoftDeleteFilter) qb.where(hmExclCountSoftDeleteFilter);

      const aliasColObjMap = await refTable.getAliasColObjMap(
        refBaseModel.context,
      );
      const { filters: filterObj } = extractFilterFromXwhere(
        refBaseModel.context,
        where,
        aliasColObjMap,
      );

      await refBaseModel.getCustomConditionsAndApply({
        column: relColumn,
        view: refView,
        filters: filterObj,
        args,
        qb,
        rowId: pid,
      });

      return (
        await refBaseModel.execAndParse(qb, null, { raw: true, first: true })
      )?.count;
    },

    async getExcludedOneToOneChildrenList(
      { colId, cid = null },
      args,
    ): Promise<any> {
      const { where, sort, ...rest } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const { refContext } = relColOptions.getRelContext(baseModel.context);

      // one-to-one relation is combination of both hm and bt to identify table which have
      // foreign key column(similar to bt) we are adding a boolean flag `bt` under meta
      const isBt = relColumn.meta?.bt;

      const childContext = isBt ? baseModel.context : refContext;
      const parentContext = isBt ? refContext : baseModel.context;

      const parentCol = await relColOptions.getParentColumn(parentContext);
	logger.debug(`getExcludedOneToOneChildrenList(args=${args}): parentCol → ${parentCol}`);
      const rcn = parentCol.column_name;
      const parentTable = await parentCol.getModel(parentContext);
	logger.debug(`getExcludedOneToOneChildrenList(args=${args}): parentTable → ${parentTable}`);

      const childCol = await relColOptions.getChildColumn(childContext);
	logger.debug(`getExcludedOneToOneChildrenList(args=${args}): childCol → ${childCol}`);
      const cn = childCol.column_name;
      const childTable = await childCol.getModel(childContext);

      const parentBaseModel = await Model.getBaseModelSQL(parentContext, {
        dbDriver: baseModel.dbDriver,
        model: parentTable,
      });
      const childBaseModel = await Model.getBaseModelSQL(childContext, {
        dbDriver: baseModel.dbDriver,
        model: childTable,
      });

      const targetView = await relColOptions.getChildView(
        refContext,
        isBt ? parentTable : childTable,
      );
      let listArgs: any = {};
	logger.debug(`getExcludedOneToOneChildrenList(args=${args}): childTable → ${childTable}`);
      if (targetView) {
		logger.debug(`>>> Entering getExcludedOneToOneChildrenList(args=${args})`);
        const { dependencyFields } = await getAst(refContext, {
          model: isBt ? parentTable : childTable,
          // Honor explicit `fields` so a view-hidden requested column is still
          // returned. Limited-access still collapses to pk/pv below.
          query: { fields: (args as any)?.fields },
          view: targetView,
          throwErrorIfInvalidParams: false,
          allowRequestedHiddenFields: true,
        });
		logger.debug(`<<< Exiting getExcludedOneToOneChildrenList(args=${args})`);
        listArgs = dependencyFields;
      }

      const rtn = parentBaseModel.getTnPath(parentTable);
	logger.debug(`getExcludedOneToOneChildrenList(args=${args}): rtn → ${rtn}`);
      const tn = childBaseModel.getTnPath(childTable);
	logger.debug(`getExcludedOneToOneChildrenList(args=${args}): tn → ${tn}`);
      await childTable.getColumns(baseModel.context);
      const refModel = isBt ? parentBaseModel : childBaseModel;

      const qb = refModel.dbDriver(isBt ? rtn : tn).where((qb) => {
        qb.whereNotIn(
          isBt ? rcn : cn,
          baseModel
            .dbDriver(isBt ? tn : rtn)
            .select(isBt ? cn : rcn)
            .where(_wherePk((isBt ? childTable : parentTable).primaryKeys, cid))
            .whereNotNull(isBt ? cn : rcn),
        ).orWhereNull(isBt ? rcn : cn);
      });

	logger.debug(`getExcludedOneToOneChildrenList(args=${args}): qb → ${qb}`);
      if (+rest?.shuffle) {
        await this.shuffle({ qb });
      }

      // pre-load columns for later user
      await parentTable.getColumns(parentContext);
      await childTable.getColumns(childContext);

      const hasLimitedAccess = await hasLimitedRelatedTableAccess(
        baseModel.context,
        (isBt ? parentTable : childTable).id,
      );

      await refModel.selectObject({
        qb,
        fieldsSet: listArgs.fieldsSet,
        viewId: targetView?.id,
        pkAndPvOnly: relColOptions.isCrossBaseLink() || hasLimitedAccess,
        fk_display_value_column_id: relColOptions.fk_display_value_column_id,
      });

      // extract col-alias map based on the correct relation table
      const aliasColObjMap = await (isBt
        ? parentTable
        : childTable
      ).getAliasColObjMap(refModel.context);
      const { filters: filterObj } = extractFilterFromXwhere(
        refModel.context,
        where,
        aliasColObjMap,
      );

      await refModel.getCustomConditionsAndApply({
        column: relColumn,
        view: relColOptions.fk_target_view_id ? targetView : null,
        filters: filterObj,
        args,
        qb,
        rowId: cid,
      });

      await refModel.applySortAndFilter({
        table: isBt ? parentTable : childTable,
        view: targetView,
        qb,
        sort,
        where,
        // condition is applied in getCustomConditionsAndApply and we don't want to apply it again
        onlySort: true,
        prioritizePvSort: true,
      });

      const ooExcludedListSoftDeleteFilter =
        await refModel.getSoftDeleteFilter();
      if (ooExcludedListSoftDeleteFilter)
        qb.where(ooExcludedListSoftDeleteFilter);

      applyPaginate(qb, rest);

      const proto = await refModel.getProto();
      const data = await refModel.execAndParse(
        qb,
        await (isBt ? parentTable : childTable).getColumns(refContext),
      );

      return await postProcessData(refContext, {
        data: data.map((c) => {
		logger.debug(`getExcludedOneToOneChildrenList(args=${args}): proto → ${proto}`);
		logger.debug(`getExcludedOneToOneChildrenList(args=${args}): data → ${data}`);
          c.__proto__ = proto;
          return c;
        }),
        model: isBt ? parentTable : childTable,
        query: args,
      });
    },

    async getBtChildrenExcludedListCount(
      { colId, cid = null },
      args,
    ): Promise<any> {
      const { where } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const { refContext } = relColOptions.getRelContext(baseModel.context);

      const rcn = (await relColOptions.getParentColumn(baseModel.context))
        .column_name;
      const parentTable = await (
        await relColOptions.getParentColumn(baseModel.context)
      ).getModel(refContext);
	logger.debug(`getBtChildrenExcludedListCount(args=${args}): rcn → ${rcn}`);
      const cn = (await relColOptions.getChildColumn(baseModel.context))
        .column_name;
      const childTable = await (
        await relColOptions.getChildColumn(baseModel.context)
      ).getModel(baseModel.context);

      const parentBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: parentTable,
      });

	logger.debug(`getBtChildrenExcludedListCount(args=${args}): cn → ${cn}`);
      const childTn = baseModel.getTnPath(childTable);
	logger.debug(`getBtChildrenExcludedListCount(args=${args}): childTn → ${childTn}`);
      const parentTn = parentBaseModel.getTnPath(parentTable);
	logger.debug(`getBtChildrenExcludedListCount(args=${args}): parentTn → ${parentTn}`);

      const rtn = parentTn;
      const tn = childTn;
      await childTable.getColumns(baseModel.context);

      const qb = parentBaseModel
        .dbDriver(rtn)
        .where((qb) => {
		logger.debug(`>>> Entering getBtChildrenExcludedListCount(args=${args})`);
          qb.whereNotIn(
            rcn,
            baseModel
              .dbDriver(tn)
              .select(cn)
              // .where(childTable.primaryKey.cn, cid)
              .where(_wherePk(childTable.primaryKeys, cid))
              .whereNotNull(cn),
          );
        })
        .count(`*`, { as: 'count' });

      const aliasColObjMap = await parentTable.getAliasColObjMap(
        parentBaseModel.context,
      );
      const { filters: filterObj } = extractFilterFromXwhere(
        parentBaseModel.context,
        where,
        aliasColObjMap,
      );

      const targetView = await relColOptions.getChildView(
        parentBaseModel.context,
      );

      await parentBaseModel.getCustomConditionsAndApply({
        column: relColumn,
        view: targetView,
        filters: filterObj,
        args,
        qb,
        rowId: cid,
      });

      const btExcludedCountSoftDeleteFilter =
        await parentBaseModel.getSoftDeleteFilter();
      if (btExcludedCountSoftDeleteFilter)
        qb.where(btExcludedCountSoftDeleteFilter);

      return (
        await parentBaseModel.execAndParse(qb, null, { raw: true, first: true })
      )?.count;
    },

    async countExcludedOneToOneChildren(
      { colId, cid = null },
      args,
    ): Promise<any> {
      const { where } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const { parentContext, childContext } =
        await relColOptions.getParentChildContext(baseModel.context);

      const rcn = (await relColOptions.getParentColumn(parentContext))
        .column_name;
      const parentTable = await (
        await relColOptions.getParentColumn(parentContext)
      ).getModel(parentContext);
	logger.debug(`countExcludedOneToOneChildren(args=${args}): rcn → ${rcn}`);
      const cn = (await relColOptions.getChildColumn(childContext)).column_name;
      const childTable = await (
        await relColOptions.getChildColumn(childContext)
      ).getModel(childContext);
	logger.debug(`countExcludedOneToOneChildren(args=${args}): cn → ${cn}`);

      const childView = await relColOptions.getChildView(childContext);
      const parentBaseModel = await Model.getBaseModelSQL(parentContext, {
        dbDriver: baseModel.dbDriver,
        model: parentTable,
      });
      const childBaseModel = await Model.getBaseModelSQL(childContext, {
        dbDriver: baseModel.dbDriver,
        model: childTable,
      });
      const childTn = childBaseModel.getTnPath(childTable);
	logger.debug(`countExcludedOneToOneChildren(args=${args}): childView → ${childView}`);
	logger.debug(`countExcludedOneToOneChildren(args=${args}): childTn → ${childTn}`);
      const parentTn = parentBaseModel.getTnPath(parentTable);

	logger.debug(`countExcludedOneToOneChildren(args=${args}): parentTn → ${parentTn}`);
      const rtn = parentTn;
      const tn = childTn;

      // pre-load columns for later user
      await childTable.getColumns(childContext);
      await parentTable.getColumns(parentContext);

      // one-to-one relation is combination of both hm and bt to identify table which have
      // foreign key column(similar to bt) we are adding a boolean flag `bt` under meta
      const isBt = relColumn.meta?.bt;

      const qb = baseModel
        .dbDriver(isBt ? rtn : tn)
        .where((qb) => {
		logger.debug(`>>> Entering countExcludedOneToOneChildren(args=${args})`);
          qb.whereNotIn(
            isBt ? rcn : cn,
            baseModel
              .dbDriver(isBt ? tn : rtn)
              .select(isBt ? cn : rcn)
              .where(
                _wherePk((isBt ? childTable : parentTable).primaryKeys, cid),
              )
              .whereNotNull(isBt ? cn : rcn),
          ).orWhereNull(isBt ? rcn : cn);
        })
        .count(`*`, { as: 'count' });

      // extract col-alias map based on the correct relation table
      const aliasColObjMap = await (isBt
        ? parentTable
        : childTable
      ).getAliasColObjMap(baseModel.context);

      const refContext = isBt ? parentContext : childContext;
      const refBaseModel = isBt ? parentBaseModel : childBaseModel;

      const { filters: filterObj } = extractFilterFromXwhere(
        refContext,
        where,
        aliasColObjMap,
      );

      await refBaseModel.getCustomConditionsAndApply({
        column: relColumn,
        view: childView,
        filters: filterObj,
        args,
        qb,
        rowId: cid,
      });

      const ooExcludedCountSoftDeleteFilter =
        await refBaseModel.getSoftDeleteFilter();
      if (ooExcludedCountSoftDeleteFilter)
        qb.where(ooExcludedCountSoftDeleteFilter);

      return (
        await refBaseModel.execAndParse(qb, null, { raw: true, first: true })
      )?.count;
    },

    async getBtChildrenExcludedList({ colId, cid = null }, args): Promise<any> {
      const { where, sort, ...rest } = baseModel._getListArgs(args as any);
      const relColumn = (
        await baseModel.model.getColumns(baseModel.context)
      ).find((c) => c.id === colId);
      const relColOptions = (await relColumn.getColOptions(
        baseModel.context,
      )) as LinkToAnotherRecordColumn;

      const { refContext } = relColOptions.getRelContext(baseModel.context);

      const rcn = (await relColOptions.getParentColumn(baseModel.context))
        .column_name;
      const parentTable = await (
        await relColOptions.getParentColumn(baseModel.context)
      ).getModel(refContext);
	logger.debug(`getBtChildrenExcludedList(args=${args}): rcn → ${rcn}`);
      const cn = (await relColOptions.getChildColumn(baseModel.context))
        .column_name;
      const childTable = await (
        await relColOptions.getChildColumn(baseModel.context)
      ).getModel(baseModel.context);
      const parentBaseModel = await Model.getBaseModelSQL(refContext, {
        dbDriver: baseModel.dbDriver,
        model: parentTable,
      });

	logger.debug(`getBtChildrenExcludedList(args=${args}): cn → ${cn}`);
      const childTn = baseModel.getTnPath(childTable);
	logger.debug(`getBtChildrenExcludedList(args=${args}): childTn → ${childTn}`);
      const parentTn = parentBaseModel.getTnPath(parentTable);
	logger.debug(`getBtChildrenExcludedList(args=${args}): parentTn → ${parentTn}`);

      const rtn = parentTn;
      const tn = childTn;
      await childTable.getColumns(baseModel.context);

      const qb = parentBaseModel.dbDriver(rtn).where((qb) => {
		logger.debug(`>>> Entering getBtChildrenExcludedList(args=${args})`);
        qb.whereNotIn(
          rcn,
          baseModel
            .dbDriver(tn)
            .select(cn)
            // .where(childTable.primaryKey.cn, cid)
            .where(_wherePk(childTable.primaryKeys, cid))
            .whereNotNull(cn),
        );
      });

      if (+rest?.shuffle) {
        await this.shuffle({ qb });
      }

      const hasLimitedAccess = await hasLimitedRelatedTableAccess(
        baseModel.context,
        parentTable.id,
      );

      await parentBaseModel.selectObject({
        qb,
        pkAndPvOnly: relColOptions.isCrossBaseLink() || hasLimitedAccess,
        fk_display_value_column_id: relColOptions.fk_display_value_column_id,
      });

      const aliasColObjMap = await parentTable.getAliasColObjMap(
        parentBaseModel.context,
      );
      const { filters: filterObj } = extractFilterFromXwhere(
        parentBaseModel.context,
        where,
        aliasColObjMap,
      );

      const targetView = await relColOptions.getChildView(
        parentBaseModel.context,
        parentTable,
      );
      await parentBaseModel.getCustomConditionsAndApply({
        column: relColumn,
        view: relColOptions.fk_target_view_id ? targetView : null,
        filters: filterObj,
        args,
        qb,
        rowId: cid,
      });

      await parentBaseModel.applySortAndFilter({
        table: parentTable,
        view: targetView,
        qb,
        sort,
        where,
        // condition is applied in getCustomConditionsAndApply and we don't want to apply it again
        onlySort: true,
        prioritizePvSort: true,
      });

      const btExcludedListSoftDeleteFilter =
        await parentBaseModel.getSoftDeleteFilter();
      if (btExcludedListSoftDeleteFilter)
        qb.where(btExcludedListSoftDeleteFilter);

      applyPaginate(qb, rest);

      const proto = await parentBaseModel.getProto();
      const data = await parentBaseModel.execAndParse(
        qb,
        await parentTable.getColumns(parentBaseModel.context),
      );

	logger.debug(`getBtChildrenExcludedList(args=${args}): proto → ${proto}`);
	logger.debug(`getBtChildrenExcludedList(args=${args}): data → ${data}`);
      return await postProcessData(refContext, {
        data: data.map((c) => {
          c.__proto__ = proto;
          return c;
        }),
        model: parentTable,
        query: args,
      });
    },
  };
};
