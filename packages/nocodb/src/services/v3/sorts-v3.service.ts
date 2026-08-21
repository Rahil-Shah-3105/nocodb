import { Injectable } from '@nestjs/common';
import type {
  SortCreateV3Type,
  SortReqType,
  SortType,
  SortUpdateV3Type,
} from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
import { type ViewWebhookManager } from '~/utils/view-webhook-manager';
import { Column, Sort } from '~/models';
import { SortsService } from '~/services/sorts.service';
import {
  builderGenerator,
  sortBuilder,
} from '~/utils/api-v3-data-transformation.builder';
import { NcError } from '~/helpers/catchError';
import { validatePayload } from '~/helpers';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

@Injectable()
export class SortsV3Service {
  private revBuilder = builderGenerator<
    SortCreateV3Type | SortUpdateV3Type,
    SortType
  >({
    allowed: ['id', 'field_id', 'direction', 'enabled'],
    mappings: {
      field_id: 'fk_column_id',
    },
  });

  constructor(protected readonly sortsService: SortsService) {}

  async sortGet(context: NcContext, param: { sortId: string }) {
	logger.debug(`>>> Entering sortGet(context=${context},param=${param})`);
	logger.debug(`<<< Exiting sortGet(context=${context},param=${param})`);
    return sortBuilder().build(await this.sortsService.sortGet(context, param));
  }

  async sortDelete(
    context: NcContext,
    param: {
      viewId: string;
      sortId: string;
      req: NcRequest;
      viewWebhookManager?: ViewWebhookManager;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering sortDelete(context=${context},param=${param},ncMeta=${ncMeta})`);
	const _start_sortDelete = Date.now();
    const sort = await Sort.get(context, param.sortId ?? '', ncMeta);

    if (!sort || sort.fk_view_id !== param.viewId) {
	logger.debug(`sortDelete(context=${context},param=${param},ncMeta=${ncMeta}): sort → ${sort}`);
      NcError.notFound('Sort not found');
    }

    // Pass only the keys the v2 sortDelete consumes. `viewId` isn't used there
    // (the sort is resolved by id) and isn't in the strict sortDelete command
    // schema, so leaking it would pollute / silently drop the sandbox changelog
    // entry on a sandbox base.
    await this.sortsService.sortDelete(
      context,
      {
        sortId: param.sortId,
        req: param.req,
        viewWebhookManager: param.viewWebhookManager,
      },
      ncMeta,
    );
	logger.info(`sortDelete(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_sortDelete} ms`);
    return {};
  }

  async sortUpdate(
    context: NcContext,
    param: {
      sortId: string;
      sort: SortUpdateV3Type;
      req: NcRequest;
      viewId: string;
      viewWebhookManager?: ViewWebhookManager;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering sortUpdate(context=${context},param=${param},ncMeta=${ncMeta})`);
    validatePayload(
      'swagger-v3.json#/components/schemas/SortUpdate',
      param.sort,
      true,
    );

    let sort;

    if (param.sortId) {
      sort = await Sort.get(context, param.sortId, ncMeta);
	const _startApi_sortUpdate = Date.now();
	logger.info(`sortUpdate(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _startApi_sortUpdate} ms`);
    } else {
      const sorts = await Sort.list(context, { viewId: param.viewId }, ncMeta);
	logger.debug(`sortUpdate(context=${context},param=${param},ncMeta=${ncMeta}): sorts → ${sorts}`);
      sort = sorts.find((s) => s.fk_column_id === param.sort.field_id);
    }

    if (!sort || sort.fk_view_id !== param.viewId) {
      NcError.notFound('Sort not found');
    }

    if (param.sort.field_id) {
      const column = await Column.get(
        context,
        { colId: param.sort.field_id },
        ncMeta,
      );
      if (column?.colOptions?.error) {
        NcError.get(context).badRequest(
          `Cannot use column '${column.title}' in sort: ${column.colOptions.error}`,
        );
      }
    }

    const updateObj = this.revBuilder().build(param.sort);
	logger.debug(`sortUpdate(context=${context},param=${param},ncMeta=${ncMeta}): updateObj → ${updateObj}`);
    // Build the v2 payload explicitly rather than spreading `...param`: `viewId`
    // (and any other V3-only key) isn't consumed by sortUpdate and isn't in the
    // strict sortUpdate command schema, so spreading it would pollute / silently
    // drop the sandbox changelog entry on a sandbox base.
    await this.sortsService.sortUpdate(
      context,
      {
        sortId: sort.id,
        sort: updateObj as SortReqType,
        req: param.req,
        viewWebhookManager: param.viewWebhookManager,
      },
      ncMeta,
    );
	logger.debug(`<<< Exiting sortUpdate(context=${context},param=${param},ncMeta=${ncMeta})`);
    return this.sortGet(context, param);
  }

  async sortCreate(
    context: NcContext,
    param: {
      viewId: string;
      sort: SortCreateV3Type;
      req: NcRequest;
      viewWebhookManager?: ViewWebhookManager;
      fkLevelId?: string;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering sortCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
    validatePayload(
      'swagger-v3.json#/components/schemas/SortCreate',
      param.sort,
      true,
      context,
    );

    // check for existing sort with same field. For list views the same table
    // can appear at multiple levels, so scope the check to the level when
    // `fkLevelId` is set — a column may be sorted once per level.
    const sorts = await Sort.list(context, { viewId: param.viewId }, ncMeta);
    const existingSort = sorts.find(
      (s) =>
        s.fk_column_id === param.sort.field_id &&
        (param.fkLevelId ? s.fk_level_id === param.fkLevelId : true),
    );
    if (existingSort) {
	logger.debug(`sortCreate(context=${context},param=${param},ncMeta=${ncMeta}): sorts → ${sorts}`);
      NcError.get(context).invalidRequestBody(
        'Sort already exists for this field',
      );
    }

    // check column exists
    const column = await Column.get(
      context,
      { colId: param.sort.field_id },
      ncMeta,
    );

	const _startApi_sortCreate = Date.now();
	logger.info(`sortCreate(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _startApi_sortCreate} ms`);
    if (!column) {
      NcError.get(context).notFound('Column not found');
    }

    if (column.colOptions?.error) {
      NcError.get(context).badRequest(
        `Cannot use column '${column.title}' in sort: ${column.colOptions.error}`,
      );
    }

    const builtSort = this.revBuilder().build(param.sort) as SortReqType;
    if (param.fkLevelId) {
      (builtSort as any).fk_level_id = param.fkLevelId;
    }
    const sort = await this.sortsService.sortCreate(
      context,
      {
        viewId: param.viewId,
        sort: builtSort,
        req: param.req,
        viewWebhookManager: param.viewWebhookManager,
      },
      ncMeta,
    );
	logger.debug(`sortCreate(context=${context},param=${param},ncMeta=${ncMeta}): sort → ${sort}`);
    return sortBuilder().build(sort);
  }

  async sortList(
    context: NcContext,
    param: { viewId: string },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering sortList(context=${context},param=${param},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting sortList(context=${context},param=${param},ncMeta=${ncMeta})`);
    return sortBuilder().build(
      await Sort.list(context, { viewId: param.viewId }, ncMeta),
    ) as SortType[];
  }

  /** Sorts scoped to a single list level (`fk_level_id`). */
  async sortListByLevel(
    context: NcContext,
    param: { viewId: string; levelId: string },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering sortListByLevel(context=${context},param=${param},ncMeta=${ncMeta})`);
    const sorts = (
      await Sort.list(context, { viewId: param.viewId }, ncMeta)
    ).filter((s) => (s as any).fk_level_id === param.levelId);
	logger.debug(`<<< Exiting sortListByLevel(context=${context},param=${param},ncMeta=${ncMeta})`);
    return sortBuilder().build(sorts) as SortType[];
  }
}
