import { isMMOrMMLike, RelationTypes } from 'nocodb-sdk';
import type { BoolType } from 'nocodb-sdk';
import type Filter from '~/models/Filter';
import type { NcContext } from '~/interface/config';
import Model from '~/models/Model';
import Column from '~/models/Column';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';
import { View } from '~/models/index';

export default class LinkToAnotherRecordColumn {
  protected _context: {
    refContext: NcContext;
    mmContext: NcContext;
  };
  protected _parentChildContext: {
    parentContext: NcContext;
    childContext: NcContext;
    refContext: NcContext;
    mmContext: NcContext;
  };

  id: string;

  fk_workspace_id?: string;
  base_id?: string;

  fk_column_id: string;
  fk_child_column_id?: string;
  fk_parent_column_id?: string;
  fk_mm_model_id?: string;
  fk_mm_child_column_id?: string;
  fk_mm_parent_column_id?: string;
  // Per-link ordering (v2 links only). Two system Order columns on the junction
  // table, one grouped by each FK: the "child order" column orders rows within
  // each child (i.e. orders the parents linked to a child), the "parent order"
  // column orders rows within each parent. Null for v1 links / external sources.
  fk_mm_child_order_column_id?: string;
  fk_mm_parent_order_column_id?: string;
  fk_related_model_id?: string;

  // following columns will be only used for cross base link and for normal link, these will be null
  fk_related_base_id?: string;
  fk_mm_base_id?: string;
  fk_related_source_id?: string;
  fk_mm_source_id?: string;

  fk_target_view_id?: string | null;
  fk_display_value_column_id?: string | null;

  dr?: string;
  ur?: string;
  fk_index_name?: string;

  type: 'hm' | 'bt' | 'mm' | 'oo' | 'om' | 'mo';
  virtual: BoolType;

  mmModel?: Model;
  relatedTable?: Model;
  // childModel?: Model;
  // parentModel?: Model;
  mmChildColumn?: Column;
  mmParentColumn?: Column;
  childColumn?: Column;
  parentColumn?: Column;

  filter?: Filter;
  version?: number;

  constructor(data: Partial<LinkToAnotherRecordColumn>) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, {
      virtual: false,
      ...data,
    });
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public async getChildColumn(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Column> {
	logger.debug(`>>> Entering getChildColumn(context=${context},ncMeta=${ncMeta})`);
    const { childContext } = await this.getParentChildContext({
      ...context,
      base_id: this.base_id,
    });
	const _start_getChildColumn = Date.now();
	logger.debug(`>>> Entering getParentChildContext(context=${context},column=${column},ncMeta=${ncMeta})`);
	const _start_getParentChildContext = Date.now();
	logger.info(`getParentChildContext(context=${context}, column=${column}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_getParentChildContext} ms`);
	logger.debug(`<<< Exiting getParentChildContext(context=${context},column=${column},ncMeta=${ncMeta})`);
    return (this.childColumn = await Column.get(
      childContext,
      {
        colId: this.fk_child_column_id,
      },
      ncMeta,
    ));
	logger.debug(`<<< Exiting getChildColumn(context=${context},ncMeta=${ncMeta})`);
  }

  public async getMMChildColumn(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Column> {
	logger.debug(`>>> Entering getMMChildColumn(context=${context},ncMeta=${ncMeta})`);
    const { mmContext } = this.getRelContext({
      ...context,
      base_id: this.base_id,
    });

	const _start_getMMChildColumn = Date.now();
	logger.debug(`>>> Entering getRelContext(context=${context})`);
	logger.debug(`<<< Exiting getRelContext(context=${context})`);
    return (this.mmChildColumn = await Column.get(
      mmContext,
      {
        colId: this.fk_mm_child_column_id,
      },
      ncMeta,
    ));
	logger.info(`getMMChildColumn(context=${context}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_getMMChildColumn} ms`);
  }

  // The junction Order column grouped by the child FK (orders parents per child).
  public async getMMChildOrderColumn(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Column | null> {
	logger.debug(`>>> Entering getMMChildOrderColumn(context=${context},ncMeta=${ncMeta})`);
    if (!this.fk_mm_child_order_column_id) return null;
    const { mmContext } = this.getRelContext({
      ...context,
      base_id: this.base_id,
    });
	logger.debug(`<<< Exiting getMMChildOrderColumn(context=${context},ncMeta=${ncMeta})`);
    return Column.get(
      mmContext,
      { colId: this.fk_mm_child_order_column_id },
      ncMeta,
    );
  }

  // The junction Order column grouped by the parent FK (orders children per parent).
  public async getMMParentOrderColumn(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Column | null> {
	logger.debug(`>>> Entering getMMParentOrderColumn(context=${context},ncMeta=${ncMeta})`);
    if (!this.fk_mm_parent_order_column_id) return null;
    const { mmContext } = this.getRelContext({
      ...context,
      base_id: this.base_id,
    });
	logger.debug(`<<< Exiting getMMParentOrderColumn(context=${context},ncMeta=${ncMeta})`);
    return Column.get(
      mmContext,
      { colId: this.fk_mm_parent_order_column_id },
      ncMeta,
    );
  }

  public async getParentColumn(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Column> {
	logger.debug(`>>> Entering getParentColumn(context=${context},ncMeta=${ncMeta})`);
    const { parentContext } = await this.getParentChildContext({
      ...context,
      base_id: this.base_id,
    });
	const _start_getParentColumn = Date.now();

	logger.info(`getParentColumn(context=${context}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_getParentColumn} ms`);
    return (this.parentColumn = await Column.get(
      parentContext,
      {
        colId: this.fk_parent_column_id,
      },
      ncMeta,
    ));
	logger.debug(`<<< Exiting getParentColumn(context=${context},ncMeta=${ncMeta})`);
  }

  public async getMMParentColumn(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Column> {
	logger.debug(`>>> Entering getMMParentColumn(context=${context},ncMeta=${ncMeta})`);
    const { mmContext } = this.getRelContext({
      ...context,
      base_id: this.base_id,
    });
	const _start_getMMParentColumn = Date.now();
    return (this.mmParentColumn = await Column.get(
      mmContext,
      {
        colId: this.fk_mm_parent_column_id,
      },
      ncMeta,
    ));
	logger.debug(`<<< Exiting getMMParentColumn(context=${context},ncMeta=${ncMeta})`);
  }

  public async getMMModel(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Model> {
	logger.debug(`>>> Entering getMMModel(context=${context},ncMeta=${ncMeta})`);
    // Resolve mmContext relative to THIS link's own base (like getRelatedTable /
    // getMMChildColumn), not the caller's context. Otherwise a caller passing a
    // different base (e.g. a cross-base lookup chain) plus a same-base junction
    // (fk_mm_base_id null) would resolve the junction model in the wrong base
    // and miss it.
    const { mmContext } = this.getRelContext({
      ...context,
      base_id: this.base_id,
    });
    return (this.mmModel = await Model.getByIdOrName(
      mmContext,
      {
        id: this.fk_mm_model_id,
      },
      ncMeta,
    ));
	logger.debug(`<<< Exiting getMMModel(context=${context},ncMeta=${ncMeta})`);
  }

  public async getRelatedTable(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Model> {
	logger.debug(`>>> Entering getRelatedTable(context=${context},ncMeta=${ncMeta})`);
    const { refContext } = this.getRelContext({
      ...context,
      base_id: this.base_id,
    });
    return (this.relatedTable = await Model.getByIdOrName(
      refContext,
      {
        id: this.fk_related_model_id,
      },
      ncMeta,
    ));
	logger.debug(`<<< Exiting getRelatedTable(context=${context},ncMeta=${ncMeta})`);
  }

  public static async insert(
    context: NcContext,
    data: Partial<LinkToAnotherRecordColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},data=${data},ncMeta=${ncMeta})`);
    const insertObj = extractProps(data, [
      'fk_column_id',
      'type',
      'fk_child_column_id',
      'fk_parent_column_id',
      'fk_mm_model_id',
      'fk_mm_child_column_id',
      'fk_mm_parent_column_id',
      'fk_mm_child_order_column_id',
      'fk_mm_parent_order_column_id',
      'fk_target_view_id',
      'fk_display_value_column_id',
      'ur',
      'dr',
      'fk_index_name',
      'fk_related_model_id',
      'virtual',
      'fk_related_base_id',
      'fk_mm_base_id',
      'fk_related_source_id',
      'fk_mm_source_id',
      'version',
    ]);

    await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.COL_RELATIONS,
      insertObj,
    );
	logger.debug(`<<< Exiting insert(context=${context},data=${data},ncMeta=${ncMeta})`);
    return this.read(context, data.fk_column_id, ncMeta);
  }

  async getChildView(
    context: NcContext,
    table: Model = undefined,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering getChildView(context=${context},table=${table},ncMeta=${ncMeta})`);
    if (this.fk_target_view_id) {
      return View.get(context, this.fk_target_view_id, false, ncMeta);
    }
    if (!table?.id) return;
    // Fall back to the table's default view — the first collaborative GRID
    // view (cached) — not the raw index-0 view, which is unordered and can be
    // another user's personal view.
	logger.debug(`<<< Exiting getChildView(context=${context},table=${table},ncMeta=${ncMeta})`);
    return View.getFirstCollaborativeView(context, table.id, ncMeta);
  }

  public static async read(
    context: NcContext,
    columnId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering read(context=${context},columnId=${columnId},ncMeta=${ncMeta})`);
    let colData =
      columnId &&
      (await NocoCache.get(
        context,
        `${CacheScope.COL_RELATION}:${columnId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!colData) {
      colData = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.COL_RELATIONS,
        { fk_column_id: columnId },
      );
      await NocoCache.set(
        context,
        `${CacheScope.COL_RELATION}:${columnId}`,
        colData,
      );
    }
	logger.debug(`<<< Exiting read(context=${context},columnId=${columnId},ncMeta=${ncMeta})`);
    return colData ? new LinkToAnotherRecordColumn(colData) : null;
  }

  static async update(
    _context: NcContext,
    _fk_column_id: string,
    _param: {
      fk_target_view_id?: string | null;
      fk_display_value_column_id?: string | null;
    },
  ) {
	logger.debug(`>>> Entering update(_context=${_context},_fk_column_id=${_fk_column_id},_param=${_param})`);
    // placeholder method
	logger.debug(`<<< Exiting update(_context=${_context},_fk_column_id=${_fk_column_id},_param=${_param})`);
  }

  getRelContext(context: NcContext) {
    if (this._context) {
      return this._context;
    }

    let refContext = context;
    let mmContext = context;

    // if the related table is in different base
    if (
      this.fk_related_base_id &&
      this.fk_related_base_id !== context.base_id
    ) {
      refContext = {
        ...context,
        base_id: this.fk_related_base_id,
        // `permissions` is base-scoped (the request base's, preloaded by
        // middleware). Drop it so visibility checks against the related table
        // resolve the related base's own permissions instead of silently
        // inheriting the request base's — otherwise a cross-base
        // TABLE_VISIBILITY restriction is read against the wrong base, finds no
        // matching rule, and defaults to accessible (leaking the related table).
        permissions: undefined,
      };
    }

    // if the junction table is in different base
    if (this.fk_mm_base_id && this.fk_mm_base_id !== context.base_id) {
      mmContext = {
        ...context,
        base_id: this.fk_mm_base_id,
        // base-scoped — see the refContext note above
        permissions: undefined,
      };
    }

    // propagate cache map
    if (context.cacheMap) {
      refContext.cacheMap = context.cacheMap;
      if (mmContext) mmContext.cacheMap = context.cacheMap;
    }

    return (this._context = {
      refContext,
      mmContext,
    });
  }

  async getParentChildContext(
    context: NcContext,
    column?: Column,
    ncMeta = Noco.ncMeta,
  ) {
    if (this._parentChildContext) {
      return this._parentChildContext;
    }

    const { refContext, mmContext } = this.getRelContext({
      ...context,
      base_id: this.base_id,
    });

    let childContext = context;
    let parentContext = context;

    if (this.fk_related_base_id) {
      const col =
        column ||
        (await Column.get(context, { colId: this.fk_column_id }, ncMeta));

      // V2 om/mo/mm all use junction tables — parent always in related table
      if (isMMOrMMLike(col)) {
        parentContext = refContext;
      } else if (this.type === RelationTypes.HAS_MANY) {
        // hm: child (FK column) belongs to the related table
        childContext = refContext;
      } else if (this.type === RelationTypes.BELONGS_TO) {
        // bt: parent (PK column) belongs to the related table
        parentContext = refContext;
      } else if (this.type === RelationTypes.ONE_TO_ONE) {
        // oo: depends on which side holds the FK
        if (col?.meta?.bt) {
          parentContext = refContext;
        } else {
          childContext = refContext;
        }
      }
    }

    // propagate cache map
    if (context.cacheMap) {
      refContext.cacheMap = context.cacheMap;
      if (mmContext) mmContext.cacheMap = context.cacheMap;
      childContext.cacheMap = context.cacheMap;
      parentContext.cacheMap = context.cacheMap;
    }

    return (this._parentChildContext = {
      childContext,
      parentContext,
      mmContext,
      refContext,
    });
  }

  isCrossBaseLink() {
	logger.debug('>>> Entering isCrossBaseLink()');
	logger.debug('<<< Exiting isCrossBaseLink()');
    return !!(
      (this.fk_related_base_id && this.fk_related_base_id !== this.base_id) ||
      (this.fk_mm_base_id && this.fk_mm_base_id !== this.base_id)
    );
  }
}
