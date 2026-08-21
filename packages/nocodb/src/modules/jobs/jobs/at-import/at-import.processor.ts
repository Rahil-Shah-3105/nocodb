import moment from 'moment';
import {
  AuditV1OperationTypes,
  generateUniqueCopyName,
  OperationSource,
  SqlUiFactory,
  UITypes,
} from 'nocodb-sdk';
import hash from 'object-hash';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import tinycolor from 'tinycolor2';
import { isLinksOrLTAR } from 'nocodb-sdk';
import debug from 'debug';
import { Injectable, Logger } from '@nestjs/common';
import PQueue from 'p-queue';
import { JobsLogService } from '../jobs-log.service';
import FetchAT from './helpers/fetchAT';
import { importData } from './helpers/readAndProcessData';
import EntityMap from './helpers/EntityMap';
import { ATImportEngine } from './engine';
import type {
  AirtableImportFailPayload,
  AirtableImportPayload,
  NcRequest,
} from 'nocodb-sdk';
import type { Job } from 'bull';
import type { UserType } from 'nocodb-sdk';
import type { AtImportJobData } from '~/interface/Jobs';
import {
  extractNonSystemProps,
  generateAuditV1Payload,
  transformToSnakeCase,
} from '~/utils';
import { type Base, Model, Source } from '~/models';
import { sanitizeColumnName } from '~/helpers';
import { AttachmentsService } from '~/services/attachments.service';
import { ColumnsService } from '~/services/columns.service';
import { BulkDataAliasService } from '~/services/bulk-data-alias.service';
import { FiltersService } from '~/services/filters.service';
import { FormColumnsService } from '~/services/form-columns.service';
import { GalleriesService } from '~/services/galleries.service';
import { GridsService } from '~/services/grids.service';
import { BaseUsersService } from '~/services/base-users/base-users.service';
import { BasesService } from '~/services/bases.service';
import { SortsService } from '~/services/sorts.service';
import { TablesService } from '~/services/tables.service';
import { ViewColumnsService } from '~/services/view-columns.service';
import { ViewsService } from '~/services/views.service';
import { FormsService } from '~/services/forms.service';
import { GridColumnsService } from '~/services/grid-columns.service';
import { TelemetryService } from '~/services/telemetry.service';
import NcConnectionMgrv2 from '~/utils/common/NcConnectionMgrv2';
import Noco from '~/Noco';
import { MetaTable } from '~/utils/globals';
import { Audit } from '~/models';

const logger = new Logger('at-import');

dayjs.extend(utc);

const selectColors = {
  // normal
  blue: '#cfdfff',
  cyan: '#d0f0fd',
  teal: '#c2f5e9',
  green: '#d1f7c4',
  orange: '#fee2d5',
  yellow: '#ffeab6',
  red: '#ffdce5',
  pink: '#ffdaf6',
  purple: '#ede2fe',
  gray: '#eee',
  // medium
  blueMedium: '#9cc7ff',
  cyanMedium: '#77d1f3',
  tealMedium: '#72ddc3',
  greenMedium: '#93e088',
  orangeMedium: '#ffa981',
  yellowMedium: '#ffd66e',
  redMedium: '#ff9eb7',
  pinkMedium: '#f99de2',
  purpleMedium: '#cdb0ff',
  grayMedium: '#ccc',
  // dark
  blueDark: '#2d7ff9',
  cyanDark: '#18bfff',
  tealDark: '#20d9d2',
  greenDark: '#20c933',
  orangeDark: '#ff6f2c',
  yellowDark: '#fcb400',
  redDark: '#f82b60',
  pinkDark: '#ff08c2',
  purpleDark: '#8b46ff',
  grayDark: '#666',
  // darker
  blueDarker: '#2750ae',
  cyanDarker: '#0b76b7',
  tealDarker: '#06a09b',
  greenDarker: '#338a17',
  orangeDarker: '#d74d26',
  yellowDarker: '#b87503',
  redDarker: '#ba1e45',
  pinkDarker: '#b2158b',
  purpleDarker: '#6b1cb0',
  grayDarker: '#444',
};

@Injectable()
export class AtImportProcessor {
  private readonly debugLog = debug('nc:jobs:at-import');
  private attachmentQueue = new PQueue({ concurrency: 1 });

  constructor(
    private readonly tablesService: TablesService,
    private readonly viewsService: ViewsService,
    private readonly basesService: BasesService,
    private readonly attachmentsService: AttachmentsService,
    private readonly columnsService: ColumnsService,
    private readonly filtersService: FiltersService,
    private readonly formColumnsService: FormColumnsService,
    private readonly formsService: FormsService,
    private readonly galleriesService: GalleriesService,
    private readonly gridsService: GridsService,
    private readonly baseUsersService: BaseUsersService,
    private readonly viewColumnsService: ViewColumnsService,
    private readonly sortsService: SortsService,
    private readonly bulkDataAliasService: BulkDataAliasService,
    private readonly jobsLogService: JobsLogService,
    private readonly gridColumnService: GridColumnsService,
    private readonly telemetryService: TelemetryService,
  ) {}

  async job(job: Job<AtImportJobData>) {
	logger.debug(`>>> Entering job(job=${job})`);
    this.debugLog(`job started for ${job.id}`);

    const context = job.data.context;

    const syncDB = job.data;

    const parentAuditId = await Noco.ncAudit.genNanoid(MetaTable.AUDIT);
	logger.debug(`job(job=${job}): parentAuditId → ${parentAuditId}`);
    const req = {
      user: {
        id: syncDB.user.id,
        email: syncDB.user.email,
      },
      clientIp: syncDB.clientIp,
      ncSourceId: syncDB.sourceId,
      ncBaseId: syncDB.baseId,
      ncParentAuditId: parentAuditId,
    } as NcRequest;

    if (Noco.isEE()) {
      await Audit.insert(
        await generateAuditV1Payload<AirtableImportPayload>(
          AuditV1OperationTypes.AIRTABLE_IMPORT,
          {
            context,
            details: {
              airtable_sync_id: syncDB.syncId,
              ...transformToSnakeCase(extractNonSystemProps(syncDB.options)),
            },
            req,
            id: parentAuditId,
          },
        ),
      );
    }

    const sMapEM = new EntityMap('aTblId', 'ncId', 'ncName', 'ncParent');
	logger.debug(`job(job=${job}): sMapEM → ${sMapEM}`);
    await sMapEM.init();
    const userRole = syncDB.user.roles
      .split(',')
      .reduce((rolesObj, role) => ({ [role]: true, ...rolesObj }));

	logger.debug(`<<< Exiting job(job=${job})`);
    const sMap = {
      // static mapping records between aTblId && ncId
      async addToMappingTbl(aTblId, ncId, ncName, ncParent?) {
		logger.debug(`>>> Entering addToMappingTbl(aTblId=${aTblId},ncId=${ncId},ncName=${ncName},ncParent=${ncParent})`);
        await sMapEM.addRow({ aTblId, ncId, ncName, ncParent });
		logger.debug(`<<< Exiting addToMappingTbl(aTblId=${aTblId},ncId=${ncId},ncName=${ncName},ncParent=${ncParent})`);
      },

      // get NcID from airtable ID
      async getNcIdFromAtId(aId) {
		logger.debug(`>>> Entering getNcIdFromAtId(aId=${aId})`);
		logger.debug(`<<< Exiting getNcIdFromAtId(aId=${aId})`);
        return (await sMapEM.getRow('aTblId', aId, ['ncId']))?.ncId;
      },

      // get nc Parent from airtable ID
      async getNcParentFromAtId(aId) {
		logger.debug(`>>> Entering getNcParentFromAtId(aId=${aId})`);
		logger.debug(`<<< Exiting getNcParentFromAtId(aId=${aId})`);
        return (await sMapEM.getRow('aTblId', aId, ['ncParent']))?.ncParent;
      },

      // get nc-title from airtable ID
      async getNcNameFromAtId(aId) {
		logger.debug(`>>> Entering getNcNameFromAtId(aId=${aId})`);
		logger.debug(`<<< Exiting getNcNameFromAtId(aId=${aId})`);
        return (await sMapEM.getRow('aTblId', aId, ['ncName']))?.ncName;
      },
    };

    const logBasic = (log) => {
	logger.debug(`>>> Entering logBasic(log=${log})`);
      this.jobsLogService.sendLog(job, { message: log });
      this.debugLog(log);
	logger.debug(`<<< Exiting logBasic(log=${log})`);
    };

    const logWarning = (log) => {
	logger.debug(`>>> Entering logWarning(log=${log})`);
      this.jobsLogService.sendLog(job, { message: `WARNING: ${log}` });
      this.debugLog(log);
	logger.debug(`<<< Exiting logWarning(log=${log})`);
    };

    const logDetailed = (log) => {
	logger.debug(`>>> Entering logDetailed(log=${log})`);
      if (debugMode) this.jobsLogService.sendLog(job, { message: log });
      this.debugLog(log);
	logger.debug(`<<< Exiting logDetailed(log=${log})`);
    };

    const perfStats = [];

    const recordPerfStart = () => {
	logger.debug('>>> Entering recordPerfStart()');
      if (!debugMode) return 0;
	logger.debug('<<< Exiting recordPerfStart()');
      return Date.now();
    };

    const recordPerfStats = (start, event) => {
      if (!debugMode) return;
      const duration = Date.now() - start;
      perfStats.push({ d: duration, e: event });
    };

    let atBase, atBaseId;
    const start = Date.now();
    const enableErrorLogs = false;
    const generate_migrationStats = true;
    const debugMode = false;
    let g_aTblSchema = [];
    let ncCreatedProjectSchema: Partial<Base> = {};
    const ncLinkMappingTable: any[] = [];
    const nestedLookupTbl: any[] = [];
    const nestedRollupTbl: any[] = [];
    const ncSysFields = { id: 'ncRecordId', hash: 'ncRecordHash' };
    const storeLinks = false;
    const ncLinkDataStore: any = {};
    const insertedAssocRef: any = {};

    const atNcAliasRef: {
      [ncTableId: string]: {
        [ncTitle: string]: string;
      };
    } = {};

    const atFieldAliasToNcFieldAlias = {};

    const addFieldAlias = (ncTableTitle, atFieldAlias, ncFieldAlias) => {
	logger.debug(`>>> Entering addFieldAlias(ncTableTitle=${ncTableTitle},atFieldAlias=${atFieldAlias},ncFieldAlias=${ncFieldAlias})`);
      if (!atFieldAliasToNcFieldAlias[ncTableTitle]) {
        atFieldAliasToNcFieldAlias[ncTableTitle] = {};
      }
      atFieldAliasToNcFieldAlias[ncTableTitle][atFieldAlias] = ncFieldAlias;
	logger.debug(`<<< Exiting addFieldAlias(ncTableTitle=${ncTableTitle},atFieldAlias=${atFieldAlias},ncFieldAlias=${ncFieldAlias})`);
    };
    const uniqueTableNameGen = getUniqueNameGenerator('sheet');

    const getNcFieldAlias = (ncTableTitle, atFieldAlias) => {
	logger.debug(`>>> Entering getNcFieldAlias(ncTableTitle=${ncTableTitle},atFieldAlias=${atFieldAlias})`);
	logger.debug(`<<< Exiting getNcFieldAlias(ncTableTitle=${ncTableTitle},atFieldAlias=${atFieldAlias})`);
      return atFieldAliasToNcFieldAlias[ncTableTitle][atFieldAlias];
    };

    // Track existing table names (populate at start with existing tables)
    const existingTableTitles: string[] = [];

    // Track view names per table (key: tableId, value: array of view names)
    const viewNamesByTable = new Map<string, string[]>();

    // Helper to get or initialize view names array for a table
    const getViewNames = (tableId: string): string[] => {
	logger.debug(`>>> Entering getViewNames(tableId=${tableId})`);
      if (!viewNamesByTable.has(tableId)) {
        viewNamesByTable.set(tableId, []);
      }
	logger.debug(`<<< Exiting getViewNames(tableId=${tableId})`);
      return viewNamesByTable.get(tableId)!;
    };

    // run time counter (statistics)
    const rtc = {
      sort: 0,
      filter: 0,
      view: {
        total: 0,
        grid: 0,
        gallery: 0,
        form: 0,
      },
      fetchAt: {
        count: 0,
        time: 0,
      },
      migrationSkipLog: {
        count: 0,
        log: [],
      },
      data: {
        records: 0,
        nestedLinks: 0,
      },
    };

    const updateMigrationSkipLog = (tbl, col, type, reason?) => {
      rtc.migrationSkipLog.count++;
      rtc.migrationSkipLog.log.push(
        `tn[${tbl}] cn[${col}] type[${type}] :: ${reason}`,
      );
      logWarning(
        `Skipped${tbl ? ` ${tbl} :: ` : ``}${col ? `${col}` : ``}${
          type ? ` (${type})` : ``
        } :: ${reason}`,
      );
	logger.debug(`<<< Exiting updateMigrationSkipLog(tbl=${tbl},col=${col},type=${type},reason=${reason})`);
    };

    // mapping table
    //

    const getAirtableSchema = async (sDB) => {
	logger.debug(`>>> Entering getAirtableSchema(sDB=${sDB})`);
      const start = Date.now();
      if (!sDB.shareId)
        throw {
          message:
            'Invalid Shared Base ID :: Ensure www.airtable.com/<SharedBaseID> is accessible. Refer https://dub.sh/import-airtable-to-nocodb for details',
        };

      if (sDB.shareId.startsWith('exp')) {
        const template = await FetchAT.readTemplate(sDB.shareId);
		logger.debug(`getAirtableSchema(sDB=${sDB}): template → ${template}`);
        await FetchAT.initialize(template.template.exploreApplication.shareId);
      } else {
        await FetchAT.initialize(sDB.shareId, sDB.appId);
      }
      const ft = await FetchAT.read();
	logger.debug(`getAirtableSchema(sDB=${sDB}): ft → ${ft}`);
      const duration = Date.now() - start;
	logger.debug(`getAirtableSchema(sDB=${sDB}): duration → ${duration}`);
      rtc.fetchAt.count++;
      rtc.fetchAt.time += duration;

      if (!ft.baseId) {
        throw {
          message:
            'Invalid Shared Base ID :: Ensure www.airtable.com/<SharedBaseID> is accessible. Refer https://dub.sh/import-airtable-to-nocodb for details',
        };
      }

      const file = ft.schema;
      atBaseId = ft.baseId;
      atBase = ATImportEngine.get().atBase({
        apiKey: sDB.apiKey,
        baseId: atBaseId,
      });
      // store copy of airtable schema globally
      g_aTblSchema = file.tableSchemas;

	logger.debug(`<<< Exiting getAirtableSchema(sDB=${sDB})`);
      return file;
    };

    const getViewData = async (viewId) => {
	logger.debug(`>>> Entering getViewData(viewId=${viewId})`);
      const start = Date.now();
      const ft = await FetchAT.readView(viewId);
	logger.debug(`getViewData(viewId=${viewId}): ft → ${ft}`);
      const duration = Date.now() - start;
	logger.debug(`getViewData(viewId=${viewId}): duration → ${duration}`);
      rtc.fetchAt.count++;
      rtc.fetchAt.time += duration;

	logger.debug(`<<< Exiting getViewData(viewId=${viewId})`);
      return ft.view;
    };

    const getRootDbType = () => {
	logger.debug('>>> Entering getRootDbType()');
	logger.debug('<<< Exiting getRootDbType()');
      return ncCreatedProjectSchema?.sources.find(
        (el) => el.id === syncDB.sourceId,
      )?.type;
    };

    // base mapping table
    const aTblNcTypeMap = {
      foreignKey: UITypes.LinkToAnotherRecord,
      text: UITypes.SingleLineText,
      multilineText: UITypes.LongText,
      richText: UITypes.LongText,
      multipleAttachment: UITypes.Attachment,
      checkbox: UITypes.Checkbox,
      multiSelect: UITypes.MultiSelect,
      select: UITypes.SingleSelect,
      collaborator: UITypes.Collaborator,
      multiCollaborator: UITypes.Collaborator,
      date: UITypes.Date,
      phone: UITypes.PhoneNumber,
      number: UITypes.Decimal,
      rating: UITypes.Rating,
      formula: UITypes.Formula,
      rollup: UITypes.Rollup,
      count: UITypes.Rollup,
      lookup: UITypes.Lookup,
      autoNumber: UITypes.Decimal,
      barcode: UITypes.SingleLineText,
      button: UITypes.Button,
    };

    //-----------------------------------------------------------------------------
    // aTbl helper routines
    //

    const nc_getSanitizedColumnName = (name, table_name) => {
      const uniqueColNameGen = getUniqueNameGenerator('column', table_name);
      const uniqueFieldNameGen = getUniqueNameGenerator('field', table_name);

      // truncate to 50 chars if character if exceeds above 50
      const col_name = sanitizeColumnName(name, getRootDbType())?.slice(0, 50);
	logger.debug(`nc_getSanitizedColumnName(name=${name},table_name=${table_name}): col_name → ${col_name}`);

      // for knex, replace . with _
      const col_alias = name.trim().replace(/\./g, '_');

	logger.debug(`<<< Exiting nc_getSanitizedColumnName(name=${name},table_name=${table_name})`);
      return {
        title: uniqueFieldNameGen(col_alias),
        column_name: uniqueColNameGen(col_name),
      };
    };

    const ncSchema = {
      tables: [],
      tablesById: {},
    };

    // aTbl: retrieve column name from column ID
    //
    const aTbl_getColumnName = (colId): any => {
	logger.debug(`>>> Entering aTbl_getColumnName(colId=${colId})`);
      for (let i = 0; i < g_aTblSchema.length; i++) {
        const sheetObj = g_aTblSchema[i];
        const column = sheetObj.columns.find((col) => col.id === colId);
		logger.debug(`aTbl_getColumnName(colId=${colId}): column → ${column}`);
        if (column !== undefined)
          return {
            tn: sheetObj.name,
            cn: column.name,
          };
      }
    };

    // retrieve nc column schema from using aTbl field ID as reference
    //
    const nc_getColumnSchema = async (aTblFieldId) => {
	logger.debug(`>>> Entering nc_getColumnSchema(aTblFieldId=${aTblFieldId})`);
      const ncTblId = await sMap.getNcParentFromAtId(aTblFieldId);
      const ncColId = await sMap.getNcIdFromAtId(aTblFieldId);
	logger.debug(`nc_getColumnSchema(aTblFieldId=${aTblFieldId}): ncTblId → ${ncTblId}`);
	logger.debug(`nc_getColumnSchema(aTblFieldId=${aTblFieldId}): ncColId → ${ncColId}`);

      // not migrated column, skip
      if (!ncColId || !ncTblId) return 0;

	logger.debug(`<<< Exiting nc_getColumnSchema(aTblFieldId=${aTblFieldId})`);
      return ncSchema.tablesById[ncTblId].columns.find((x) => x.id === ncColId);
    };

    // retrieve nc table schema using table name
    // optimize: create a look-up table & re-use information
    //
    const nc_getTableSchema = async (tableName) => {
	logger.debug(`>>> Entering nc_getTableSchema(tableName=${tableName})`);
	logger.debug(`<<< Exiting nc_getTableSchema(tableName=${tableName})`);
      return ncSchema.tables.find((x) => x.title === tableName);
    };

    // map UIDT
    //
    const getNocoType = (col) => {
	logger.debug(`>>> Entering getNocoType(col=${col})`);
      // start with default map
      let ncType = aTblNcTypeMap[col.type];
	logger.debug(`getNocoType(col=${col}): ncType → ${ncType}`);

      // types email & url are marked as text
      // types currency & percent, duration are marked as number
      // types CreatedTime & modifiedTime are marked as formula

      switch (col.type) {
        case 'text':
          if (col.typeOptions?.validatorName === 'email')
            ncType = UITypes.Email;
          else if (col.typeOptions?.validatorName === 'url')
            ncType = UITypes.URL;
          break;

        case 'number':
          // kludge: currency validation error with decimal places
          if (col.typeOptions?.format === 'percentV2') ncType = UITypes.Percent;
          else if (col.typeOptions?.format === 'duration')
            ncType = UITypes.Duration;
          else if (col.typeOptions?.format === 'currency')
            ncType = UITypes.Currency;
          else if (col.typeOptions?.precision > 0) ncType = UITypes.Decimal;
          break;

        case 'formula':
          if (col.typeOptions?.formulaTextParsed === 'CREATED_TIME()')
            ncType = UITypes.DateTime;
          else if (
            col.typeOptions?.formulaTextParsed === 'LAST_MODIFIED_TIME()'
          )
            ncType = UITypes.DateTime;
          break;

        case 'computation':
          if (col.typeOptions?.resultType === 'collaborator')
            ncType = UITypes.Collaborator;
          break;

        case 'date':
          if (col.typeOptions?.isDateTime) ncType = UITypes.DateTime;
          break;
      }

	logger.debug(`<<< Exiting getNocoType(col=${col})`);
      return ncType;
    };

    // retrieve additional options associated with selected data types
    //
    const getNocoTypeOptions = async (col: any): Promise<any> => {
	logger.debug(`>>> Entering getNocoTypeOptions(col=${col})`);
      switch (col.type) {
        case 'select':
        case 'multiSelect': {
          // prepare options list in CSV format
          // note: NC doesn't allow comma's in options
          //
          const options = [];
          let order = 1;
          for (const [, value] of Object.entries(col.typeOptions.choices)) {
            // max length of option is 255 chars
            // truncate to 255 chars if character if exceeds above 255
            (value as any).name = (value as any).name?.slice(0, 255).trim();

            // replace commas with dot for multiselect
            if (col.type === 'multiSelect') {
              (value as any).name = (value as any).name.replace(/,/g, '.');
            }
            // we don't allow empty records, placeholder instead
            if ((value as any).name === '') {
              (value as any).name = 'nc_empty';
            }
            // skip duplicates (we don't allow them)
            if (options.find((el) => el.title === (value as any).name)) {
              logWarning(
                `Duplicate select option found: ${col.name} :: ${
                  (value as any).name
                }`,
              );
              continue;
            }
            options.push({
              order: order++,
              title: (value as any).name,
              color: selectColors[(value as any).color]
                ? selectColors[(value as any).color]
                : tinycolor.random().toHexString(),
            });

            await sMap.addToMappingTbl(
              (value as any).id,
              undefined,
              (value as any).name,
            );
          }
          return { type: col.type, data: options };
        }
        default:
		logger.debug(`<<< Exiting getNocoTypeOptions(col=${col})`);
          return { type: undefined };
      }
    };

    // convert to Nc schema (basic, excluding relations)
    //
    const tablesPrepare = async (tblSchema: any[]) => {
	logger.debug(`>>> Entering tablesPrepare(tblSchema=${tblSchema})`);
      const tables: any[] = [];

      for (let i = 0; i < tblSchema.length; ++i) {
        const table: any = {};

        if (syncDB.options.syncViews) {
          rtc.view.total += tblSchema[i].views.reduce(
            (acc, cur) =>
              ['grid', 'form', 'gallery'].includes(cur.type) ? ++acc : acc,
            0,
          );
        } else {
          rtc.view.total = tblSchema.length;
        }

        // set tblSchema[i].name to not be duplicated with existing tables
        tblSchema[i].name = generateUniqueCopyName(
          tblSchema[i].name,
          existingTableTitles,
          { prefix: null, separator: '_', counterFormat: '{counter}' },
        );
        // Enable to use aTbl identifiers as is: table.id = tblSchema[i].id;
        table.title = tblSchema[i].name;
        // Track this table name for subsequent imports in this session
        existingTableTitles.push(table.title);

        let sanitizedName = sanitizeColumnName(
          tblSchema[i].name,
          getRootDbType(),
        );

		logger.debug(`tablesPrepare(tblSchema=${tblSchema}): sanitizedName → ${sanitizedName}`);
        // truncate to 47 chars to leave room for _XX suffix (e.g., _2, _10)
        sanitizedName = sanitizedName?.slice(0, 47);

        // check for duplicate and populate a unique name if already exist
        table.table_name = uniqueTableNameGen(sanitizedName);

        // add description to table
        if (tblSchema[i].description) {
          table.description = tblSchema[i].description;
        }

        table.columns = [];

        const source = await Source.get(context, syncDB.sourceId);
		const _startApi_tablesPrepare = Date.now();
		logger.info(`tablesPrepare(tblSchema=${tblSchema}): API call took ${Date.now() - _startApi_tablesPrepare} ms`);
		logger.debug(`tablesPrepare(tblSchema=${tblSchema}): source → ${source}`);

        const sqlUi = SqlUiFactory.create({ client: source.type });

		logger.debug(`tablesPrepare(tblSchema=${tblSchema}): sqlUi → ${sqlUi}`);
        const sysColumns = [
          ...sqlUi.getNewTableColumns().filter((c) => c.column_name === 'id'),
          {
            title: ncSysFields.id,
            column_name: ncSysFields.id,
            uidt: UITypes.SingleLineText,
            system: true,
          },
          {
            title: ncSysFields.hash,
            column_name: ncSysFields.hash,
            uidt: UITypes.SingleLineText,
            system: true,
          },
        ];

        table.columns.push(...sysColumns);

        for (const sysCol of sysColumns) {
          // call to avoid clash with system columns
          nc_getSanitizedColumnName(sysCol.title, table.table_name);
          addFieldAlias(table.title, sysCol.title, sysCol.title);
        }

        for (let j = 0; j < tblSchema[i].columns.length; j++) {
          const col = tblSchema[i].columns[j];

          // skip link, lookup, rollup fields in this iteration
          if (['foreignKey', 'lookup', 'rollup', 'count'].includes(col.type)) {
            continue;
          }

          // base column schema
          const ncName: any = nc_getSanitizedColumnName(
            col.name,
            table.table_name,
          );

          addFieldAlias(table.title, col.name, ncName.title);

          const ncCol: any = {
            // Enable to use aTbl identifiers as is: id: col.id,
            title: ncName.title,
            column_name: ncName.column_name,
            uidt: getNocoType(col),
          };

          // Add description to column
          if (col?.description) {
            ncCol.description = col.description;
			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): ncCol.description → ${ncCol.description}`);
          }

          // not supported datatype: pure formula field
          // allow formula based computed fields (created time/ modified time to go through)
          if (ncCol.uidt === UITypes.Formula) {
            if (!syncDB.options.syncFormula) {
              updateMigrationSkipLog(
                tblSchema[i].name,
                ncName.title,
                col.type,
                'column type not supported yet',
              );
              continue;
            } else {
              ncCol.formula = '""';
			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): ncCol.formula → ${ncCol.formula}`);
              ncCol.formula_raw = '""';
			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): ncCol.formula_raw → ${ncCol.formula_raw}`);

              let formulaTextParsed = col.typeOptions?.formulaTextParsed || '';
			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): formulaTextParsed → ${formulaTextParsed}`);
              // Replace any column_*_fldId pattern with the corresponding column title
              formulaTextParsed = formulaTextParsed.replace(
                /{column_[^{}]*?_(fld[a-zA-Z0-9]+)}/g,
                (match, fldId) => {
                  const colSchema = aTbl_getColumnName(fldId);
                  return colSchema ? `{${colSchema.cn}}` : match;
                },
              );
              formulaTextParsed = formulaTextParsed.replace(
                /column_[^{}]*?_(fld[a-zA-Z0-9]+)/g,
                (match, fldId) => {
                  const colSchema = aTbl_getColumnName(fldId);
                  return colSchema ? `{${colSchema.cn}}` : match;
                },
              );
              ncCol.description = formulaTextParsed;
            }
          }

          // not supported datatype: pure button field
          // allow button based fields
          if (ncCol.uidt === UITypes.Button) {
            updateMigrationSkipLog(
              tblSchema[i].name,
              ncName.title,
              col.type,
              'column type not supported yet',
            );
            continue;
          }

          // change from default 'tinytext' as airtable allows more than 255 characters
          // for single line text column type
          if (col.type === 'text') ncCol.dt = 'text';

          // #fix-2363-decimal-out-of-range
          if (['sqlite3', 'mysql2'].includes(getRootDbType())) {
            if (ncCol.uidt === UITypes.Decimal) {
              ncCol.dt = 'double';
			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): ncCol.dt → ${ncCol.dt}`);
			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): ncCol.dtxs → ${ncCol.dtxs}`);
              ncCol.dtxp = 22;
			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): ncCol.dtxp → ${ncCol.dtxp}`);
              ncCol.dtxs = '2';
            }
          }

          // additional column parameters when applicable
          const colOptions = await getNocoTypeOptions(col);

          switch (colOptions.type) {
            case 'select':
            case 'multiSelect':
              ncCol.colOptions = {
                options: [...colOptions.data],
              };

			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): colOptions → ${colOptions}`);
			logger.debug(`tablesPrepare(tblSchema=${tblSchema}): ncCol.colOptions → ${ncCol.colOptions}`);
              if (['mysql', 'mysql2'].includes(getRootDbType())) {
                // if options are empty, configure '' as an option
                ncCol.dtxp =
                  colOptions.data
                    .map((el) => `'${el.title.replace(/'/gi, "''")}'`)
                    .join(',') || "''";
              }

              break;
            case undefined:
              break;
          }
          table.columns.push(ncCol);
        }

        tables.push(table);
      }
	logger.debug(`<<< Exiting tablesPrepare(tblSchema=${tblSchema})`);
      return tables;
    };

    const nocoCreateBaseSchema = async (aTblSchema) => {
	logger.debug(`>>> Entering nocoCreateBaseSchema(aTblSchema=${aTblSchema})`);
      // base schema preparation: exclude
      const tables: any[] = await tablesPrepare(aTblSchema);

      // for each table schema, create nc table
      for (let idx = 0; idx < tables.length; idx++) {
        logBasic(`:: [${idx + 1}/${tables.length}] ${tables[idx].title}`);

        logDetailed(`NC API: base.tableCreate ${tables[idx].title}`);

        let _perfStart = recordPerfStart();
        const table = await this.tablesService.tableCreate(context, {
          sourceId: syncDB.sourceId,
          baseId: ncCreatedProjectSchema.id,
          table: tables[idx],
          user: syncDB.user,
          req,
          operationSource: OperationSource.AT_IMPORT,
        });
        recordPerfStats(_perfStart, 'dbTable.create');
		logger.debug(`nocoCreateBaseSchema(aTblSchema=${aTblSchema}): _perfStart → ${_perfStart}`);
		logger.debug(`nocoCreateBaseSchema(aTblSchema=${aTblSchema}): table → ${table}`);

        updateNcTblSchema(table);

        // Register table's default grid view in tracking map
        const viewNames = getViewNames(table.id);
		logger.debug(`nocoCreateBaseSchema(aTblSchema=${aTblSchema}): viewNames → ${viewNames}`);
        const defaultView = table.views?.[0]; // First view is default grid
        if (defaultView?.title) {
          viewNames.push(defaultView.title);
        }

        // update mapping table
        await sMap.addToMappingTbl(aTblSchema[idx].id, table.id, table.title);
        for (let colIdx = 0; colIdx < table.columns.length; colIdx++) {
          const aId = aTblSchema[idx].columns.find(
            (x) =>
              getNcFieldAlias(
                table.title,
                x.name.trim().replace(/\./g, '_'),
              ) === table.columns[colIdx].title,
          )?.id;
          if (aId)
            await sMap.addToMappingTbl(
              aId,
              table.columns[colIdx].id,
              table.columns[colIdx].title,
              table.id,
            );
        }

        // update default view name- to match it to airtable view name
        logDetailed(`NC API: dbView.list ${table.id}`);
        _perfStart = recordPerfStart();
        const view = { list: [] };
        view['list'] = await this.viewsService.viewList(context, {
          tableId: table.id,
          user: {
            roles: userRole,
            base_roles: {
              owner: true,
            },
            id: syncDB.user.id,
          },
        });
        recordPerfStats(_perfStart, 'dbView.list');

        const aTbl_grid = aTblSchema[idx].views.find((x) => x.type === 'grid');
        logDetailed(
          `NC API: dbView.update ${view.list[0].id} ${aTbl_grid.name}`,
        );
        _perfStart = recordPerfStart();
        await this.viewsService.viewUpdate(context, {
          viewId: view.list[0].id,
          view: { title: aTbl_grid.name },
          req,
        });
        recordPerfStats(_perfStart, 'dbView.update');
		logger.debug(`nocoCreateBaseSchema(aTblSchema=${aTblSchema}): aTbl_grid → ${aTbl_grid}`);

        await updateNcTblSchemaById(table.id);

        await sMap.addToMappingTbl(
          aTbl_grid.id,
          table.views[0].id,
          aTbl_grid.name,
          table.id,
        );
      }

	logger.debug(`<<< Exiting nocoCreateBaseSchema(aTblSchema=${aTblSchema})`);
      return tables;
    };

    const nocoCreateLinkToAnotherRecord = async (aTblSchema) => {
	logger.debug(`>>> Entering nocoCreateLinkToAnotherRecord(aTblSchema=${aTblSchema})`);
      // Link to another RECORD
      for (let idx = 0; idx < aTblSchema.length; idx++) {
        const aTblLinkColumns = aTblSchema[idx].columns.filter(
          (x) => x.type === 'foreignKey',
        );

        // Link columns exist
        //
        if (aTblLinkColumns.length) {
          for (let i = 0; i < aTblLinkColumns.length; i++) {
            logDetailed(
              `[${idx + 1}/${aTblSchema.length}] Configuring Links :: [${
                i + 1
              }/${aTblLinkColumns.length}] ${aTblSchema[idx].name}`,
            );

            // for self links, there is no symmetric column
            {
              const src = aTbl_getColumnName(aTblLinkColumns[i].id);
              const dst = aTbl_getColumnName(
                aTblLinkColumns[i].typeOptions?.symmetricColumnId,
              );
              logDetailed(
                `LTAR ${src.tn}:${src.cn} <${aTblLinkColumns[i].typeOptions.relationship}> ${dst?.tn}:${dst?.cn}`,
              );
            }

            // check if link already established?
            if (!nc_isLinkExists(aTblLinkColumns[i].id)) {
              // parent table ID
              const srcTableId = await sMap.getNcIdFromAtId(aTblSchema[idx].id);
			logger.debug(`nocoCreateLinkToAnotherRecord(aTblSchema=${aTblSchema}): srcTableId → ${srcTableId}`);

              // find child table name from symmetric column ID specified
              // self link, symmetricColumnId field will be undefined
              const childTable = aTbl_getColumnName(
                aTblLinkColumns[i].typeOptions?.symmetricColumnId,
              );

              // retrieve child table ID (nc) from table name
              let childTableId = srcTableId;
			logger.debug(`nocoCreateLinkToAnotherRecord(aTblSchema=${aTblSchema}): childTableId → ${childTableId}`);
              if (childTable) {
                childTableId = (await nc_getTableSchema(childTable.tn)).id;
              }

              // check if already a column exists with this name?
              let _perfStart = recordPerfStart();
              const srcTbl: any =
                await this.tablesService.getTableWithAccessibleViews(context, {
                  tableId: srcTableId,
                  user: { ...syncDB.user, base_roles: { owner: true } },
                });
              recordPerfStats(_perfStart, 'dbTable.read');

              // create link
              const ncName = nc_getSanitizedColumnName(
                aTblLinkColumns[i].name,
                srcTbl.table_name,
              );

              // LTAR alias ref to AT
              atNcAliasRef[srcTbl.id] = atNcAliasRef[srcTbl.id] || {};
              atNcAliasRef[srcTbl.id][ncName.title] = aTblLinkColumns[i].name;

              logDetailed(
                `NC API: dbTableColumn.create LinkToAnotherRecord ${ncName.title}`,
              );
              _perfStart = recordPerfStart();
              const ncTbl: any = await this.columnsService.columnAdd(context, {
                tableId: srcTableId,
                column: {
                  uidt: UITypes.LinkToAnotherRecord,
                  title: ncName.title,
                  column_name: ncName.column_name,
                  parentId: srcTableId,
                  childId: childTableId,
                  type: 'mm',
                },
                req,
                user: syncDB.user,
                operationSource: OperationSource.AT_IMPORT,
              });
              recordPerfStats(_perfStart, 'dbTableColumn.create');

              updateNcTblSchema(ncTbl);

              const ncId = ncTbl.columns.find(
                (x) => x.title === ncName.title,
              )?.id;
              await sMap.addToMappingTbl(
                aTblLinkColumns[i].id,
                ncId,
                ncName.title,
                ncTbl.id,
              );

              // store link information in separate table
              // this information will be helpful in identifying relation pair
              const link = {
                nc: {
                  title: ncName.title,
                  parentId: srcTableId,
                  childId: childTableId,
                  type: 'mm',
                },
                aTbl: {
                  tblId: aTblSchema[idx].id,
                  ...aTblLinkColumns[i],
                },
              };

              ncLinkMappingTable.push(link);
            } else {
              // if link already exists, we need to change name of linked column
              // to what is represented in airtable

              // 1. extract associated link information from link table
              // 2. retrieve parent table information (source)
              // 3. using foreign parent & child column ID, find associated mapping in child table
              // 4. update column name
              const x = ncLinkMappingTable.findIndex(
                (x) =>
                  x.aTbl.tblId ===
                    aTblLinkColumns[i].typeOptions.foreignTableId &&
                  x.aTbl.id ===
                    aTblLinkColumns[i].typeOptions.symmetricColumnId,
              );

              let _perfStart = recordPerfStart();
			logger.debug(`nocoCreateLinkToAnotherRecord(aTblSchema=${aTblSchema}): _perfStart → ${_perfStart}`);
              const childTblSchema: any =
                await this.tablesService.getTableWithAccessibleViews(context, {
                  tableId: ncLinkMappingTable[x].nc.childId,
                  user: { ...syncDB.user, base_roles: { owner: true } },
                });
              recordPerfStats(_perfStart, 'dbTable.read');

              _perfStart = recordPerfStart();
              const parentTblSchema: any =
                await this.tablesService.getTableWithAccessibleViews(context, {
                  tableId: ncLinkMappingTable[x].nc.parentId,
                  user: { ...syncDB.user, base_roles: { owner: true } },
                });
              recordPerfStats(_perfStart, 'dbTable.read');

              let parentLinkColumn = parentTblSchema.columns.find(
                (col) => col.title === ncLinkMappingTable[x].nc.title,
              );

              if (parentLinkColumn === undefined) {
                updateMigrationSkipLog(
                  parentTblSchema?.title,
                  ncLinkMappingTable[x].nc.title,
                  UITypes.LinkToAnotherRecord,
                  'Link error',
                );
                continue;
              }

              // hack // fix me
              if (!isLinksOrLTAR(parentLinkColumn)) {
                parentLinkColumn = parentTblSchema.columns.find(
                  (col) => col.title === ncLinkMappingTable[x].nc.title + '_2',
                );
              }

              let childLinkColumn: any = {};

              if (parentLinkColumn.colOptions.type == 'hm') {
                // for hm:
                // mapping between child & parent column id is direct
                //
                childLinkColumn = childTblSchema.columns.find(
                  (col) =>
                    isLinksOrLTAR(col) &&
                    col.colOptions.fk_child_column_id ===
                      parentLinkColumn.colOptions.fk_child_column_id &&
                    col.colOptions.fk_parent_column_id ===
                      parentLinkColumn.colOptions.fk_parent_column_id,
                );
              } else {
                // for mm:
                // mapping between child & parent column id is inverted
                //
                childLinkColumn = childTblSchema.columns.find(
                  (col) =>
                    isLinksOrLTAR(col) &&
                    col.colOptions.fk_child_column_id ===
                      parentLinkColumn.colOptions.fk_parent_column_id &&
                    col.colOptions.fk_parent_column_id ===
                      parentLinkColumn.colOptions.fk_child_column_id &&
                    col.colOptions.fk_mm_model_id ===
                      parentLinkColumn.colOptions.fk_mm_model_id,
                );
              }

              // rename
              // note that: current rename API requires us to send all parameters,
              // not just title being renamed
              const ncName = nc_getSanitizedColumnName(
                aTblLinkColumns[i].name,
                childTblSchema.table_name,
              );

              logDetailed(
                `NC API: dbTableColumn.update rename symmetric column ${ncName.title}`,
              );
              _perfStart = recordPerfStart();
              const ncTbl: any = await this.columnsService.columnUpdate(
                context,
                {
                  columnId: childLinkColumn.id,
                  column: {
                    ...childLinkColumn,
                    title: ncName.title,
                    column_name: ncName.column_name,
                  },
                  user: syncDB.user,
                  req,
                },
              );
              recordPerfStats(_perfStart, 'dbTableColumn.update');

			logger.debug(`<<< Exiting nocoCreateLinkToAnotherRecord(aTblSchema=${aTblSchema})`);
              updateNcTblSchema(ncTbl);

              const ncId = ncTbl.columns.find(
                (x) => x.title === ncName.title,
              )?.id;
              await sMap.addToMappingTbl(
                aTblLinkColumns[i].id,
                ncId,
                ncName.title,
                ncTbl.id,
              );
            }
          }
        }
      }
    };

    const nocoCreateLookups = async (aTblSchema) => {
	logger.debug(`>>> Entering nocoCreateLookups(aTblSchema=${aTblSchema})`);
      // LookUps
      for (let idx = 0; idx < aTblSchema.length; idx++) {
        const aTblColumns = aTblSchema[idx].columns.filter(
          (x) => x.type === 'lookup',
        );

        // parent table ID
        const srcTableId = await sMap.getNcIdFromAtId(aTblSchema[idx].id);
        const srcTableSchema = ncSchema.tablesById[srcTableId];

        if (aTblColumns.length) {
          // Lookup
          for (let i = 0; i < aTblColumns.length; i++) {
            logDetailed(
              `[${idx + 1}/${aTblSchema.length}] Configuring Lookup :: [${
                i + 1
              }/${aTblColumns.length}] ${aTblSchema[idx].name}`,
            );

            // something is not right, skip
            if (
              aTblColumns[i]?.typeOptions?.dependencies?.invalidColumnIds
                ?.length
            ) {
              if (enableErrorLogs)
                logger.log(`## Invalid column IDs mapped; skip`);

              updateMigrationSkipLog(
                srcTableSchema.title,
                aTblColumns[i].name,
                aTblColumns[i].type,
                'invalid column ID in dependency list',
              );
              continue;
            }

            const ncRelationColumnId = await sMap.getNcIdFromAtId(
              aTblColumns[i].typeOptions.relationColumnId,
            );
            const ncLookupColumnId = await sMap.getNcIdFromAtId(
              aTblColumns[i].typeOptions.foreignTableRollupColumnId,
            );

            if (!ncLookupColumnId || !ncRelationColumnId) {
              aTblColumns[i]['srcTableId'] = srcTableId;
              nestedLookupTbl.push(aTblColumns[i]);
              continue;
            }

            const ncName = nc_getSanitizedColumnName(
              aTblColumns[i].name,
              srcTableSchema.table_name,
            );

            logDetailed(`NC API: dbTableColumn.create LOOKUP ${ncName.title}`);
            const _perfStart = recordPerfStart();
            const ncTbl: any = await this.columnsService.columnAdd(context, {
              tableId: srcTableId,
              column: {
                uidt: UITypes.Lookup,
                title: ncName.title,
                column_name: ncName.column_name,
                fk_relation_column_id: ncRelationColumnId,
                fk_lookup_column_id: ncLookupColumnId,
              },
              req,
              user: syncDB.user,
              operationSource: OperationSource.AT_IMPORT,
            });
            recordPerfStats(_perfStart, 'dbTableColumn.create');

            updateNcTblSchema(ncTbl);

            const ncId = ncTbl.columns.find(
              (x) => x.title === aTblColumns[i].name,
            )?.id;
            await sMap.addToMappingTbl(
              aTblColumns[i].id,
              ncId,
              aTblColumns[i].name,
              ncTbl.id,
            );
          }
        }
      }

      let level = 2;
      let nestedCnt = 0;
      while (nestedLookupTbl.length) {
        // if nothing has changed from previous iteration, skip rest
        if (nestedCnt === nestedLookupTbl.length) {
          for (let i = 0; i < nestedLookupTbl.length; i++) {
            const fTblField =
              nestedLookupTbl[i].typeOptions.foreignTableRollupColumnId;
            const name = aTbl_getColumnName(fTblField);
            updateMigrationSkipLog(
              ncSchema.tablesById[nestedLookupTbl[i].srcTableId]?.title,
              nestedLookupTbl[i].name,
              nestedLookupTbl[i].type,
              `foreign table field not found [${name.tn}/${name.cn}]`,
            );
          }
          if (enableErrorLogs)
            logger.log(
              `## Failed to configure ${nestedLookupTbl.length} lookups`,
            );
          break;
        }

        // Nested lookup
        nestedCnt = nestedLookupTbl.length;
        for (let i = 0; i < nestedLookupTbl.length; i++) {
          const srcTableId = nestedLookupTbl[0].srcTableId;

          const srcTableSchema = ncSchema.tablesById[srcTableId];

          const ncRelationColumnId = await sMap.getNcIdFromAtId(
            nestedLookupTbl[0].typeOptions.relationColumnId,
          );
          const ncLookupColumnId = await sMap.getNcIdFromAtId(
            nestedLookupTbl[0].typeOptions.foreignTableRollupColumnId,
          );

          if (!ncLookupColumnId || !ncRelationColumnId) {
            continue;
          }

          const ncName = nc_getSanitizedColumnName(
            nestedLookupTbl[0].name,
            srcTableSchema.table_name,
          );

          logDetailed(
            `Configuring Nested Lookup: Level-${level} [${i + 1}/${nestedCnt} ${
              ncName.title
            }]`,
          );

          logDetailed(`NC API: dbTableColumn.create LOOKUP ${ncName.title}`);
          const _perfStart = recordPerfStart();
          const ncTbl: any = await this.columnsService.columnAdd(context, {
            tableId: srcTableId,
            column: {
              uidt: UITypes.Lookup,
              title: ncName.title,
              column_name: ncName.column_name,
              fk_relation_column_id: ncRelationColumnId,
              fk_lookup_column_id: ncLookupColumnId,
            },
            req: {
              user: syncDB.user.email,
              clientIp: '',
            } as any,
            user: syncDB.user,
            operationSource: OperationSource.AT_IMPORT,
          });
          recordPerfStats(_perfStart, 'dbTableColumn.create');

          updateNcTblSchema(ncTbl);

          const ncId = ncTbl.columns.find(
            (x) => x.title === nestedLookupTbl[0].name,
          )?.id;
          await sMap.addToMappingTbl(
            nestedLookupTbl[0].id,
            ncId,
            nestedLookupTbl[0].name,
            ncTbl.id,
          );

          // remove entry
          nestedLookupTbl.splice(0, 1);
        }
        level++;
      }
    };

    const getRollupNcFunction = (aTblFunction) => {
	logger.debug(`>>> Entering getRollupNcFunction(aTblFunction=${aTblFunction})`);
      const fn = aTblFunction.split('(')[0];
      const aTbl_ncRollUp = {
        AND: '',
        ARRAYCOMPACT: '',
        ARRAYJOIN: '',
        ARRAYUNIQUE: '',
        AVERAGE: 'avg',
        CONCATENATE: '',
        COUNT: 'count',
        COUNTA: '',
        COUNTALL: 'count',
        MAX: 'max',
        MIN: 'min',
        OR: '',
        SUM: 'sum',
        XOR: '',
      };
	logger.debug(`getRollupNcFunction(aTblFunction=${aTblFunction}): fn → ${fn}`);
      return aTbl_ncRollUp[fn];
    };

    const nocoCreateRollup = async (aTblSchema) => {
	logger.debug(`>>> Entering nocoCreateRollup(aTblSchema=${aTblSchema})`);
      // Rollup
      for (let idx = 0; idx < aTblSchema.length; idx++) {
        const aTblColumns = aTblSchema[idx].columns.filter(
          (x) => x.type === 'rollup' || x.type === 'count',
        );

        // parent table ID
        const srcTableId = await sMap.getNcIdFromAtId(aTblSchema[idx].id);
		logger.debug(`nocoCreateRollup(aTblSchema=${aTblSchema}): srcTableId → ${srcTableId}`);
        const srcTableSchema = ncSchema.tablesById[srcTableId];

        if (aTblColumns.length) {
          // rollup exist
          for (let i = 0; i < aTblColumns.length; i++) {
            logDetailed(
              `[${idx + 1}/${aTblSchema.length}] Configuring Rollup :: [${
                i + 1
              }/${aTblColumns.length}] ${aTblSchema[idx].name}`,
            );

            // fetch associated rollup function
            // skip column creation if supported rollup function does not exist
            const ncRollupFn =
              aTblColumns[i].type === 'count'
                ? 'count'
                : getRollupNcFunction(
                    aTblColumns[i].typeOptions.formulaTextParsed,
                  );

            if (ncRollupFn === '' || ncRollupFn === undefined) {
              updateMigrationSkipLog(
                srcTableSchema.title,
                aTblColumns[i].name,
                aTblColumns[i].type,
                `rollup function ${aTblColumns[i].typeOptions.formulaTextParsed} not supported yet`,
              );
              continue;
            }

            // something is not right, skip
            if (
              aTblColumns[i]?.typeOptions?.dependencies?.invalidColumnIds
                ?.length
            ) {
              if (enableErrorLogs)
                logger.log(`## Invalid column IDs mapped; skip`);

              updateMigrationSkipLog(
                srcTableSchema.title,
                aTblColumns[i].name,
                aTblColumns[i].type,
                'invalid column ID in dependency list',
              );
              continue;
            }

            const ncRelationColumnId = await sMap.getNcIdFromAtId(
              aTblColumns[i].typeOptions.relationColumnId,
            );
            let ncRollupColumnId = await sMap.getNcIdFromAtId(
              aTblColumns[i].typeOptions.foreignTableRollupColumnId,
            );

            if (!ncRollupColumnId && aTblColumns[i].type === 'count') {
              const ncRelationColumn = await nc_getColumnSchema(
                aTblColumns[i].typeOptions.relationColumnId,
              );
              const ncRelatedModelId =
                ncRelationColumn?.colOptions?.fk_related_model_id;
              if (ncRelatedModelId) {
                ncRollupColumnId = ncSchema.tablesById[
                  ncRelatedModelId
                ].columns.find((x) => x.pk)?.id;
              }
            }

            if (!ncRollupColumnId) {
              aTblColumns[i]['srcTableId'] = srcTableId;
              nestedRollupTbl.push(aTblColumns[i]);
              continue;
            }

            // skip, if rollup column was pointing to another virtual column
            const ncColSchema = await nc_getColumnSchema(
              aTblColumns[i].typeOptions.foreignTableRollupColumnId,
            );
            if (
              ncColSchema?.uidt === UITypes.Formula ||
              ncColSchema?.uidt === UITypes.Lookup ||
              ncColSchema?.uidt === UITypes.Rollup ||
              ncColSchema?.uidt === UITypes.Checkbox
            ) {
              updateMigrationSkipLog(
                srcTableSchema.title,
                aTblColumns[i].name,
                aTblColumns[i].type,
                'rollup referring to a column type not supported yet',
              );
              continue;
            }

            const ncName = nc_getSanitizedColumnName(
              aTblColumns[i].name,
              srcTableSchema.table_name,
            );

            logDetailed(`NC API: dbTableColumn.create ROLLUP ${ncName.title}`);
            const _perfStart = recordPerfStart();
            try {
              const ncTbl: any = await this.columnsService.columnAdd(context, {
                tableId: srcTableId,
                column: {
                  uidt: UITypes.Rollup,
                  title: ncName.title,
                  column_name: ncName.column_name,
                  fk_relation_column_id: ncRelationColumnId,
                  fk_rollup_column_id: ncRollupColumnId,
                  rollup_function: ncRollupFn,
                },
                req,
                user: syncDB.user,
                operationSource: OperationSource.AT_IMPORT,
              });
              recordPerfStats(_perfStart, 'dbTableColumn.create');

              updateNcTblSchema(ncTbl);

              const ncId = ncTbl.columns.find(
                (x) => x.title === aTblColumns[i].name,
              )?.id;
              await sMap.addToMappingTbl(
                aTblColumns[i].id,
                ncId,
                aTblColumns[i].name,
                ncTbl.id,
              );
            } catch (e) {
			logger.error(`Exception in nocoCreateRollup(aTblSchema=${aTblSchema}): ${(e as Error).message}`, e);
              logWarning(
                `Skipped creating rollup column ${aTblColumns[i].name} :: ${e.message}`,
              );
            }
          }
        }
      }
      logDetailed(`Nested rollup: ${nestedRollupTbl.length}`);
    };

    const nocoLookupForRollup = async () => {
	logger.debug('>>> Entering nocoLookupForRollup()');
      const nestedCnt = nestedLookupTbl.length;
      for (let i = 0; i < nestedLookupTbl.length; i++) {
        const srcTableId = nestedLookupTbl[0].srcTableId;

        const srcTableSchema = ncSchema.tablesById[srcTableId];

        const ncRelationColumnId = await sMap.getNcIdFromAtId(
          nestedLookupTbl[0].typeOptions.relationColumnId,
        );
        const ncLookupColumnId = await sMap.getNcIdFromAtId(
          nestedLookupTbl[0].typeOptions.foreignTableRollupColumnId,
        );

        if (!ncLookupColumnId || !ncRelationColumnId) {
          continue;
        }

        const ncName = nc_getSanitizedColumnName(
          nestedLookupTbl[0].name,
          srcTableSchema.table_name,
        );

        logDetailed(
          `Configuring Lookup over Rollup :: [${i + 1}/${nestedCnt}] ${
            ncName.title
          }`,
        );

        logDetailed(`NC API: dbTableColumn.create LOOKUP ${ncName.title}`);
        const _perfStart = recordPerfStart();
        const ncTbl: any = await this.columnsService.columnAdd(context, {
          tableId: srcTableId,
          column: {
            uidt: UITypes.Lookup,
            title: ncName.title,
            column_name: ncName.column_name,
            fk_relation_column_id: ncRelationColumnId,
            fk_lookup_column_id: ncLookupColumnId,
          },
          req,
          user: syncDB.user,
          operationSource: OperationSource.AT_IMPORT,
        });
        recordPerfStats(_perfStart, 'dbTableColumn.create');
		logger.debug(`nocoLookupForRollup(): _perfStart → ${_perfStart}`);

        updateNcTblSchema(ncTbl);

        const ncId = ncTbl.columns.find(
          (x) => x.title === nestedLookupTbl[0].name,
        )?.id;
        await sMap.addToMappingTbl(
          nestedLookupTbl[0].id,
          ncId,
          nestedLookupTbl[0].name,
          ncTbl.id,
        );

        // remove entry
        nestedLookupTbl.splice(0, 1);
		logger.debug('<<< Exiting nocoLookupForRollup()');
      }
    };

    const nocoSetPrimary = async (aTblSchema) => {
	logger.debug(`>>> Entering nocoSetPrimary(aTblSchema=${aTblSchema})`);
      for (let idx = 0; idx < aTblSchema.length; idx++) {
        logDetailed(
          `[${idx + 1}/${aTblSchema.length}] Configuring Display value : ${
            aTblSchema[idx].name
          }`,
        );

        const pColId = aTblSchema[idx].primaryColumnId;
        const ncColId = await sMap.getNcIdFromAtId(pColId);
		logger.debug(`nocoSetPrimary(aTblSchema=${aTblSchema}): ncColId → ${ncColId}`);

        // skip primary column configuration if we field not migrated
        if (ncColId) {
          logDetailed(`NC API: dbTableColumn.primaryColumnSet`);
          const _perfStart = recordPerfStart();
          await this.columnsService.columnSetAsPrimary(context, {
            columnId: ncColId,
            req,
          });
          recordPerfStats(_perfStart, 'dbTableColumn.primaryColumnSet');
		logger.debug(`nocoSetPrimary(aTblSchema=${aTblSchema}): _perfStart → ${_perfStart}`);

          // update schema
          const ncTblId = await sMap.getNcIdFromAtId(aTblSchema[idx].id);
          await updateNcTblSchemaById(ncTblId);
		logger.debug(`nocoSetPrimary(aTblSchema=${aTblSchema}): ncTblId → ${ncTblId}`);
        }
      }
    };

    // retrieve nc-view column ID from corresponding nc-column ID
    const nc_getViewColumnId = async (viewId, viewType, ncColumnId) => {
      // retrieve view Info
      let viewDetails;

      const _perfStart = recordPerfStart();
      if (viewType === 'form') {
        viewDetails = (
          await this.formsService.formViewGet(context, { formViewId: viewId })
        ).columns;
        recordPerfStats(_perfStart, 'dbView.formRead');
      } else if (viewType === 'gallery') {
        viewDetails = (
          await this.galleriesService.galleryViewGet(context, {
            galleryViewId: viewId,
          })
        ).columns;
        recordPerfStats(_perfStart, 'dbView.galleryRead');
      } else {
        viewDetails = await this.viewColumnsService.columnList(context, {
          viewId: viewId,
        });
        recordPerfStats(_perfStart, 'dbView.gridColumnsList');
      }

      return viewDetails.find((x) => x.fk_column_id === ncColumnId)?.id;
    };

    //////////  Data processing

    const nocoBaseDataProcessing_v2 = async (sDB, table, record) => {
      const recordHash = hash(record);
      const rec = { ...record.fields };

      // kludge -
      // trim spaces on either side of column name
      // leads to error in NocoDB
      Object.keys(rec).forEach((key) => {
        const replacedKey = getNcFieldAlias(
          table.title,
          key.trim().replace(/\./g, '_'),
        );
        if (key !== replacedKey) {
          rec[replacedKey] = rec[key];
          delete rec[key];
        }
      });

      // post-processing on the record
      for (const [key, value] of Object.entries(
        rec as { [key: string]: any },
      )) {
        // retrieve datatype
        const dt = table.columns.find((x) => x.title === key)?.uidt;

        // always process LTAR, Lookup, Formula and Rollup columns as we delete the key after processing
        if (
          !value &&
          !isLinksOrLTAR(dt) &&
          dt !== UITypes.Lookup &&
          dt !== UITypes.Rollup &&
          dt !== UITypes.Formula
        ) {
          rec[key] = null;
          continue;
        }

        switch (dt) {
          // https://www.npmjs.com/package/validator
          // default value: digits_after_decimal: [2]
          // if currency, set decimal place to 2
          //
          case UITypes.Currency:
            rec[key] = (+value).toFixed(2);
            break;

          // we will pick up LTAR once all table data's are in place
          case UITypes.LinkToAnotherRecord:
          case UITypes.Links:
            if (storeLinks) {
              if (ncLinkDataStore[table.title][record.id] === undefined)
                ncLinkDataStore[table.title][record.id] = {
                  id: record.id,
                  fields: {},
                };
              ncLinkDataStore[table.title][record.id]['fields'][key] = value;
            }
            delete rec[key];
            break;

          // these will be automatically populated depending on schema configuration
          case UITypes.Lookup:
          case UITypes.Rollup:
            delete rec[key];
            break;

          case UITypes.Collaborator:
            // in case of multi-collaborator, this will be an array
            if (Array.isArray(value)) {
              let collaborators = '';
              for (let i = 0; i < value.length; i++) {
                collaborators += `${value[i]?.name} <${value[i]?.email}>, `;
                rec[key] = collaborators;
              }
            } else rec[key] = `${value?.name} <${value?.email}>`;
            break;

          case UITypes.Button:
            rec[key] = `${value?.label} <${value?.url}>`;
            break;

          case UITypes.DateTime:
          case UITypes.CreatedTime:
          case UITypes.LastModifiedTime:
            rec[key] = dayjs(value).format('YYYY-MM-DD HH:mm');
            break;

          case UITypes.Date:
            if (/\d{5,}/.test(value)) {
              // skip
              rec[key] = null;
              logBasic(`:: Invalid date ${value}`);
            } else {
              rec[key] = dayjs(value).format('YYYY-MM-DD');
            }
            break;

          case UITypes.SingleSelect:
            if (value === '') {
              rec[key] = 'nc_empty';
            }
            rec[key] = value?.trim();
            break;

          case UITypes.MultiSelect:
            rec[key] = value
              ?.map((v) => {
                if (v === '') {
                  return 'nc_empty';
                }
                return `${v.replace(/,/g, '.').trim()}`;
              })
              .join(',');
            break;

          case UITypes.Attachment:
            if (!syncDB.options.syncAttachment) rec[key] = null;
            else {
              const tempArr = [];

              try {
                logBasic(
                  ` :: Retrieving ${value?.length || 0} attachment(s) :: ${value
                    ?.map((a) => a.filename?.split('?')?.[0])
                    .join(', ')}`,
                );
                const path = `${moment().format('YYYY/MM/DD')}/${hash(
                  syncDB.user.id,
                )}`;

                // Queue each attachment download individually to process one URL at a time
                for (const attachment of value || []) {
                  const uploadedAttachment = await this.attachmentQueue.add(
                    async () => {
                      const result = await this.attachmentsService.uploadViaURL(
                        {
                          path,
                          urls: [
                            {
                              fileName: attachment.filename?.split('?')?.[0],
                              url: attachment.url,
                              size: attachment.size,
                              mimetype: attachment.type,
                            },
                          ],
                          req,
                        },
                      );
                      return result[0]; // uploadViaURL returns an array, we want the first item
                    },
                  );

                  if (uploadedAttachment) {
                    tempArr.push(uploadedAttachment);
                  }
                }
              } catch (e) {
                logger.log(e);
              }

              rec[key] = JSON.stringify(tempArr);
            }
            break;

          case UITypes.SingleLineText:
            if (value?.text) {
              // Barcode data
              rec[key] = value.text;
            } else if (value?.value) {
              // AI generated text
              rec[key] = value.value;
            }
            break;

          case UITypes.LongText:
            // eslint-disable-next-line no-control-regex
            rec[key] = value.replace(/\u0000/g, '');
            break;

          case UITypes.Formula:
            // we need to delete to avoid writing
            delete rec[key];
            break;

          default:
            break;
        }
      }

      // insert airtable record ID explicitly into each records
      rec[ncSysFields.id] = record.id;
      rec[ncSysFields.hash] = recordHash;

      return rec;
    };

    const nc_isLinkExists = (airtableFieldId) => {
	logger.debug(`>>> Entering nc_isLinkExists(airtableFieldId=${airtableFieldId})`);
	logger.debug(`<<< Exiting nc_isLinkExists(airtableFieldId=${airtableFieldId})`);
      return !!ncLinkMappingTable.find(
        (x) => x.aTbl.typeOptions.symmetricColumnId === airtableFieldId,
      );
    };

    const nocoCreateProject = async (projName) => {
	logger.debug(`>>> Entering nocoCreateProject(projName=${projName})`);
      // create empty base (XC-DB)
      logDetailed(`Create Base: ${projName}`);
      const _perfStart = recordPerfStart();

      ncCreatedProjectSchema = await this.basesService.baseCreate({
        base: { title: projName, fk_workspace_id: context.workspace_id },
        user: { id: syncDB.user.id },
        req,
      });

	logger.debug(`nocoCreateProject(projName=${projName}): _perfStart → ${_perfStart}`);
      recordPerfStats(_perfStart, 'base.create');
	logger.debug(`<<< Exiting nocoCreateProject(projName=${projName})`);
    };

    const nocoGetProject = async (projId) => {
	logger.debug(`>>> Entering nocoGetProject(projId=${projId})`);
      // create empty base (XC-DB)
      logDetailed(`Getting base meta: ${projId}`);
      const _perfStart = recordPerfStart();
      ncCreatedProjectSchema = await this.basesService.getProjectWithInfo(
        context,
        {
          baseId: projId,
        },
      );
      recordPerfStats(_perfStart, 'base.read');
	logger.debug(`nocoGetProject(projId=${projId}): _perfStart → ${_perfStart}`);
    };

    const nocoConfigureGalleryView = async (sDB, aTblSchema) => {
	logger.debug(`>>> Entering nocoConfigureGalleryView(sDB=${sDB},aTblSchema=${aTblSchema})`);
      if (!sDB.options.syncViews) return;
      for (let idx = 0; idx < aTblSchema.length; idx++) {
        const tblId = (await nc_getTableSchema(aTblSchema[idx].name)).id;
        const galleryViews = aTblSchema[idx].views.filter(
          (x) => x.type === 'gallery',
        );

		logger.debug(`nocoConfigureGalleryView(sDB=${sDB},aTblSchema=${aTblSchema}): tblId → ${tblId}`);
        const configuredViews =
          rtc.view.grid + rtc.view.gallery + rtc.view.form;
        rtc.view.gallery += galleryViews.length;

        for (let i = 0; i < galleryViews.length; i++) {
          logDetailed(`   Axios fetch view-data`);

          // create view
          await getViewData(galleryViews[i].id);
          const aView = aTblSchema[idx].views.find(
            (x) => x.id === galleryViews[i].id,
          );

          const viewNames = getViewNames(tblId);
          const viewName = generateUniqueCopyName(
            aView?.name || 'Gallery',
            viewNames,
            { prefix: null, separator: '_', counterFormat: '{counter}' },
          );
          viewNames.push(viewName); // Add to tracking
		logger.debug(`nocoConfigureGalleryView(sDB=${sDB},aTblSchema=${aTblSchema}): viewNames → ${viewNames}`);
          const viewDescription = aView?.description;

          logBasic(
            `:: [${configuredViews + i + 1}/${rtc.view.total}] Gallery : ${
              aTblSchema[idx].name
            } / ${viewName}`,
          );

          logDetailed(`NC API dbView.galleryCreate :: ${viewName}`);
          const _perfStart = recordPerfStart();
          await this.galleriesService.galleryViewCreate(context, {
            tableId: tblId,
            gallery: {
              title: viewName,
              description: viewDescription,
            },
            user: syncDB.user,
            req,
          });
          recordPerfStats(_perfStart, 'dbView.galleryCreate');
		logger.debug(`nocoConfigureGalleryView(sDB=${sDB},aTblSchema=${aTblSchema}): _perfStart → ${_perfStart}`);

          await updateNcTblSchemaById(tblId);
		logger.debug(`<<< Exiting nocoConfigureGalleryView(sDB=${sDB},aTblSchema=${aTblSchema})`);
        }
      }
    };

    const nocoConfigureFormView = async (sDB, aTblSchema) => {
	logger.debug(`>>> Entering nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema})`);
      if (!sDB.options.syncViews) return;
      for (let idx = 0; idx < aTblSchema.length; idx++) {
        const tblId = await sMap.getNcIdFromAtId(aTblSchema[idx].id);
        const formViews = aTblSchema[idx].views.filter(
          (x) => x.type === 'form',
        );

		logger.debug(`nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema}): tblId → ${tblId}`);
        const configuredViews =
          rtc.view.grid + rtc.view.gallery + rtc.view.form;
        rtc.view.form += formViews.length;
        for (let i = 0; i < formViews.length; i++) {
          logDetailed(`   Axios fetch view-data`);

          // create view
          const vData = await getViewData(formViews[i].id);
          const aView = aTblSchema[idx].views.find(
            (x) => x.id === formViews[i].id,
          );

		logger.debug(`nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema}): vData → ${vData}`);
          const viewNames = getViewNames(tblId);
          const viewName = generateUniqueCopyName(
            aView?.name || 'Form',
            viewNames,
            { prefix: null, separator: '_', counterFormat: '{counter}' },
          );
          viewNames.push(viewName); // Add to tracking
		logger.debug(`nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema}): viewNames → ${viewNames}`);
          const viewDescription = aView?.description;

          logBasic(
            `:: [${configuredViews + i + 1}/${rtc.view.total}] Form : ${
              aTblSchema[idx].name
            } / ${viewName}`,
          );

          // everything is default
          let refreshMode = 'NO_REFRESH';
		logger.debug(`nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema}): refreshMode → ${refreshMode}`);
          let msg = 'Thank you for submitting the form!';
		logger.debug(`nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema}): msg → ${msg}`);
          let desc = '';
		logger.debug(`nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema}): desc → ${desc}`);

          // response will not include form object if everything is default
          //
          if (vData.metadata?.form) {
            if (vData.metadata.form?.refreshAfterSubmit)
              refreshMode = vData.metadata.form.refreshAfterSubmit;
            if (vData.metadata.form?.afterSubmitMessage)
              msg = vData.metadata.form.afterSubmitMessage;
            if (vData.metadata.form?.description)
              desc = vData.metadata.form.description;
          }

          const formData = {
            title: viewName,
            heading: viewName,
            description: viewDescription,
            subheading: desc,
            success_msg: msg,
            submit_another_form: refreshMode.includes('REFRESH_BUTTON'),
            show_blank_form: refreshMode.includes('AUTO_REFRESH'),
          };

          logDetailed(`NC API dbView.formCreate :: ${viewName}`);
          const _perfStart = recordPerfStart();
		logger.debug(`nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema}): _perfStart → ${_perfStart}`);
          // const f = await api.dbView.formCreate(tblId, formData);
          const f = await this.formsService.formViewCreate(context, {
            tableId: tblId,
            body: formData,
            user: syncDB.user,
            req,
          });
          recordPerfStats(_perfStart, 'dbView.formCreate');

          logDetailed(
            `[${idx + 1}/${aTblSchema.length}][Form View][${i + 1}/${
              formViews.length
            }] Create ${viewName}`,
          );

		logger.debug(`<<< Exiting nocoConfigureFormView(sDB=${sDB},aTblSchema=${aTblSchema})`);
          await updateNcTblSchemaById(tblId);

          logDetailed(`   Configure show/hide columns`);
          await nc_configureFields(f.id, vData, aTblSchema[idx].name, 'form');
        }
      }
	logger.debug(`>>> Entering updateNcTblSchemaById(tblId=${tblId})`);
    };

    const nocoConfigureGridView = async (sDB, aTblSchema) => {
	logger.debug(`>>> Entering nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema})`);
      for (let idx = 0; idx < aTblSchema.length; idx++) {
        const tblId = await sMap.getNcIdFromAtId(aTblSchema[idx].id);
        const gridViews = aTblSchema[idx].views.filter(
          (x) => x.type === 'grid',
        );

		logger.debug(`nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema}): tblId → ${tblId}`);
        let viewCnt = idx;
		logger.debug(`nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema}): viewCnt → ${viewCnt}`);
        if (syncDB.options.syncViews)
          viewCnt = rtc.view.grid + rtc.view.gallery + rtc.view.form;
        rtc.view.grid += gridViews.length;

        for (
          let i = 0;
          i < (sDB.options.syncViews ? gridViews.length : 1);
          i++
        ) {
          logDetailed(`   Axios fetch view-data`);
          // fetch viewData JSON
          const vData = await getViewData(gridViews[i].id);
		logger.debug(`nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema}): vData → ${vData}`);

          // retrieve view name & associated NC-ID
          const aView = aTblSchema[idx].views.find(
            (x) => x.id === gridViews[i].id,
          );

          const viewNames = getViewNames(tblId);
          const viewName = generateUniqueCopyName(
            aView?.name || 'Grid',
            viewNames,
            { prefix: null, separator: '_', counterFormat: '{counter}' },
          );
          viewNames.push(viewName); // Add to tracking
		logger.debug(`nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema}): viewNames → ${viewNames}`);
          const viewDescription = aView?.description;

          const _perfStart = recordPerfStart();
          // const viewList: any = await api.dbView.list(tblId);
          const viewList = { list: [] };
          viewList['list'] = await this.viewsService.viewList(context, {
            tableId: tblId,
            user: {
              roles: userRole,
              base_roles: {
                owner: true,
              },
            } as any,
          });
          recordPerfStats(_perfStart, 'dbView.list');

          let ncViewId = viewList?.list?.find((x) => x.tn === viewName)?.id;

          logBasic(
            `:: [${viewCnt + i + 1}/${rtc.view.total}] Grid : ${
              aTblSchema[idx].name
            } / ${viewName}`,
          );

		logger.debug(`nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema}): ncViewId → ${ncViewId}`);
          // create view (default already created)
          if (i > 0) {
            logDetailed(`NC API dbView.gridCreate :: ${viewName}`);
            const _perfStart = recordPerfStart();
            const viewCreated = await this.gridsService.gridViewCreate(
              context,
              {
                tableId: tblId,
                grid: {
                  title: viewName,
                  description: viewDescription,
                },
                req,
              },
            );
            recordPerfStats(_perfStart, 'dbView.gridCreate');
			logger.debug(`nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema}): _perfStart → ${_perfStart}`);
			logger.debug(`nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema}): viewCreated → ${viewCreated}`);

            await updateNcTblSchemaById(tblId);
            await sMap.addToMappingTbl(
              gridViews[i].id,
              viewCreated.id,
              viewName,
              tblId,
            );
            ncViewId = viewCreated.id;
          }

          logDetailed(`   Configure show/hide columns`);
          await nc_configureFields(
            ncViewId,
            vData,
            aTblSchema[idx].name,
            'grid',
          );

          // configure filters
          if (vData?.filters) {
            logDetailed(`   Configure filter set`);

            // skip filters if nested
            if (!vData.filters.filterSet.find((x) => x?.type === 'nested')) {
              await nc_configureFilters(ncViewId, vData.filters);
            }
          }

          // configure sort
          if (vData?.lastSortsApplied?.sortSet.length) {
            logDetailed(`   Configure sort set`);
            await nc_configureSort(ncViewId, vData.lastSortsApplied);
          }

          // configure group
          if (vData?.groupLevels) {
            logDetailed(`   Configure group set`);
            await nc_configureGroup(ncViewId, vData.groupLevels);
			logger.debug(`<<< Exiting nocoConfigureGridView(sDB=${sDB},aTblSchema=${aTblSchema})`);
			logger.debug(`>>> Entering nc_configureSort(viewId=${viewId},s=${s})`);
			logger.debug(`<<< Exiting nc_configureSort(viewId=${viewId},s=${s})`);
          }
        }
      }
	logger.debug(`>>> Entering nc_configureFields(viewId=${viewId},_c=${_c},tblName=${tblName},viewType=${viewType})`);
    };

    /* TODO: AT import user handling
    const nocoAddUsers = async (aTblSchema) => {
      const userRoles = {
        owner: 'owner',
        create: 'creator',
        edit: 'editor',
        comment: 'commenter',
        read: 'viewer',
        none: 'viewer',
      };
      const userList = aTblSchema.appBlanket.userInfoById;
      const totalUsers = Object.keys(userList).length;
      let cnt = 0;

      for (const [, value] of Object.entries(
        userList as { [key: string]: any },
      )) {
        logDetailed(
          `[${++cnt}/${totalUsers}] NC API auth.baseUserAdd :: ${value.email}`,
        );
        const _perfStart = recordPerfStart();
        await this.baseUsersService
          .userInvite(
            {
              workspace_id: context.workspace_id,
              base_id: ncCreatedProjectSchema.id,
            },
            {
              baseId: ncCreatedProjectSchema.id,
              baseUser: {
                email: value.email,
                roles: userRoles[value.permissionLevel],
              },
              req,
            },
          )
          .catch((e) => {
            if (e.message) {
              // TODO enable after fixing user invite role issue
              // logWarning(e.message);
            } else {
              logger.log(e);
            }
          });
        recordPerfStats(_perfStart, 'auth.baseUserAdd');
      }
	logger.debug(`>>> Entering nc_configureGroup(viewId=${viewId},g=${g})`);
	logger.debug(`<<< Exiting nc_configureGroup(viewId=${viewId},g=${g})`);
	logger.error(`Exception in nc_configureGroup(viewId=${viewId},g=${g}): ${(e as Error).message}`, e);
    };
    */

    const updateNcTblSchema = (tblSchema) => {
	logger.debug(`>>> Entering updateNcTblSchema(tblSchema=${tblSchema})`);
      const tblId = tblSchema.id;

      // replace entry from array if already exists
      const idx = ncSchema.tables.findIndex((x) => x.id === tblId);
	logger.debug(`updateNcTblSchema(tblSchema=${tblSchema}): idx → ${idx}`);
      if (idx !== -1) ncSchema.tables.splice(idx, 1);
      ncSchema.tables.push(tblSchema);

      // overwrite object if it exists
      ncSchema.tablesById[tblId] = tblSchema;
	logger.debug(`<<< Exiting updateNcTblSchema(tblSchema=${tblSchema})`);
    };

    const updateNcTblSchemaById = async (tblId) => {
      const _perfStart = recordPerfStart();
      const ncTbl: any = await this.tablesService.getTableWithAccessibleViews(
        context,
        {
          tableId: tblId,
          user: { ...syncDB.user, base_roles: { owner: true } },
        },
      );
      recordPerfStats(_perfStart, 'dbTable.read');
	logger.debug(`updateNcTblSchemaById(tblId=${tblId}): _perfStart → ${_perfStart}`);

      updateNcTblSchema(ncTbl);
    };

    ///////////////////////

    // statistics
    //
    const migrationStats = [];

    const generateMigrationStats = async (aTblSchema) => {
	logger.debug(`>>> Entering generateMigrationStats(aTblSchema=${aTblSchema})`);
      const migrationStatsObj = {
        table_name: '',
        aTbl: {
          columns: 0,
          links: 0,
          lookup: 0,
          rollup: 0,
        },
        nc: {
          columns: 0,
          links: 0,
          lookup: 0,
          rollup: 0,
          invalidColumn: 0,
        },
      };
      for (let idx = 0; idx < aTblSchema.length; idx++) {
        migrationStatsObj.table_name = aTblSchema[idx].name;

        const aTblLinkColumns = aTblSchema[idx].columns.filter(
          (x) => x.type === 'foreignKey',
        );
        const aTblLookup = aTblSchema[idx].columns.filter(
          (x) => x.type === 'lookup',
        );
        const aTblRollup = aTblSchema[idx].columns.filter(
          (x) => x.type === 'rollup' || x.type === 'count',
        );

		logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): migrationStatsObj.table_name → ${migrationStatsObj.table_name}`);
        let invalidColumnId = 0;
        for (let i = 0; i < aTblLookup.length; i++) {
          if (
            aTblLookup[i]?.typeOptions?.dependencies?.invalidColumnIds?.length
          ) {
            invalidColumnId++;
          }
        }
        for (let i = 0; i < aTblRollup.length; i++) {
          if (
            aTblRollup[i]?.typeOptions?.dependencies?.invalidColumnIds?.length
          ) {
            invalidColumnId++;
          }
        }

        migrationStatsObj.aTbl.columns = aTblSchema[idx].columns.length;
        migrationStatsObj.aTbl.links = aTblLinkColumns.length;
        migrationStatsObj.aTbl.lookup = aTblLookup.length;
        migrationStatsObj.aTbl.rollup = aTblRollup.length;

        const ncTbl = await nc_getTableSchema(aTblSchema[idx].name);
		logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): ncTbl → ${ncTbl}`);
        const linkColumn = ncTbl.columns.filter((x) => isLinksOrLTAR(x));
		logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): linkColumn → ${linkColumn}`);
        const lookup = ncTbl.columns.filter((x) => x.uidt === UITypes.Lookup);
		logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): lookup → ${lookup}`);
        const rollup = ncTbl.columns.filter((x) => x.uidt === UITypes.Rollup);
		logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): rollup → ${rollup}`);

        // all links hardwired as m2m. m2m generates additional tables per link
        // hence link/2
        migrationStatsObj.nc.columns =
          ncTbl.columns.length - linkColumn.length / 2;
        migrationStatsObj.nc.links = linkColumn.length / 2;
        migrationStatsObj.nc.lookup = lookup.length;
        migrationStatsObj.nc.rollup = rollup.length;
        migrationStatsObj.nc.invalidColumn = invalidColumnId;

        const temp = JSON.parse(JSON.stringify(migrationStatsObj));
        migrationStats.push(temp);
      }

      const columnSum = migrationStats.reduce((accumulator, object) => {
        return accumulator + object.nc.columns;
      }, 0);
      const linkSum = migrationStats.reduce((accumulator, object) => {
		logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): columnSum → ${columnSum}`);
        return accumulator + object.nc.links;
      }, 0);
      const lookupSum = migrationStats.reduce((accumulator, object) => {
		logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): linkSum → ${linkSum}`);
        return accumulator + object.nc.lookup;
      }, 0);
      const rollupSum = migrationStats.reduce((accumulator, object) => {
		logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): lookupSum → ${lookupSum}`);
	logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): rollupSum → ${rollupSum}`);
        return accumulator + object.nc.rollup;
      }, 0);

      logBasic(`Quick Summary:`);
      logBasic(`:: Total Tables:   ${aTblSchema.length}`);
      logBasic(`:: Total Columns:  ${columnSum}`);
      logBasic(`::   Links:        ${linkSum}`);
      logBasic(`::   Lookup:       ${lookupSum}`);
      logBasic(`::   Rollup:       ${rollupSum}`);
      logBasic(`:: Total Filters:  ${rtc.filter}`);
      logBasic(`:: Total Sort:     ${rtc.sort}`);
      logBasic(`:: Total Views:    ${rtc.view.total}`);
      logBasic(`::   Grid:         ${rtc.view.grid}`);
      logBasic(`::   Gallery:      ${rtc.view.gallery}`);
      logBasic(`::   Form:         ${rtc.view.form}`);
      logBasic(`:: Total Records:  ${rtc.data.records}`);
      logBasic(`:: Total Nested Links: ${rtc.data.nestedLinks}`);

      const duration = Date.now() - start;
	logger.debug(`generateMigrationStats(aTblSchema=${aTblSchema}): duration → ${duration}`);
      logBasic(`:: Migration time:      ${duration}`);
      logBasic(`:: Axios fetch count:   ${rtc.fetchAt.count}`);
	logger.debug(`<<< Exiting generateMigrationStats(aTblSchema=${aTblSchema})`);
      logBasic(`:: Axios fetch time:    ${rtc.fetchAt.time}`);

      this.telemetryService.sendEvent({
        evt_type: 'a:airtable-import:success',
        user_id: syncDB.user.id,
        email: syncDB.user.email,
        data: {
          stats: {
            migrationTime: duration,
            totalTables: aTblSchema.length,
            totalColumns: columnSum,
            links: linkSum,
            lookup: lookupSum,
            rollup: rollupSum,
            totalFilters: rtc.filter,
            totalSort: rtc.sort,
            view: {
              total: rtc.view.total,
              grid: rtc.view.grid,
              gallery: rtc.view.gallery,
              form: rtc.view.form,
            },
            axios: {
              count: rtc.fetchAt.count,
              time: rtc.fetchAt.time,
            },
            totalRecords: rtc.data.records,
            nestedLinks: rtc.data.nestedLinks,
          },
        },
      });
    };

    //////////////////////////////
    // filters

    const filterMap = {
      '=': 'eq',
      '!=': 'neq',
      '<': 'lt',
      '<=': 'lte',
      '>': 'gt',
      '>=': 'gte',
      isEmpty: 'blank',
      isNotEmpty: 'notblank',
      contains: 'like',
      doesNotContain: 'nlike',
      isAnyOf: 'anyof',
      isNoneOf: 'nanyof',
      '|': 'anyof',
      '&': 'allof',
    };

    const nc_configureFilters = async (viewId, f) => {
      for (let i = 0; i < f.filterSet.length; i++) {
        const filter = f.filterSet[i];
        const colSchema = await nc_getColumnSchema(filter.columnId);

        // column not available;
        // one of not migrated column;
        if (!colSchema) {
          updateMigrationSkipLog(
            await sMap.getNcNameFromAtId(viewId),
            colSchema.title,
            colSchema.uidt,
            `filter config skipped; column not migrated`,
          );
          continue;
        }
        const columnId = colSchema.id;
        const datatype = colSchema.uidt;
        const ncFilters = [];

        // logger.log(filter)
        if (datatype === UITypes.LinkToAnotherRecord) {
          // skip filters for links; Link filters in NocoDB are only rollup counts
          // where-as in airtable, filter can be textual
          updateMigrationSkipLog(
            await sMap.getNcNameFromAtId(viewId),
            colSchema.title,
            colSchema.uidt,
            `filter config skipped; filter over date datatype not supported yet`,
          );
          continue;
        }

        // single-select & multi-select
        else if (
          datatype === UITypes.SingleSelect ||
          datatype === UITypes.MultiSelect
        ) {
          if (filter.operator === 'doesNotContain') {
            filter.operator = 'isNoneOf';
          }

          // if array, break it down to multiple filters
          if (Array.isArray(filter.value)) {
            for (let j = 0; j < filter.value.length; j++) {
              filter.value[j] = await sMap.getNcNameFromAtId(filter.value[j]);
            }

            const fx = {
              fk_column_id: columnId,
              logical_op: f.conjunction,
              comparison_op: filterMap[filter.operator],
              value: filter.value.join(','),
            };
            ncFilters.push(fx);
          }
          // not array - add as is
          else if (filter.value) {
            const fx = {
              fk_column_id: columnId,
              logical_op: f.conjunction,
              comparison_op: filterMap[filter.operator],
              value: await sMap.getNcNameFromAtId(filter.value),
            };
            ncFilters.push(fx);
          }
        } else if (datatype === UITypes.Date || datatype === UITypes.DateTime) {
          if (filter.operator === 'isWithin') {
            const fx = {
              fk_column_id: columnId,
              logical_op: f.conjunction,
              comparison_op: filter.operator,
              comparison_sub_op: filter.value?.mode,
              value: filter.value?.numberOfDays,
            };
            ncFilters.push(fx);
          } else {
            const fx = {
              fk_column_id: columnId,
              logical_op: f.conjunction,
              comparison_op: filterMap[filter.operator],
              comparison_sub_op: filter.value?.mode,
              value: filter.value?.exactDate,
            };
            ncFilters.push(fx);
          }
        }

        // other data types (number/ text/ long text/ ..)
        else if (filter.value) {
          const fx = {
            fk_column_id: columnId,
            logical_op: f.conjunction,
            comparison_op: filterMap[filter.operator],
            value: filter.value,
          };
          ncFilters.push(fx);
        }

        // insert filters
        for (let i = 0; i < ncFilters.length; i++) {
          const _perfStart = recordPerfStart();
          try {
            await this.filtersService.filterCreate(context, {
              viewId: viewId,
              filter: ncFilters[i],
              user: syncDB.user,
              req,
            });
          } catch (e) {
            logWarning(`Skipped creating filter for ${viewId} :: ${e.message}`);
          }
          recordPerfStats(_perfStart, 'dbTableFilter.create');

          rtc.filter++;
        }
      }
	logger.debug(`<<< Exiting nc_configureFilters(viewId=${viewId},f=${f})`);
    };

    //////////////////////////////
    // group

    const nc_configureGroup = async (viewId, g) => {
      const ncGroup = [];

      for (let i = 0; i < g.length; i++) {
        const group = g[i];
        const colSchema = await nc_getColumnSchema(group.columnId);
		logger.debug(`nc_configureGroup(viewId=${viewId},g=${g}): colSchema → ${colSchema}`);

        // column not available;
        // one of not migrated column;
        if (!colSchema) {
          updateMigrationSkipLog(
            await sMap.getNcNameFromAtId(viewId),
            colSchema.title,
            colSchema.uidt,
            `group config skipped; column not migrated`,
          );
          continue;
        }

        const columnId = colSchema.id;
        const datatype = colSchema.uidt;

        if (
          datatype === UITypes.Date ||
          datatype === UITypes.DateTime ||
          datatype === UITypes.LinkToAnotherRecord ||
          datatype === UITypes.MultiSelect ||
          datatype === UITypes.SingleSelect ||
          datatype === UITypes.SingleLineText ||
          datatype === UITypes.Formula ||
          datatype === UITypes.Checkbox ||
          datatype === UITypes.Collaborator ||
          datatype === UITypes.Number
        ) {
		logger.debug(`nc_configureGroup(viewId=${viewId},g=${g}): datatype → ${datatype}`);
          ncGroup.push({
            group_column_id: columnId,
            direction: group.order,
          });
        } else {
          // skip group by over other data types
          updateMigrationSkipLog(
            await sMap.getNcNameFromAtId(viewId),
            colSchema.title,
            colSchema.uidt,
            `group config skipped; group over ${datatype}  not supported yet`,
          );
          continue;
        }
      }

      // insert group
      const viewDetails = await this.viewColumnsService.columnList(context, {
        viewId: viewId,
      });
      for (let i = 0; i < ncGroup.length; i++) {
		logger.debug(`nc_configureGroup(viewId=${viewId},g=${g}): viewDetails → ${viewDetails}`);
        const ncViewColumnId = viewDetails.find(
          (x) => x.fk_column_id === ncGroup[i].group_column_id,
        )?.id;
        try {
          await this.gridColumnService.gridColumnUpdate(context, {
            gridViewColumnId: ncViewColumnId,
            grid: {
              group_by: true,
              group_by_order: i + 1,
              group_by_sort:
                ncGroup[i].direction === 'ascending' ? 'asc' : 'desc',
            },
            req,
          });
        } catch (e) {
		logger.debug(`<<< Exiting nc_configureGroup(viewId=${viewId},g=${g})`);
          // ignore
        }
      }
    };

    //////////////////////////////

    const nc_configureSort = async (viewId, s) => {
	logger.debug(`>>> Entering nc_configureSort(viewId=${viewId},s=${s})`);
      for (let i = 0; i < s.sortSet.length; i++) {
        const columnId = (await nc_getColumnSchema(s.sortSet[i].columnId))?.id;
		logger.debug(`nc_configureSort(viewId=${viewId},s=${s}): columnId → ${columnId}`);

        if (columnId) {
          const _perfStart = recordPerfStart();
          await this.sortsService.sortCreate(context, {
            viewId: viewId,
            sort: {
              fk_column_id: columnId,
              direction: s.sortSet[i].ascending ? 'asc' : 'desc',
            },
            req,
          });
          recordPerfStats(_perfStart, 'dbTableSort.create');
		logger.debug(`nc_configureSort(viewId=${viewId},s=${s}): _perfStart → ${_perfStart}`);
        }
        rtc.sort++;
		logger.debug(`<<< Exiting nc_configureSort(viewId=${viewId},s=${s})`);
      }
    };

    const nc_configureFields = async (viewId, _c, tblName, viewType?) => {
      // force hide PK column
      const hiddenColumns = [ncSysFields.id, ncSysFields.hash];
      const c = _c.columnOrder;

      // column order corrections
      // retrieve table schema
      const ncTbl = await nc_getTableSchema(tblName);
	logger.debug(`nc_configureFields(viewId=${viewId},_c=${_c},tblName=${tblName},viewType=${viewType}): ncTbl → ${ncTbl}`);

      let viewDetails;

      const _perfStart = recordPerfStart();
      if (viewType === 'form') {
        viewDetails = (
          await this.formsService.formViewGet(context, { formViewId: viewId })
        ).columns;
        recordPerfStats(_perfStart, 'dbView.formRead');
      } else if (viewType === 'gallery') {
        viewDetails = (
          await this.galleriesService.galleryViewGet(context, {
            galleryViewId: viewId,
          })
        ).columns;
        recordPerfStats(_perfStart, 'dbView.galleryRead');
      } else {
        viewDetails = await this.viewColumnsService.columnList(context, {
          viewId: viewId,
        });
        recordPerfStats(_perfStart, 'dbView.gridColumnsList');
      }

      // nc-specific columns; default hide.
      for (let j = 0; j < hiddenColumns.length; j++) {
        const ncColumnId = ncTbl.columns.find(
          (x) => x.title === hiddenColumns[j],
        ).id;
        const ncViewColumnId = viewDetails.find(
          (x) => x.fk_column_id === ncColumnId,
        )?.id;
        if (ncViewColumnId === undefined) continue;

        // first two positions held by record id & record hash
        const _perfStart = recordPerfStart();
        await this.viewColumnsService.columnUpdate(context, {
          viewId: viewId,
          columnId: ncViewColumnId,
          internal: true,
          column: {
            show: false,
            order: j + 1 + c.length,
          },
          req,
        });
        recordPerfStats(_perfStart, 'dbViewColumn.update');
      }

      // rest of the columns from airtable- retain order & visibility property
      for (let j = 0; j < c.length; j++) {
        const ncColumnId = await sMap.getNcIdFromAtId(c[j].columnId);
        const ncViewColumnId = await nc_getViewColumnId(
          viewId,
          viewType,
          ncColumnId,
        );
        if (ncViewColumnId === undefined) continue;
		logger.debug(`nc_configureFields(viewId=${viewId},_c=${_c},tblName=${tblName},viewType=${viewType}): ncColumnId → ${ncColumnId}`);

        // first two positions held by record id & record hash
        const configData = { show: c[j].visibility, order: j + 1 };
        if (viewType === 'form') {
          if (_c?.metadata?.form?.fieldsByColumnId?.[c[j].columnId]) {
            const x = _c.metadata.form.fieldsByColumnId[c[j].columnId];
            const formData = { ...configData };
            if (x?.title) formData[`label`] = x.title;
            if (x?.required) formData[`required`] = x.required;
            if (x?.description) formData[`description`] = x.description;
            const _perfStart = recordPerfStart();
            await this.formColumnsService.columnUpdate(context, {
              formViewColumnId: ncViewColumnId,
              formViewColumn: formData,
              req,
            });
            recordPerfStats(_perfStart, 'dbView.formColumnUpdate');
          }
		logger.debug(`<<< Exiting nc_getViewColumnId(viewId=${viewId},viewType=${viewType},ncColumnId=${ncColumnId})`);
        }
        const _perfStart = recordPerfStart();
        await this.viewColumnsService.columnUpdate(context, {
          viewId: viewId,
          columnId: ncViewColumnId,
          column: configData,
          req,
        });
        recordPerfStats(_perfStart, 'dbViewColumn.update');
		logger.debug(`nc_configureFields(viewId=${viewId},_c=${_c},tblName=${tblName},viewType=${viewType}): _perfStart → ${_perfStart}`);
      }
    };

    ///////////////////////////////////////////////////////////////////////////////
    try {
      logBasic('SDK initialized');

      // clear all tables if debug mode
      if (debugMode) {
        const tables = await this.tablesService.getAccessibleTables(context, {
          baseId: syncDB.baseId,
          sourceId: syncDB.sourceId,
          roles: { ...userRole, owner: true },
          user: { ...req?.user, base_roles: { owner: true } },
        });
        for (const table of tables) {
          await this.tablesService.tableDelete(context, {
            tableId: table.id,
            forceDeleteRelations: true,
            req,
          });
        }
      }

      logDetailed('Base initialization started');

      logDetailed('Base initialized');

      logBasic('Retrieving Airtable schema');
      // read schema file
      const schema = await getAirtableSchema(syncDB);
      const aTblSchema = schema.tableSchemas;
      logDetailed('Base schema extraction completed');

      if (!syncDB.baseId) {
        if (!syncDB.baseName) throw new Error('Base name or id not provided');
        // create empty base
        await nocoCreateProject(syncDB.baseName);
        logDetailed('Base created');
      } else {
        await nocoGetProject(syncDB.baseId);
        syncDB.baseName = ncCreatedProjectSchema?.title;
        syncDB.sourceId =
          syncDB.sourceId || ncCreatedProjectSchema.sources[0].id;
        logDetailed('Getting existing base meta');

        // Fetch existing table names to prevent duplicates
        const existingModels = await Model.list(context, {
          base_id: syncDB.baseId,
          source_id: syncDB.sourceId,
        });

        // Populate unique table names array
        for (const existingModel of existingModels) {
          uniqueTableNameGen(existingModel.table_name);
        }

        // Populate existingTableTitles array
        existingTableTitles.push(...existingModels.map((model) => model.title));
        logDetailed(`Found ${existingTableTitles.length} existing tables`);
      }

      logBasic('Importing Tables...');
      // prepare table schema (source)
      await nocoCreateBaseSchema(aTblSchema);
      logDetailed('Table creation completed');

      logDetailed('Configuring Links');
      // add LTAR
      await nocoCreateLinkToAnotherRecord(aTblSchema);
      logDetailed('Migrating LTAR columns completed');

      if (syncDB.options.syncLookup) {
        logDetailed(`Configuring Lookup`);
        // add look-ups
        await nocoCreateLookups(aTblSchema);
        logDetailed('Migrating Lookup columns completed');
      }

      if (syncDB.options.syncRollup) {
        logDetailed('Configuring Rollup');
        // add roll-ups
        await nocoCreateRollup(aTblSchema);
        logDetailed('Migrating Rollup columns completed');

        if (syncDB.options.syncLookup) {
          logDetailed('Migrating Lookup form Rollup columns');
          // lookups for rollup
          await nocoLookupForRollup();
          logDetailed('Migrating Lookup form Rollup columns completed');
        }
      }
      logDetailed('Configuring Display Value column');
      // configure Display Value
      await nocoSetPrimary(aTblSchema);
      logDetailed('Configuring Display Value column completed');

      /* TODO implement user part
      if (syncDB.options.syncUsers) {
        logBasic('Configuring User(s)');
        // add users
        await nocoAddUsers(schema);
        logDetailed('Adding users completed');
      } */

      // hide-fields
      // await nocoReconfigureFields(aTblSchema);

      logBasic('Syncing views');
      // configure views
      await nocoConfigureGridView(syncDB, aTblSchema);
      await nocoConfigureFormView(syncDB, aTblSchema);
      await nocoConfigureGalleryView(syncDB, aTblSchema);
      logDetailed('Syncing views completed');

      if (syncDB.options.syncData) {
        try {
          const _perfStart = recordPerfStart();
          const ncTblList = { list: [] };
          ncTblList['list'] = await this.tablesService.getAccessibleTables(
            context,
            {
              baseId: ncCreatedProjectSchema.id,
              sourceId: syncDB.sourceId,
              roles: { ...userRole, owner: true },
              user: { ...req?.user, base_roles: { owner: true } },
            },
          );

          const source = await Source.get(context, syncDB.sourceId);

          recordPerfStats(_perfStart, 'base.tableList');

          logBasic('Reading Records...');

          const idMap = new Map();
          const idCounter: Record<string, number> = {};

          for (let i = 0; i < ncTblList.list.length; i++) {
            // not a migrated table, skip
            if (
              undefined ===
              aTblSchema.find((x) => x.name === ncTblList.list[i].title)
            )
              continue;

            const _perfStart = recordPerfStart();
            const ncTbl: any =
              await this.tablesService.getTableWithAccessibleViews(context, {
                tableId: ncTblList.list[i].id,
                user: { ...syncDB.user, base_roles: { owner: true } },
              });
            recordPerfStats(_perfStart, 'dbTable.read');

            const importStats = await importData(context, {
              baseName: syncDB.baseId,
              table: ncTbl,
              atBase,
              nocoBaseDataProcessing_v2,
              syncDB,
              source,
              services: {
                tableService: this.tablesService,
                bulkDataService: this.bulkDataAliasService,
              },
              fields: null, //Object.values(tblLinkGroup).flat(),
              insertedAssocRef,
              atNcAliasRef,
              ncLinkMappingTable,
              idMap,
              idCounter,
              logBasic,
              logDetailed,
              logWarning,
              req,
            });

            if (source.type === 'pg') {
              const baseModel = await Model.getBaseModelSQL(context, {
                id: ncTblList.list[i].id,
                viewId: null,
                dbDriver: await NcConnectionMgrv2.get(source),
              });
              await baseModel.dbDriver.raw(
                `SELECT setval(pg_get_serial_sequence('??', ?), ?);`,
                [
                  baseModel.getTnPath(ncTblList.list[i].table_name),
                  'id',
                  baseModel.dbDriver.raw(`(SELECT MAX(id) FROM ??)`, [
                    baseModel.getTnPath(ncTblList.list[i].table_name),
                  ]),
                ],
              );
            }

            rtc.data.records += importStats.importedCount;
            rtc.data.nestedLinks += importStats.nestedLinkCount;

            logDetailed(`Data inserted from ${ncTbl.title}`);
          }
        } catch (error) {
          logBasic(
            `There was an error while migrating data! Please make sure your API key is correct.`,
          );
          logBasic(`Data migration failed: ${error}`);
        }
      }
      if (generate_migrationStats) {
        await generateMigrationStats(aTblSchema);
      }
    } catch (e) {
      if (Noco.isEE()) {
        await Audit.insert(
          await generateAuditV1Payload<AirtableImportFailPayload>(
            AuditV1OperationTypes.AIRTABLE_IMPORT_ERROR,
            {
              context,
              details: {
                airtable_sync_id: syncDB.syncId,
                error: e?.message,
              },
              req,
              id: parentAuditId,
            },
          ),
        );
      }

      // delete tables that were created
      for (const table of ncSchema.tables) {
        await this.tablesService.tableDelete(context, {
          tableId: table.id,
          forceDeleteRelations: true,
          req,
        });
      }
      if (e.message) {
        this.telemetryService.sendEvent({
          evt_type: 'a:airtable-import:error',
          user_id: syncDB.user.id,
          email: syncDB.user.email,
          data: { error: e.message },
        });
        logger.log(e);
      }
      throw e;
    }

	logger.debug(`<<< Exiting updateNcTblSchemaById(tblId=${tblId})`);
    this.debugLog(`job completed for ${job.id}`);
  }
}

const namesRef = {};

const getUniqueNameGenerator = (defaultName = 'name', context = 'default') => {
logger.debug(`>>> Entering getUniqueNameGenerator(defaultName=${defaultName},context=${context})`);
  const finalContext = `${context}_${defaultName}}`;
  if (!namesRef[finalContext]) namesRef[finalContext] = {};
  return (initName: string = defaultName): string => {
    let name = initName === '_' ? defaultName : initName;
    let c = 0;
    while (name.toLowerCase() in namesRef[finalContext]) {
      name = `${initName}_${++c}`;
    }
    namesRef[finalContext][name.toLowerCase()] = true;
logger.debug(`<<< Exiting getUniqueNameGenerator(defaultName=${defaultName},context=${context})`);
    return name;
  };
};

export interface AirtableSyncConfig {
  syncId: string;
  baseURL: string;
  authToken: string;
  baseName?: string;
  baseId?: string;
  sourceId?: string;
  apiKey: string;
  appId?: string;
  shareId: string;
  user: Partial<UserType>;
  options: {
    syncViews: boolean;
    syncData: boolean;
    syncRollup: boolean;
    syncLookup: boolean;
    syncFormula: boolean;
    syncAttachment: boolean;
  };
}
