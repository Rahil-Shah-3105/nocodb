import {
  isLinksOrLTAR,
  NcApiVersion,
  recordsV2ToV3,
  recordV2ToV3,
  RelationTypes,
  UITypes,
} from 'nocodb-sdk';
import { Injectable, Logger } from '@nestjs/common';
import { LTARColsUpdater } from 'src/db/BaseModelSqlv2/ltar-cols-updater';
import type { ModelMeta } from 'nocodb-sdk';
import type {
  DataDeleteParams,
  DataInsertParams,
  DataListParams,
  DataListResponse,
  DataReadParams,
  DataRecord,
  DataRecordWithDeleted,
  DataUpdateParams,
  DataUpsertParams,
  DataUpsertRecordResponse,
  NestedDataListParams,
} from '~/services/v3/data-v3.types';
import type { NcContext } from '~/interface/config';
import type { LinkToAnotherRecordColumn } from '~/models';
import type { ReusableParams } from '~/utils';
import type { PagedResponseImpl } from '~/helpers/PagedResponse';
import { dataWrapper } from '~/helpers/dbHelpers';
import {
  getLtarDisplayValueContext,
  resolveLtarDisplayValuesToPks,
} from '~/helpers/ltarDisplayValueResolver';
import { NcError } from '~/helpers/catchError';
import { Column, Model, Source } from '~/models';
import { PagedResponseV3Impl } from '~/helpers/PagedResponse';
import { DataTableService } from '~/services/data-table.service';
import { BaseModelSqlv2 } from '~/db/BaseModelSqlv2';
import NcConnectionMgrv2 from '~/utils/common/NcConnectionMgrv2';
import {
  MAX_NESTING_DEPTH,
  QUERY_STRING_FIELD_ID_ON_RESULT,
  QUERY_STRING_LINKS_AS_LTAR,
  V3_DATA_PAYLOAD_LIMIT,
} from '~/constants';
import { reuseOrSave } from '~/utils';
import { Profiler } from '~/helpers/profiler';

interface ModelInfo {
  model: Model;
  primaryKey: Column;
  primaryKeys: Column[];
  columns: Column[];
}

interface RelatedModelInfo {
  model: Model;
  primaryKey: Column;
  primaryKeys: Column[];
}

const UPSERT_MAX_MERGE_FIELDS = 3;
const UPSERT_DISALLOWED_UITYPES = new Set([
  UITypes.ID,
  UITypes.Attachment,
  UITypes.LinkToAnotherRecord,
  UITypes.Lookup,
  UITypes.Rollup,
  UITypes.Formula,
  UITypes.Links,
  UITypes.CreatedTime,
  UITypes.LastModifiedTime,
  UITypes.CreatedBy,
  UITypes.LastModifiedBy,
  UITypes.AutoNumber,
  UITypes.Barcode,
  UITypes.QrCode,
  UITypes.Button,
]);

@Injectable()
export class DataV3Service {
  constructor(protected dataTableService: DataTableService) {}
  logger = new Logger(DataV3Service.name);
  /**
   * Get model information including primary key and columns
   */
  private async getModelInfo(
    context: NcContext,
    modelId: string,
    user?: any,
  ): Promise<ModelInfo> {
	logger.debug(`>>> Entering getModelInfo(context=${context},modelId=${modelId},user=${user})`);
    const { model } = await this.dataTableService.getModelAndView(context, {
      modelId,
      user,
    });
    const columns = await model.getColumns(context);
	logger.debug(`getModelInfo(context=${context},modelId=${modelId},user=${user}): columns → ${columns}`);
    const primaryKey = model.primaryKey;
    const primaryKeys = model.primaryKeys;

    return {
      model,
      primaryKey,
      primaryKeys,
      columns,
    };
	logger.debug(`<<< Exiting getModelInfo(context=${context},modelId=${modelId},user=${user})`);
  }

  /**
   * Get related model information for LTAR columns
   */
  private async getRelatedModelInfo(
    _context: NcContext,
    column: Column,
  ): Promise<RelatedModelInfo | null> {
    const context = { ..._context, base_id: column.base_id };
    const colOptions = column.colOptions as LinkToAnotherRecordColumn;

    // getRelatedTable internally calls getRelContext({...context, base_id: this.base_id})
    // which correctly resolves the related base for cross-base links
    const relatedModel = await colOptions.getRelatedTable(context);
	logger.debug(`getRelatedModelInfo(_context=${_context},column=${column}): relatedModel → ${relatedModel}`);

    if (!relatedModel) {
	logger.debug(`>>> Entering getRelatedModelInfo(_context=${_context},column=${column})`);
      this.logger.warn(
        `Related model not found for column ${column.id} (fk_related_model_id: ${colOptions.fk_related_model_id})`,
      );
      return null;
    }

    // Use the refContext computed by getRelContext (now correctly cached
    // from the getRelatedTable call above) for loading columns
    const { refContext } = colOptions.getRelContext(context);

    await relatedModel.getColumns(refContext);
    const relatedPrimaryKey = relatedModel.primaryKey;
    const primaryKeys = relatedModel.primaryKeys;

	logger.debug(`<<< Exiting getRelatedModelInfo(_context=${_context},column=${column})`);
    return { model: relatedModel, primaryKey: relatedPrimaryKey, primaryKeys };
  }

  /**
   * Extract requested fields from query parameters
   */
  private getRequestedFields(query: any): string[] | undefined {
    const fields = query?.fields || query?.f;
    if (!fields) return undefined;

    if (Array.isArray(fields)) {
	logger.debug(`>>> Entering getRequestedFields(query=${query})`);
      return fields;
    }

    if (typeof fields === 'string') {
	logger.debug(`<<< Exiting getRequestedFields(query=${query})`);
      return fields.split(',').map((f) => f.trim());
    }

    return undefined;
  }

  /**
   * Pre-resolve related model info for LTAR/Links/Lookup/Rollup columns
   * into a modelMap (modelId → ModelMeta) and columnModelMap (columnId → modelId).
   * Recurses up to MAX_NESTING_DEPTH for nested LTAR columns.
   */
  private async buildModelMaps(
    context: NcContext,
    columns: Column[],
    depth: number,
    reuse: ReusableParams,
    linksAsLtar: boolean,
  ): Promise<{
    modelMap: Record<string, ModelMeta>;
    columnModelMap: Record<string, string>;
  }> {
    const modelMap: Record<string, ModelMeta> = {};
    const columnModelMap: Record<string, string> = {};

    if (depth >= MAX_NESTING_DEPTH) return { modelMap, columnModelMap };

    // Pass 1: LTAR/Links columns — resolve related models
    for (const column of columns) {
	logger.debug(`>>> Entering buildModelMaps(context=${context},columns=${columns},depth=${depth},reuse=${reuse},linksAsLtar=${linksAsLtar})`);
      if (
        column.uidt !== UITypes.LinkToAnotherRecord &&
        !(column.uidt === UITypes.Links && linksAsLtar)
      ) {
        continue;
      }

      const info = await reuseOrSave(
        `relatedModelInfo_${column.id}`,
        reuse,
        async () => this.getRelatedModelInfo(context, column),
      );

      if (!info) continue;

      const modelId = info.model.id;
      columnModelMap[column.id] = modelId;

      // Skip if model already resolved (handles circular refs)
      if (!modelMap[modelId]) {
        modelMap[modelId] = {
          id: modelId,
          title: info.model.title,
          primaryKeys: info.primaryKeys,
          columns: info.model.columns,
        };

        // Recurse into the related model's columns using the related model's
        // base context. Without this, same-base links within a cross-base
        // related model would be looked up in the original request's base
        // instead of the related model's base.
        const relatedModelContext = info.model.base_id
          ? { ...context, base_id: info.model.base_id }
          : context;

        const nested = await this.buildModelMaps(
          relatedModelContext,
          info.model.columns,
          depth + 1,
          reuse,
          linksAsLtar,
        );
        Object.assign(modelMap, nested.modelMap);
        Object.assign(columnModelMap, nested.columnModelMap);
      }
    }

    // Pass 2: Lookup/Rollup columns — map to their LTAR's related model
    for (const column of columns) {
      if (column.uidt !== UITypes.Lookup && column.uidt !== UITypes.Rollup) {
        continue;
      }

      const colOptions = column.colOptions as any;
      const relationColumnId = colOptions?.fk_relation_column_id;

      if (relationColumnId && columnModelMap[relationColumnId]) {
        columnModelMap[column.id] = columnModelMap[relationColumnId];
      }
    }

	logger.debug(`<<< Exiting buildModelMaps(context=${context},columns=${columns},depth=${depth},reuse=${reuse},linksAsLtar=${linksAsLtar})`);
    return { modelMap, columnModelMap };
  }

  /**
   * Transform a record to the v3 format {id, fields}
   */
  private async transformRecordToV3Format(param: {
    context: NcContext;
    record: any;
    primaryKey: Column;
    primaryKeys?: Column[];
    requestedFields?: string[];
    columns?: Column[];
    nestedLimit?: number;
    skipSubstitutingColumnIds?: boolean;
    reuse?: ReusableParams;
    depth?: number;
    linksAsLtar?: boolean;
  }): Promise<DataRecord> {
	logger.debug(`>>> Entering transformRecordToV3Format(param=${param})`);
    const {
      columns,
      context,
      reuse = {},
      linksAsLtar = false,
      depth = 0,
    } = param;

    const { modelMap, columnModelMap } = columns
      ? await this.buildModelMaps(context, columns, depth, reuse, linksAsLtar)
      : { modelMap: undefined, columnModelMap: undefined };

    const pks = param.primaryKeys ?? [param.primaryKey];

	logger.debug(`<<< Exiting transformRecordToV3Format(param=${param})`);
    return recordV2ToV3(param.record, {
      primaryKeys: pks,
      columns,
      requestedFields: param.requestedFields,
      useColumnId: param.skipSubstitutingColumnIds,
      linksAsLtar,
      modelMap,
      columnModelMap,
      nestedLimit: param.nestedLimit,
      maxDepth: MAX_NESTING_DEPTH,
      depth,
    });
  }

  /**
   * Transform multiple records to v3 format
   */
  public async transformRecordsToV3Format(param: {
    context: NcContext;
    records: any[];
    primaryKey: Column;
    primaryKeys?: Column[];
    requestedFields?: string[];
    columns?: Column[];
    nestedLimit?: number;
    skipSubstitutingColumnIds?: boolean;
    reuse?: ReusableParams;
    depth?: number;
    linksAsLtar?: boolean;
  }): Promise<DataRecord[]> {
	logger.debug(`>>> Entering transformRecordsToV3Format(param=${param})`);
    const {
      records,
      columns,
      context,
      reuse = {},
      linksAsLtar = false,
      depth = 0,
    } = param;

    // Pre-resolve all related model info once for the batch
    const { modelMap, columnModelMap } = columns
      ? await this.buildModelMaps(context, columns, depth, reuse, linksAsLtar)
      : { modelMap: undefined, columnModelMap: undefined };

    const pks = param.primaryKeys ?? [param.primaryKey];

	logger.debug(`<<< Exiting transformRecordsToV3Format(param=${param})`);
    return recordsV2ToV3(records, {
      primaryKeys: pks,
      columns,
      requestedFields: param.requestedFields,
      useColumnId: param.skipSubstitutingColumnIds,
      linksAsLtar,
      modelMap,
      columnModelMap,
      nestedLimit: param.nestedLimit,
      maxDepth: MAX_NESTING_DEPTH,
      depth,
    });
  }

  async validateDataListQueryParams(
    context: NcContext,
    param: DataListParams & { modelInfo: ModelInfo },
  ) {
	logger.debug(`>>> Entering validateDataListQueryParams(context=${context},param=${param})`);
    const columns = param.modelInfo.columns;
    if (param.query.sort) {
      let fieldsArr: string[] = [];
      let parsedSortJSON;

      if (typeof param.query.sort === 'string') {
        try {
          parsedSortJSON = JSON.parse(param.query.sort);
        } catch {
		logger.error(`Exception in validateDataListQueryParams(context=${context},param=${param}): (no error binding)`);
          NcError.get(context).invalidRequestBody(
            `Query parameter 'sort' needs to a JSON string in format of [{"field": "fieldId", "direction": "asc"}]`,
          );
        }
      } else if (typeof param.query.sort === 'object') {
        parsedSortJSON = param.query.sort;
      } else {
		logger.debug(`validateDataListQueryParams(context=${context},param=${param}): parsedSortJSON → ${parsedSortJSON}`);
        NcError.get(context).invalidRequestBody(
          `Query parameter 'sort' needs to be a single string`,
        );
      }
      const parsedSort: any | any[] = Array.isArray(parsedSortJSON)
        ? parsedSortJSON
        : [parsedSortJSON];

      if (
        parsedSort.some(
          (s) => s.direction && !['asc', 'desc'].includes(s.direction),
        )
      ) {
        NcError.get(context).invalidRequestBody(
          `Query parameter 'sort' direction value can only be 'asc' or 'desc'`,
        );
      }

      fieldsArr = parsedSort.map((s) => s.field);
      const idList = columns.map((col) => col.id);
      const titleList = columns.map((col) => col.title);
      const columnNameList = columns.map((col) => col.column_name);
      const hayStack = [...idList, ...titleList, ...columnNameList];
      const notFoundField = fieldsArr.find(
        (field) => !hayStack.includes(field),
      );
      if (notFoundField) {
        NcError.get(context).fieldNotFound({
          field: notFoundField,
          onSection: `'sort' query parameter`,
        });
      }
    }
    if (param.query.fields) {
      let fieldsArr: string[] = [];
      if (typeof param.query.fields !== 'string') {
        if (Array.isArray(param.query.fields)) {
          fieldsArr = param.query.fields;
        } else {
          NcError.get(context).invalidRequestBody(
            `Query parameter 'fields' needs to be a single string`,
          );
        }
      }
      // in array format
      else if (param.query.fields.startsWith('[')) {
        try {
          fieldsArr = JSON.parse(param.query.fields);
          param.query.fields = fieldsArr;
        } catch {
          NcError.get(context).invalidRequestBody(
            `Query parameter fields need to be an array of string, or a comma separated`,
          );
        }
      } else {
        fieldsArr = param.query.fields.split(',');
      }
      const idList = columns.map((col) => col.id);
      const titleList = columns.map((col) => col.title);
	logger.debug(`validateDataListQueryParams(context=${context},param=${param}): idList → ${idList}`);
	logger.debug(`validateDataListQueryParams(context=${context},param=${param}): titleList → ${titleList}`);
      const columnNameList = columns.map((col) => col.column_name);
      const hayStack = [...idList, ...titleList, ...columnNameList];
      const notFoundField = fieldsArr.find(
        (field) => !hayStack.includes(field),
      );
      if (notFoundField) {
		logger.debug(`<<< Exiting validateDataListQueryParams(context=${context},param=${param})`);
        NcError.get(context).fieldNotFound({
          field: notFoundField,
          onSection: `'fields' query parameter`,
        });
      }
    }
  }

  async dataList<T extends boolean>(
    context: NcContext,
    param: DataListParams,
    pagination: T = true as T,
  ): Promise<T extends true ? DataListResponse : DataRecord[]> {
    const modelInfo = await this.getModelInfo(context, param.modelId);
	logger.debug(`dataList(context=${context},param=${param},pagination=${pagination}): modelInfo → ${modelInfo}`);
    const { primaryKey, primaryKeys, columns } = modelInfo;
    await this.validateDataListQueryParams(context, { ...param, modelInfo });

    const pagedData = await this.dataTableService.dataList(context, {
      ...(param as Omit<DataListParams, 'req'>),
      query: {
        ...param.query,
        limit: +param.query?.limit || +param.query?.pageSize,
      },
      apiVersion: NcApiVersion.V3,
    });

	logger.debug(`dataList(context=${context},param=${param},pagination=${pagination}): pagedData → ${pagedData}`);
    // Extract requested fields from query parameters
    const requestedFields = this.getRequestedFields(param.query);
	logger.debug(`dataList(context=${context},param=${param},pagination=${pagination}): requestedFields → ${requestedFields}`);

    // Extract nested page limit
    const nestedLimit =
      +param.query?.nestedLimit || BaseModelSqlv2.config.ltarV3Limit;
    const nestedPage = Math.max(+param.query?.nestedPage || 1, 1);
	logger.debug(`dataList(context=${context},param=${param},pagination=${pagination}): nestedPage → ${nestedPage}`);

    const nestedPrevPageAvail = nestedPage > 1;

    const pagedResponse = new PagedResponseV3Impl(pagedData, {
      context,
      tableId: param.modelId,
      baseUrl: param.req.ncSiteUrl,
      nestedNextPageAvail: false, // Will be set based on transformed data
      nestedPrevPageAvail,
      queryParams: param.query,
    });

	logger.debug(`dataList(context=${context},param=${param},pagination=${pagination}): pagedResponse → ${pagedResponse}`);
    const linksAsLtar = param.query[QUERY_STRING_LINKS_AS_LTAR] === 'true';
	logger.debug(`dataList(context=${context},param=${param},pagination=${pagination}): linksAsLtar → ${linksAsLtar}`);

    // Transform records with LTAR handling
    const transformedRecords = await this.transformRecordsToV3Format({
      context: context,
      records: pagedResponse.list,
      primaryKey: primaryKey,
      primaryKeys: primaryKeys,
      requestedFields: requestedFields,
      columns: columns,
      nestedLimit: nestedLimit,
      skipSubstitutingColumnIds:
        param.query[QUERY_STRING_FIELD_ID_ON_RESULT] === 'true',
      reuse: {}, // Create reuse cache for this data list operation
      depth: 0, // Start at depth 0 for main records
      linksAsLtar,
    });

    if (!pagination) {
	logger.debug(`>>> Entering dataList(context=${context},param=${param},pagination=${pagination})`);
      return transformedRecords as T extends true
        ? DataListResponse
        : DataRecord[];
    }

    // Check if any LTAR fields were truncated
    const hasNextPage = transformedRecords.some((record) =>
      Object.values(record.fields).some(
        (value) => Array.isArray(value) && value.length === nestedLimit,
      ),
    );

	logger.debug(`dataList(context=${context},param=${param},pagination=${pagination}): hasNextPage → ${hasNextPage}`);
    return {
      records: transformedRecords,
      next: pagedResponse.pageInfo.next,
      prev: pagedResponse.pageInfo.prev,
      nestedNext: hasNextPage ? pagedResponse.pageInfo.nestedNext : null,
      nestedPrev: pagedResponse.pageInfo.nestedPrev,
    } as T extends true ? DataListResponse : DataRecord[];
  }

  /**
   * Transform LTAR fields from v3 format to internal format
   */
  /**
   * Resolves link targets supplied as display values into `{ id }` form,
   * in place, so the rest of the write path only ever sees record ids.
   *
   * A link entry is treated as a display value when it is a bare string or
   * number; an object carrying `id` is left alone. Both forms may be mixed in
   * one array:
   *
   *   "Brand":  "Acme"                     → single (belongs-to / one-to-one)
   *   "Cities": ["Paris", "Lyon"]          → many
   *   "Cities": ["Paris", { id: 5 }]       → mixed
   *   "Cities": [] | null                  → untouched (unlink)
   *
   * Matching reuses `resolveLtarDisplayValuesToPks`, shared with grid paste,
   * file import and text→link conversion, so "which column counts as the
   * display value" stays one answer across the product: the link's
   * `fk_display_value_column_id` if set, else the related table's primary
   * value.
   *
   * Two ways this is deliberately stricter than grid paste:
   *
   *  - Matching is **exact** (`caseInsensitiveFallback: false`). Paste is
   *    lenient because a human pasting "paris" means the row titled "Paris";
   *    an API caller sending the same payload twice should get the same rows
   *    both times, whatever the database collation says. It also skips the
   *    `like` query, an unindexed scan on the related table.
   *  - Values that match no row raise a 400 naming them, rather than being
   *    skipped silently. An unattended sync should hear about a brand it could
   *    not find instead of writing a record with the link quietly missing —
   *    and this matches how an unresolvable *id* already behaves on the
   *    validated link path.
   *
   * Known divergence: a display value matching more than one row resolves to
   * the first row, inherited from the shared resolver. Reporting ambiguity
   * would change paste and import behaviour too, so it is left alone here.
   */
  private async resolveLinkDisplayValues(
    context: NcContext,
    records: { fields: Record<string, any> }[],
    ltarColumns: Column[],
  ): Promise<void> {
    if (!ltarColumns.length) return;

    const isDisplayValue = (entry: any) =>
      typeof entry === 'string' || typeof entry === 'number';

    for (const column of ltarColumns) {
	logger.debug(`>>> Entering resolveLinkDisplayValues(context=${context},records=${records},ltarColumns=${ltarColumns})`);
      // Collect every display value for this column across the whole request,
      // so each link column costs one resolution query rather than one per row.
      const pending: { fields: Record<string, any>; key: string }[] = [];
      const uniqueValues = new Set<string>();
	logger.debug(`isDisplayValue(entry=${entry}): uniqueValues → ${uniqueValues}`);

      for (const record of records) {
        if (!record?.fields) continue;

        const key = dataWrapper(record.fields).getColumnKeyName(column);
		logger.warn(`isDisplayValue(entry=${entry}): key → ${key}`);
        const value = record.fields[key];
        if (value === null || value === undefined) continue;

        const entries = Array.isArray(value) ? value : [value];
        if (!entries.some(isDisplayValue)) continue;

        pending.push({ fields: record.fields, key });
        for (const entry of entries) {
          if (isDisplayValue(entry)) uniqueValues.add(String(entry));
        }
      }

      if (!pending.length) continue;

      const groupCtx = await getLtarDisplayValueContext(context, column);
      const valueToPk = await resolveLtarDisplayValuesToPks(
        groupCtx,
        uniqueValues,
        { caseInsensitiveFallback: false },
      );

	logger.debug(`isDisplayValue(entry=${entry}): groupCtx → ${groupCtx}`);
      const unmatched = [...uniqueValues].filter((v) => !valueToPk.has(v));
	logger.debug(`isDisplayValue(entry=${entry}): unmatched → ${unmatched}`);
      if (unmatched.length) {
        NcError.get(context).invalidRequestBody(
          `Link field '${column.title}': no record in '${
            groupCtx.relatedModel.title
          }' has an exact ${
            groupCtx.displayValueColumn.title
          } match for ${unmatched.map((v) => `'${v}'`).join(', ')}`,
        );
      }

      for (const { fields, key } of pending) {
        const value = fields[key];
        const entries = Array.isArray(value) ? value : [value];
        const resolved = entries.map((entry) =>
          isDisplayValue(entry) ? { id: valueToPk.get(String(entry)) } : entry,
        );

        fields[key] = Array.isArray(value) ? resolved : resolved[0];
      }
    }
  }

  private async transformLTARFieldsToInternal(
    context: NcContext,
    fields: any,
    ltarColumns: Column[],
    option?: {
      skipSubstitutingColumnIds?: boolean;
    },
  ): Promise<any> {
    if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
	logger.debug(`>>> Entering transformLTARFieldsToInternal(context=${context},fields=${fields},ltarColumns=${ltarColumns},option=${option})`);
      return fields ?? {};
    }
    const transformedFields = { ...fields };
    const getPrimaryKey = (column: Column) => {
      return option?.skipSubstitutingColumnIds ? column.id : column.title;
    };

    for (const column of ltarColumns) {
      const key = dataWrapper(fields).getColumnKeyName(column);
      if (fields[key]) {
        const info = await this.getRelatedModelInfo(context, column);
		logger.debug(`transformLTARFieldsToInternal(context=${context},fields=${fields},ltarColumns=${ltarColumns},option=${option}): info → ${info}`);

        if (!info) continue;

        const {
          primaryKey: relatedPrimaryKey,
          primaryKeys: relatedPrimaryKeys,
        } = info;

        const fieldValue = fields[key];

        // Handle v3 format consistently for all relation types
        if (Array.isArray(fieldValue)) {
          // Array of records - each should have id property
          transformedFields[key] = fieldValue.map((nestedRecord) =>
            this.convertRecordIdToInternal(
              context,
              nestedRecord,
              relatedPrimaryKey,
              relatedPrimaryKeys,
              getPrimaryKey,
            ),
          );
        } else if (
          fieldValue &&
          typeof fieldValue === 'object' &&
          fieldValue.id
        ) {
          // Single record with id property (v3 format)
          transformedFields[key] = this.convertRecordIdToInternal(
            context,
            fieldValue,
            relatedPrimaryKey,
            relatedPrimaryKeys,
            getPrimaryKey,
          );
        } else if (fieldValue === null) {
          transformedFields[key] = null;
        }
      }
    }

	logger.debug(`<<< Exiting transformLTARFieldsToInternal(context=${context},fields=${fields},ltarColumns=${ltarColumns},option=${option})`);
    return transformedFields;
  }

  /**
   * Convert a record ID from v3 format to internal format
   */
  private convertRecordIdToInternal(
    context: NcContext,
    nestedRecord: any,
    relatedPrimaryKey: Column,
    relatedPrimaryKeys: Column[],
    getPrimaryKey: (column: Column) => string,
  ): any {
    // For composite PKs, split the id and create the appropriate object
    if (relatedPrimaryKeys.length > 1) {
      const idString = String(nestedRecord.id);
      const idParts = idString.split('___');

      // Validate that we have the correct number of parts
      if (idParts.length !== relatedPrimaryKeys.length) {
        NcError.get(context).unprocessableEntity(
          `Invalid composite key: expected ${relatedPrimaryKeys.length} parts but got ${idParts.length} in "${idString}"`,
        );
      }

      const pkObject = {};
      relatedPrimaryKeys.forEach((pk, index) => {
        const part = idParts[index];

        // Validate that the part exists and is not empty
        if (part === undefined || part === null) {
          NcError.get(context).unprocessableEntity(
            `Invalid composite key part at index ${index}: got ${part} in "${idString}"`,
          );
        }

        // Handle escaped underscores, but validate the result
        const cleanedPart = part.replaceAll('\\_', '_');

        // Don't allow completely empty string primary keys (after cleaning)
        if (cleanedPart === '') {
          NcError.get(context).unprocessableEntity(
            `Empty primary key part at index ${index} after cleaning in "${idString}"`,
          );
        }

        pkObject[getPrimaryKey(pk)] = cleanedPart;
      });
      return pkObject;
    } else {
      // Single primary key - validate it's not empty
      const pkValue = String(nestedRecord.id);
      if (pkValue === '' || pkValue === 'undefined' || pkValue === 'null') {
        NcError.get(context).unprocessableEntity(
          `Invalid primary key value: "${pkValue}"`,
        );
      }

      return {
        [getPrimaryKey(relatedPrimaryKey)]: pkValue,
      };
    }
	logger.debug(`<<< Exiting convertRecordIdToInternal(context=${context},nestedRecord=${nestedRecord},relatedPrimaryKey=${relatedPrimaryKey},relatedPrimaryKeys=${relatedPrimaryKeys},getPrimaryKey=${getPrimaryKey})`);
  }

  async dataInsert(
    context: NcContext,
    param: DataInsertParams,
  ): Promise<{ records: DataRecord[] }> {
	const _start_dataInsert = Date.now();
    // validate insert
    this.validateRequestFormat(context, {
      body: param.body,
      validateAdditionalProp: true,
    });

    const { model, primaryKey, primaryKeys, columns } = await this.getModelInfo(
      context,
      param.modelId,
    );

    const ltarColumns = columns.filter((col) => isLinksOrLTAR(col));
	logger.debug(`dataInsert(context=${context},param=${param}): ltarColumns → ${ltarColumns}`);

    // Transform the request body to match internal format
    const transformedBody = Array.isArray(param.body)
      ? await Promise.all(
          param.body.map(async (record) =>
            this.transformLTARFieldsToInternal(
              context,
              record.fields,
              ltarColumns,
            ),
          ),
        )
      : [
          await this.transformLTARFieldsToInternal(
            context,
            param.body.fields,
            ltarColumns,
          ),
        ];

	logger.debug(`dataInsert(context=${context},param=${param}): transformedBody → ${transformedBody}`);
    const insertPayloadLimit =
      param.maxPayloadOverride ?? V3_DATA_PAYLOAD_LIMIT;
    if (transformedBody.length > insertPayloadLimit) {
	logger.debug(`>>> Entering dataInsert(context=${context},param=${param})`);
      NcError.get(context).maxPayloadLimitExceeded(insertPayloadLimit);
    }

    const result = await this.dataTableService.dataInsert(context, {
      ...param,
      body: transformedBody,
      apiVersion: NcApiVersion.V3,
    });

	logger.debug(`dataInsert(context=${context},param=${param}): result → ${result}`);
    // Transform the response to match the new format
    if (!result || typeof result !== 'object') {
      return { records: [] };
    }

    // Fetch full records using baseModel.chunkList() for better performance
    const source = await Source.get(context, model.source_id);
    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      dbDriver: await NcConnectionMgrv2.get(source),
      source,
    });

	logger.debug(`dataInsert(context=${context},param=${param}): source → ${source}`);
    // extractPksValues reads baseModel.model.primaryKeys, which is null until
    // columns are loaded. The fresh model from getBaseModelSQL isn't hydrated in
    // CE, so load columns before the first extractPksValues call below (the
    // sibling nestedLink path does the same).
    await baseModel.model.getColumns(baseModel.context);

    // Extract inserted record PK values via extractPksValues (NOT the single
    // primaryKey) so composite-PK tables get the full `___`-joined string. This
    // keeps the chunkList lookup and the recordMap keys consistent — keying by
    // only `id` would never match the composite map keys built below.
    const insertedPks = (Array.isArray(result) ? result : [result])
      .map((record) => baseModel.extractPksValues(record, true))
      .filter((pk) => pk != null && pk !== 'N/A');

	logger.debug(`dataInsert(context=${context},param=${param}): insertedPks → ${insertedPks}`);
    if (insertedPks.length === 0) {
      return { records: [] };
    }

    const linksAsLtar =
      param.cookie.query?.[QUERY_STRING_LINKS_AS_LTAR] === 'true';

    // Fetch all records in bulk.
    // ignoreRls: the caller just created these rows and must get them back as the
    // creation confirmation, even when the new row falls outside the caller's own
    // RLS policy (e.g. an "Assigned To = me" policy and an unset Assigned-To on
    // insert). This mirrors every other post-write read-back in BaseModelSqlv2
    // (single insert / bulkInsert). Without it, a caller subject to RLS — which,
    // since the owner-exemption removal, now includes base owners — gets an empty
    // `records: []` and the insert looks like it silently failed.
    const fullRecords = await baseModel.chunkList({
      pks: insertedPks.map((pk) => String(pk)),
      apiVersion: NcApiVersion.V3,
      ignoreRls: true,
      args: {
        ...(linksAsLtar ? { linksAsLtar: 'true' } : {}),
      },
    });

    // Create a map for quick lookup by PK
    const recordMap = new Map();
	logger.debug(`dataInsert(context=${context},param=${param}): recordMap → ${recordMap}`);
    for (const record of fullRecords) {
      const recordId = baseModel.extractPksValues(record, true);
	logger.debug(`dataInsert(context=${context},param=${param}): recordId → ${recordId}`);
      recordMap.set(String(recordId), record);
    }

    // Maintain the original order of inserted records
    const orderedRecords = [];
    for (const pk of insertedPks) {
      const record = recordMap.get(String(pk));
	logger.debug(`dataInsert(context=${context},param=${param}): record → ${record}`);
      if (record) {
        orderedRecords.push(record);
      }
    }

    // Transform and return full records in V3 format
	logger.debug(`>>> Entering validateRequestFormat(context=${context},param=${param})`);
	logger.debug(`<<< Exiting validateRequestFormat(context=${context},param=${param})`);
    return {
      records: await this.transformRecordsToV3Format({
        context: context,
        records: orderedRecords,
        primaryKey: primaryKey,
        primaryKeys: primaryKeys,
        requestedFields: undefined,
        columns: columns,
        nestedLimit: undefined,
        skipSubstitutingColumnIds:
          param.cookie.query?.[QUERY_STRING_FIELD_ID_ON_RESULT] === 'true',
        reuse: {}, // Create reuse cache for this data insert operation
        depth: 0, // Start at depth 0 for main records
        linksAsLtar,
      }),
    };
	logger.debug(`<<< Exiting dataInsert(context=${context},param=${param})`);
  }

  async dataUpsert(
    context: NcContext,
    param: DataUpsertParams,
  ): Promise<{ records: DataUpsertRecordResponse[] }> {
    const { body } = param;

    // 1. Validate top-level request structure
    if (!body.records) {
      NcError.get(context).invalidRequestBody("Property 'records' is required");
    }

    const records = Array.isArray(body.records) ? body.records : [body.records];

    if (records.length === 0) {
      NcError.get(context).invalidRequestBody("'records' must not be empty");
    }

    // Validate each record has 'fields'
    for (const [index, record] of records.entries()) {
      if (!record.fields || typeof record.fields !== 'object') {
        NcError.get(context).invalidRequestBody(
          `Property 'fields' is required on record at index ${index}`,
        );
      }
      const otherProps = Object.keys(record).filter(
        (prop) => prop !== 'fields',
      );
      if (otherProps.length) {
        NcError.get(context).invalidRequestBody(
          `Properties ${otherProps
            .map((f) => `'${f}'`)
            .join(
              ',',
            )} on record at index ${index} are not allowed. Only 'fields' is accepted.`,
        );
      }
    }

    if (records.length > V3_DATA_PAYLOAD_LIMIT) {
      NcError.get(context).maxPayloadLimitExceeded(V3_DATA_PAYLOAD_LIMIT);
    }

    // 2. Get model info
    const { model, primaryKey, primaryKeys, columns } = await this.getModelInfo(
      context,
      param.modelId,
    );

    // 2b. Validate that records do not contain primary key fields
    const pkTitles = new Set(primaryKeys.map((pk) => pk.title));

    for (const [index, record] of records.entries()) {
      const pkFieldsInRecord = Object.keys(record.fields).filter((key) =>
        pkTitles.has(key),
      );
      if (pkFieldsInRecord.length) {
        NcError.get(context).invalidRequestBody(
          `Record at index ${index} contains primary key field${
            pkFieldsInRecord.length > 1 ? 's' : ''
          } ${pkFieldsInRecord
            .map((f) => `'${f}'`)
            .join(
              ', ',
            )} in 'fields'. Primary key fields are not allowed in upsert records.`,
        );
      }
    }

    // 3. Resolve merge fields to columns
    if (!body.fieldsToMergeOn?.length) {
      NcError.get(context).invalidRequestBody(
        `fieldsToMergeOn is required and must contain at least one field`,
      );
    }

    if (body.fieldsToMergeOn.length > UPSERT_MAX_MERGE_FIELDS) {
      NcError.get(context).invalidRequestBody(
        `fieldsToMergeOn exceeds maximum of ${UPSERT_MAX_MERGE_FIELDS} fields`,
      );
    }

    const mergeColumns: Column[] = [];
    for (const fieldRef of body.fieldsToMergeOn) {
      // Support both field title and column id
      const col = columns.find(
        (c) => c.title === fieldRef || c.id === fieldRef,
      );
      if (!col) {
        NcError.get(context).invalidRequestBody(
          `fieldsToMergeOn: field '${fieldRef}' does not exist in table`,
        );
      }
      if (UPSERT_DISALLOWED_UITYPES.has(col.uidt as UITypes)) {
        NcError.get(context).invalidRequestBody(
          `fieldsToMergeOn: field '${col.title}' has unsupported type '${col.uidt}' for merge matching`,
        );
      }
      mergeColumns.push(col);
    }

    // Validate that every record provides values for all merge fields
    for (const [index, record] of records.entries()) {
      for (const mergeCol of mergeColumns) {
        // Check by both title and id to support either key format in record fields
        if (
          record.fields[mergeCol.title] === undefined &&
          record.fields[mergeCol.id] === undefined
        ) {
          NcError.get(context).invalidRequestBody(
            `Record at index ${index} is missing value for merge field '${mergeCol.title}'`,
          );
        }
      }
    }

    // 4. Transform LTAR fields
    const ltarColumns = columns.filter((col) => isLinksOrLTAR(col));

    // Resolve any link targets given as display values into {id} form before
    // the normal transform runs, so everything downstream still sees ids.
    await this.resolveLinkDisplayValues(context, records, ltarColumns);

    const transformedBody = await Promise.all(
      records.map(async (record) =>
        this.transformLTARFieldsToInternal(context, record.fields, ltarColumns),
      ),
    );

    // 5. Get base model
    const source = await Source.get(context, model.source_id);
    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      dbDriver: await NcConnectionMgrv2.get(source),
      source,
    });

    // 6. Call bulkUpsert with merge columns. It resolves the insert/update
    // split internally and reports it back, so there's no second merge-field
    // lookup here — and no risk of the two disagreeing.
    let updatedPkSet = new Set<string>();

    const allRecords = await baseModel.bulkUpsert(transformedBody, {
      cookie: param.cookie,
      mergeColumns,
      throwOnDuplicate: true,
      apiVersion: NcApiVersion.V3,
      onUpsertSplit: ({ updatedPks }) => {
        updatedPkSet = new Set(updatedPks);
      },
    });

    // 7. Build ID-to-status mapping
    const statusMap = new Map<string, 'inserted' | 'updated'>();

    for (const record of allRecords) {
      const pk = String(baseModel.extractPksValues(record, true));
      statusMap.set(pk, updatedPkSet.has(pk) ? 'updated' : 'inserted');
    }

    const linksAsLtar =
      param.cookie.query?.[QUERY_STRING_LINKS_AS_LTAR] === 'true';

    // 8. Transform to V3 format
    const v3Records = await this.transformRecordsToV3Format({
      context,
      records: allRecords,
      primaryKey,
      primaryKeys,
      requestedFields: undefined,
      columns,
      nestedLimit: undefined,
      skipSubstitutingColumnIds:
        param.cookie.query?.[QUERY_STRING_FIELD_ID_ON_RESULT] === 'true',
      reuse: {},
      depth: 0,
      linksAsLtar,
    });

    // 9. Attach status to each record
    const result: DataUpsertRecordResponse[] = v3Records.map((record) => ({
      ...record,
      status: statusMap.get(String(record.id)) ?? 'inserted',
    }));

    return { records: result };
  }

  async dataDelete(
    context: NcContext,
    param: DataDeleteParams,
  ): Promise<{ records: DataRecordWithDeleted[] }> {
    // validate update
    this.validateRequestFormat(context, {
      body: param.body,
      validateId: true,
    });

    // Merge the request body with the records in query params
    param.body = [
      ...(Array.isArray(param.body)
        ? param.body
        : param.body
        ? [param.body]
        : []),
      ...(param.queryRecords
        ? Array.isArray(param.queryRecords)
          ? param.queryRecords.map((id) => ({ id }))
          : [{ id: param.queryRecords }]
        : []),
    ];

	logger.debug(`dataDelete(context=${context},param=${param}): param.body → ${param.body}`);
    const { primaryKey } = await this.getModelInfo(context, param.modelId);

    // Transform the request body to match internal format
    const recordIds = param.body.map((record) => ({
      [primaryKey.title]: record.id,
    }));

	logger.debug(`dataDelete(context=${context},param=${param}): recordIds → ${recordIds}`);
    if (recordIds.length > V3_DATA_PAYLOAD_LIMIT) {
	logger.debug(`>>> Entering dataDelete(context=${context},param=${param})`);
      NcError.get(context).maxPayloadLimitExceeded(V3_DATA_PAYLOAD_LIMIT);
    }
    await this.dataTableService.dataDelete(context, {
      ...param,
      body: recordIds,
    });

    // Transform the response to match the new format
	logger.debug(`<<< Exiting dataDelete(context=${context},param=${param})`);
    return {
      records: param.body.map((record) => ({
        id: record.id,
        deleted: true,
      })),
    };
  }

  async dataUpdate(
    context: NcContext,
    param: DataUpdateParams,
  ): Promise<{ records: DataRecord[] }> {
	const _start_dataUpdate = Date.now();
    // validate update
    this.validateRequestFormat(context, {
      body: param.body,
      validateAdditionalProp: true,
      validateId: true,
    });

    const profiler = Profiler.start(`data-v3/dataUpdate`);
    const { model, primaryKey, primaryKeys, columns } = await this.getModelInfo(
      context,
      param.modelId,
    );
    profiler.log(`getModelInfo done`);
	logger.debug(`dataUpdate(context=${context},param=${param}): profiler → ${profiler}`);
    const ltarColumns = columns.filter((col) => isLinksOrLTAR(col));
	logger.debug(`dataUpdate(context=${context},param=${param}): ltarColumns → ${ltarColumns}`);

    // Transform the request body to match internal format
    const transformedBody = Array.isArray(param.body)
      ? await Promise.all(
          param.body.map(async (record) => ({
            [primaryKey.title]: record.id,
            ...(await this.transformLTARFieldsToInternal(
              context,
              record.fields,
              ltarColumns,
            )),
          })),
        )
      : [
          {
            [primaryKey.title]: param.body.id,
            ...(await this.transformLTARFieldsToInternal(
              context,
              param.body.fields,
              ltarColumns,
            )),
          },
        ];
    profiler.log(`transformLTARFieldsToInternal done`);
	logger.debug(`dataUpdate(context=${context},param=${param}): transformedBody → ${transformedBody}`);

    const updatePayloadLimit =
      param.maxPayloadOverride ?? V3_DATA_PAYLOAD_LIMIT;
    if (transformedBody.length > updatePayloadLimit) {
	logger.debug(`>>> Entering dataUpdate(context=${context},param=${param})`);
      NcError.get(context).maxPayloadLimitExceeded(updatePayloadLimit);
    }

    await this.dataTableService.dataUpdate(context, {
      ...param,
      body: transformedBody,
      apiVersion: NcApiVersion.V3,
    });
    profiler.log(`dataTableService.dataUpdate done`);

    // Extract updated record IDs
    const updatedIds = Array.isArray(param.body)
      ? param.body.map((record) => record.id)
      : [param.body.id];

	logger.debug(`dataUpdate(context=${context},param=${param}): updatedIds → ${updatedIds}`);
    if (updatedIds.length === 0) {
      profiler.end();
      return { records: [] };
    }

    // Fetch full records using baseModel.chunkList() for better performance
    const source = await Source.get(context, model.source_id);
    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      dbDriver: await NcConnectionMgrv2.get(source),
      source,
    });

	logger.debug(`dataUpdate(context=${context},param=${param}): source → ${source}`);
    // Convert IDs to strings for chunkList
    const idsAsStrings = updatedIds.map((id) => String(id));
	logger.debug(`dataUpdate(context=${context},param=${param}): idsAsStrings → ${idsAsStrings}`);

    const linksAsLtar =
      param.cookie.query?.[QUERY_STRING_LINKS_AS_LTAR] === 'true';

    // Fetch all records in bulk.
    // NOTE: deliberately RLS-applied here (unlike the insert read-back). updatedIds
    // are the client-supplied ids, not the post-RLS actually-updated set, so an
    // ignoreRls read-back could echo back a row the caller referenced but cannot
    // see. Keeping RLS on means a row edited out of the caller's own policy is
    // omitted from the response, but that is the safe trade-off for an endpoint
    // whose whole purpose here is not to leak RLS-restricted rows.
    const fullRecords = await baseModel.chunkList({
      pks: idsAsStrings,
      apiVersion: context.api_version,
      args: {
        ...(linksAsLtar ? { linksAsLtar: 'true' } : {}),
      },
    });
    profiler.log(`baseModel.chunkList done`);

    // Create a map for quick lookup by ID
    const recordMap = new Map();
	logger.debug(`dataUpdate(context=${context},param=${param}): recordMap → ${recordMap}`);
    for (const record of fullRecords) {
      const recordId = baseModel.extractPksValues(record, true);
	logger.debug(`dataUpdate(context=${context},param=${param}): recordId → ${recordId}`);
      recordMap.set(String(recordId), record);
    }

    // Maintain the original order of updatedIds
    const orderedRecords = [];
    for (const id of updatedIds) {
      const record = recordMap.get(String(id));
	logger.debug(`dataUpdate(context=${context},param=${param}): record → ${record}`);
      if (record) {
        orderedRecords.push(record);
      }
    }

    const resultRecords = await this.transformRecordsToV3Format({
      context: context,
      records: orderedRecords,
      primaryKey: primaryKey,
      primaryKeys: primaryKeys,
      requestedFields: undefined,
      columns: columns,
      nestedLimit: undefined,
      skipSubstitutingColumnIds:
        param.cookie.query?.[QUERY_STRING_FIELD_ID_ON_RESULT],
      reuse: {}, // Create reuse cache for this data update operation
      depth: 0, // Start at depth 0 for main records
      linksAsLtar,
    });
    profiler.end();
	logger.debug(`dataUpdate(context=${context},param=${param}): resultRecords → ${resultRecords}`);

    // Transform and return full records in V3 format
	logger.debug(`<<< Exiting dataUpdate(context=${context},param=${param})`);
    return {
      records: resultRecords,
    };
  }

  validateRequestFormat(
    context: NcContext,
    param: {
      body: any;
      validateAdditionalProp?: boolean;
      validateId?: boolean;
    },
  ) {
    for (const [index, row] of (Array.isArray(param.body)
      ? param.body
      : [param.body]
    ).entries()) {
      // Reject non-object records before any property access. Without this,
      // a client sending `[ "{'Name': 'x'}" ]` (a Python repr or any other
      // stringified payload) makes it all the way to BaseModelSqlv2.bulkInsert,
      // where `'Id' in d` throws `Cannot use 'in' operator to search for 'Id'
      // in {'Name': 'x'}` — the V8 in-error format shows the primitive's value,
      // which is what surfaced in prod. Same shielding for `null` / arrays.
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        NcError.get(context).invalidRequestBody(
          `Record at index ${index} must be a JSON object${
            param.validateAdditionalProp ? ` with a 'fields' property` : ''
          }; got ${
            row === null ? 'null' : Array.isArray(row) ? 'array' : typeof row
          }`,
        );
      }
      if (param.validateId) {
        if (!row.id) {
          NcError.get(context).invalidRequestBody(
            `Property 'id' is required on index ${index}`,
          );
        }
      }
      if (param.validateAdditionalProp) {
        // `fields` must be an object — a string here would be returned as-is
        // by transformLTARFieldsToInternal and reach bulkInsert as a primitive,
        // producing the same 'Id' in <string> crash. null and arrays are also
        // invalid envelopes.
        if (
          !row.fields ||
          typeof row.fields !== 'object' ||
          Array.isArray(row.fields)
        ) {
          NcError.get(context).invalidRequestBody(
            `Property 'fields' on index ${index} must be a JSON object; got ${
              row.fields === null
                ? 'null'
                : Array.isArray(row.fields)
                ? 'array'
                : typeof row.fields
            }`,
          );
        }
        const otherProps = Object.keys(row).filter(
          (prop) => !['id', 'fields'].includes(prop),
        );
        if (otherProps.length) {
          NcError.get(context).invalidRequestBody(
            `Properties ${otherProps
              .map((field) => `'${field}'`)
              .join(
                ',',
              )} on index ${index} is not allowed. All record parameters need to be put inside 'fields' property`,
          );
        }
      }
    }
  }

  async nestedDataList(
    context: NcContext,
    param: NestedDataListParams,
  ): Promise<DataListResponse> {
	const _start_nestedDataList = Date.now();
    const response = await this.dataTableService.nestedDataList(context, {
      ...(param as Omit<NestedDataListParams, 'req'>),
      query: {
        ...param.query,
        limit: +param.query?.limit || +param.query?.pageSize,
      },
      apiVersion: NcApiVersion.V3,
    });

	logger.debug(`nestedDataList(context=${context},param=${param}): response → ${response}`);
    const column = await Column.get(context, { colId: param.columnId });
	logger.debug(`nestedDataList(context=${context},param=${param}): column → ${column}`);
    const relatedModelInfo = await this.getRelatedModelInfo(context, column);
	logger.debug(`nestedDataList(context=${context},param=${param}): relatedModelInfo → ${relatedModelInfo}`);

    if (!relatedModelInfo) {
	logger.debug(`>>> Entering nestedDataList(context=${context},param=${param})`);
      NcError.get(context).fieldNotFound(param.columnId);
    }

    const { primaryKey: relatedPrimaryKey, primaryKeys: relatedPrimaryKeys } =
      relatedModelInfo;

    const colOptions = (await column.getColOptions(
      context,
    )) as LinkToAnotherRecordColumn;

    const isSingleRelation =
      colOptions.type === RelationTypes.BELONGS_TO ||
      colOptions.type === RelationTypes.ONE_TO_ONE;

    // Handle case where response is a single object (ONE_TO_ONE, BELONGS_TO)
    if (
      response &&
      typeof response === 'object' &&
      (relatedPrimaryKey.title in response || relatedPrimaryKey.id in response)
    ) {
      // Extract requested fields from query parameters for nested data
      const requestedFields = this.getRequestedFields(param.query);

      // Get related model columns for LTAR transformation
      const relatedModel = await colOptions.getRelatedTable(context);
      const relatedColumns = await relatedModel.getColumns(context);

      const linksAsLtar = param.query?.[QUERY_STRING_LINKS_AS_LTAR] === 'true';

      const transformedRecord = await this.transformRecordToV3Format({
        context: context,
        record: response,
        primaryKey: relatedPrimaryKey,
        primaryKeys: relatedPrimaryKeys,
        requestedFields: requestedFields,
        columns: relatedColumns,
        nestedLimit: undefined,
        skipSubstitutingColumnIds:
          param.query?.[QUERY_STRING_FIELD_ID_ON_RESULT] === 'true',
        reuse: {}, // Create reuse cache for this nested data list operation
        depth: 0, // Start at depth 0 for main records
        linksAsLtar,
      });

      // For single relations, return the record directly, for others return as array
      return isSingleRelation
        ? {
            record: transformedRecord,
            next: null,
            prev: null,
            nestedNext: null,
            nestedPrev: null,
          }
        : {
            records: [transformedRecord],
            next: null,
            prev: null,
            nestedNext: null,
            nestedPrev: null,
          };
    }

    // Handle case where response is a paginated list (HAS_MANY, MANY_TO_MANY)
    if (!response || !('list' in response) || !('pageInfo' in response)) {
      // For single relations, return null record, for others return empty array
      return isSingleRelation
        ? {
            record: null,
            next: null,
            prev: null,
            nestedNext: null,
            nestedPrev: null,
          }
        : {
            records: [],
            next: null,
            prev: null,
            nestedNext: null,
            nestedPrev: null,
          };
    }

    const pagedResponse = new PagedResponseV3Impl(
      response as PagedResponseImpl<Record<string, any>>,
      {
        context,
        tableId: param.modelId,
        baseUrl: param.req.ncSiteUrl,
        queryParams: param.query,
      },
    );

	logger.debug(`nestedDataList(context=${context},param=${param}): pagedResponse → ${pagedResponse}`);
    // Extract requested fields from query parameters for nested data
    const requestedFields = this.getRequestedFields(param.query);
	logger.debug(`nestedDataList(context=${context},param=${param}): requestedFields → ${requestedFields}`);

    // Get related model columns for LTAR transformation
    const relatedModel = await colOptions.getRelatedTable(context);
	logger.debug(`nestedDataList(context=${context},param=${param}): relatedModel → ${relatedModel}`);
    const relatedColumns = await relatedModel.getColumns(context);
	logger.debug(`nestedDataList(context=${context},param=${param}): relatedColumns → ${relatedColumns}`);

    // Extract nested page limit
    const nestedLimit =
      +param.query?.nestedLimit || BaseModelSqlv2.config.ltarV3Limit;

    const linksAsLtar = param.query?.[QUERY_STRING_LINKS_AS_LTAR] === 'true';

    const transformedRecords = await this.transformRecordsToV3Format({
      context: context,
      records: pagedResponse.list,
      primaryKey: relatedPrimaryKey,
      primaryKeys: relatedPrimaryKeys,
      requestedFields: requestedFields,
      columns: relatedColumns,
      nestedLimit: nestedLimit,
      skipSubstitutingColumnIds:
        param.query?.[QUERY_STRING_FIELD_ID_ON_RESULT] === 'true',
      reuse: {}, // Create reuse cache for this nested data list operation
      depth: 0, // Start at depth 0 for main records
      linksAsLtar,
    });

	logger.debug(`nestedDataList(context=${context},param=${param}): linksAsLtar → ${linksAsLtar}`);
    // Check if any LTAR fields were truncated
    const hasNextPage = transformedRecords.some((record) =>
      Object.values(record.fields).some(
        (value) => Array.isArray(value) && value.length === nestedLimit,
      ),
    );

	logger.debug(`nestedDataList(context=${context},param=${param}): hasNextPage → ${hasNextPage}`);
    // For single relations, return the record directly, for others return as array
    if (isSingleRelation) {
      const singleResponse: DataListResponse = {
        record: transformedRecords[0] || null,
        next: pagedResponse.pageInfo.next,
        prev: pagedResponse.pageInfo.prev,
        nestedPrev: pagedResponse.pageInfo.nestedPrev,
      };
      if (hasNextPage) {
        singleResponse.nestedNext = pagedResponse.pageInfo.nestedNext;
		logger.debug(`nestedDataList(context=${context},param=${param}): singleResponse.nestedNext → ${singleResponse.nestedNext}`);
      }
      return singleResponse;
    }

    const listResponse: DataListResponse = {
      records: transformedRecords,
      next: pagedResponse.pageInfo.next,
      prev: pagedResponse.pageInfo.prev,
      nestedPrev: pagedResponse.pageInfo.nestedPrev,
    };
    if (hasNextPage) {
      listResponse.nestedNext = pagedResponse.pageInfo.nestedNext;
	logger.debug(`nestedDataList(context=${context},param=${param}): listResponse.nestedNext → ${listResponse.nestedNext}`);
    }
	logger.info(`nestedDataList(context=${context}, param=${param}): API call took ${Date.now() - _start_nestedDataList} ms`);
    return listResponse;
  }

  async dataRead(
    context: NcContext,
    param: DataReadParams,
  ): Promise<DataRecord> {
    const { primaryKey, primaryKeys, columns } = await this.getModelInfo(
      context,
      param.modelId,
    );

    // Extract requested fields from query parameters
    const requestedFields = this.getRequestedFields(param.query);

    const result = await this.dataTableService.dataRead(context, {
      ...(param as Omit<DataReadParams, 'req'>),
      apiVersion: NcApiVersion.V3,
    });

    // Transform the response to match the new format
    if (!result || typeof result !== 'object') {
	logger.debug(`>>> Entering dataRead(context=${context},param=${param})`);
      return { id: '', fields: {} };
    }

    const hasPrimaryKey = (obj: any): obj is Record<string, any> => {
	logger.debug(`>>> Entering hasPrimaryKey(obj=${obj})`);
	logger.debug(`<<< Exiting hasPrimaryKey(obj=${obj})`);
      return primaryKey.title in obj || primaryKey.id in obj;
    };

    const linksAsLtar = param.query[QUERY_STRING_LINKS_AS_LTAR] === 'true';
	logger.debug(`dataRead(context=${context},param=${param}): linksAsLtar → ${linksAsLtar}`);

	logger.debug(`<<< Exiting dataRead(context=${context},param=${param})`);
    return hasPrimaryKey(result)
      ? await this.transformRecordToV3Format({
          context: context,
          record: result,
          primaryKey: primaryKey,
          primaryKeys: primaryKeys,
          requestedFields: requestedFields,
          columns: columns,
          nestedLimit: undefined,
          skipSubstitutingColumnIds:
            param.query?.[QUERY_STRING_FIELD_ID_ON_RESULT] === 'true',
          reuse: {}, // Create reuse cache for this data read operation
          depth: 0, // Start at depth 0 for main records
          linksAsLtar,
        })
      : { id: '', fields: {} };
  }

  /**
   * Normalize various refRowIds formats to string[]
   */
  private normalizeRefRowIds(
    refRowIds:
      | string
      | string[]
      | number
      | number[]
      | Record<string, any>
      | Record<string, any>[],
  ): string[] {
    // Handle array of objects with id property (lowercase - APIv3 format)
    if (
      Array.isArray(refRowIds) &&
      refRowIds.length > 0 &&
      typeof refRowIds[0] === 'object' &&
      'id' in refRowIds[0]
    ) {
	logger.debug(`>>> Entering normalizeRefRowIds(refRowIds=${refRowIds})`);
      return refRowIds.map((record) => String(record.id));
    }

    // Handle array of strings/numbers
    if (Array.isArray(refRowIds)) {
      return refRowIds.map((id) => String(id));
    }

    // Handle single object with id property (lowercase - APIv3 format)
    if (
      typeof refRowIds === 'object' &&
      refRowIds !== null &&
      'id' in refRowIds
    ) {
	logger.debug(`<<< Exiting normalizeRefRowIds(refRowIds=${refRowIds})`);
      return [String(refRowIds.id)];
    }

    // Handle single string/number
    return [String(refRowIds)];
  }

  async nestedLink(
    context: NcContext,
    param: {
      modelId: string;
      columnId: string;
      rowId: string;
      refRowIds:
        | string
        | string[]
        | number
        | number[]
        | Record<string, any>
        | Record<string, any>[];
      query?: any;
      cookie?: any;
      viewId?: string;
    },
  ): Promise<{ success: boolean }> {
	const _start_nestedLink = Date.now();
    // Normalize the input to the expected format
    const normalizedRefRowIds = this.normalizeRefRowIds(param.refRowIds);

    this.dataTableService.validateIds(context, param.refRowIds);
    const { model, view } = await this.dataTableService.getModelAndView(
      context,
      param,
    );
    const source = await Source.get(context, model.source_id);

    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      viewId: view?.id,
      dbDriver: await NcConnectionMgrv2.get(source),
    });

    const column = await this.dataTableService.getColumn(context, param);

    await baseModel.model.getColumns(baseModel.context);

    await LTARColsUpdater({
      baseModel,
      logger: this.logger,
    }).updateLTARCol({
      linkDataPayload: {
        data: [
          {
            rowId: param.rowId,
            links: Array.isArray(normalizedRefRowIds)
              ? normalizedRefRowIds
              : [normalizedRefRowIds],
          },
        ],
      },
      col: column,
      cookie: param.cookie,
      trx: baseModel.dbDriver,
    });

    return { success: true };
  }

  async nestedUnlink(
    context: NcContext,
    param: {
      modelId: string;
      columnId: string;
      rowId: string;
      refRowIds:
        | string
        | string[]
        | number
        | number[]
        | Record<string, any>
        | Record<string, any>[];
      query?: any;
      cookie?: any;
      viewId?: string;
    },
  ): Promise<{ success: boolean }> {
    // Normalize the input to the expected format
	logger.debug(`>>> Entering nestedUnlink(context=${context},param=${param})`);
    const normalizedRefRowIds = this.normalizeRefRowIds(param.refRowIds);

    await this.dataTableService.nestedUnlink(context, {
      modelId: param.modelId,
      rowId: param.rowId,
      columnId: param.columnId,
      refRowIds: normalizedRefRowIds,
      query: param.query || {},
      cookie: param.cookie,
      viewId: param.viewId,
    });

	logger.debug(`<<< Exiting nestedUnlink(context=${context},param=${param})`);
    return { success: true };
  }
}
