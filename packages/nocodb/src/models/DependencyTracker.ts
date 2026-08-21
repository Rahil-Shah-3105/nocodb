import { DependencyTableType } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';
import { dependencySlotMapper } from '~/helpers/DependencySlotMapper';

export interface DependencyTrackerType {
  id?: string;
  fk_workspace_id?: string;
  base_id?: string;
  source_type: DependencyTableType;
  source_id: string;
  dependent_type: DependencyTableType;
  dependent_id: string;
  created_at?: string;
  updated_at?: string;
}

/**
 * Hydrated fields for each DependencyTableType
 * These match the mappings defined in DependencySlotMapper
 */
export interface WorkflowDependencyFields {
  nodeType?: string;
  triggerId?: string;
  nextSyncAt?: Date | string;
  path?: string;
  nodeId?: string;
  activationState?: Record<string, any>;
}

export interface WidgetDependencyFields {
  path?: string;
}

export interface GeneralDependencyFields {}

/**
 * Map DependencyTableType to its hydrated fields
 */
export type DependencyFieldsMap = {
  [DependencyTableType.Workflow]: WorkflowDependencyFields;
  [DependencyTableType.Widget]: WidgetDependencyFields;
  [DependencyTableType.Column]: GeneralDependencyFields;
  [DependencyTableType.Model]: GeneralDependencyFields;
  [DependencyTableType.View]: GeneralDependencyFields;
  [DependencyTableType.DateDependency]: GeneralDependencyFields;
  [DependencyTableType.Bookmark]: GeneralDependencyFields;
  [DependencyTableType.InterfacePage]: WidgetDependencyFields;
};

/**
 * Generic hydrated dependency type with type parameter
 * T specifies which DependencyTableType to use for hydrated fields
 */
export type HydratedDependencyTrackerType<
  T extends DependencyTableType = DependencyTableType,
> = DependencyTrackerType & DependencyFieldsMap[T];

export interface DependencyInfo {
  id: string;
  path?: string;
}

export interface WorkflowDependencyInfo extends DependencyInfo {
  nodeType?: string;
  nodeId?: string;
  triggerId?: string;
  nextSyncAt?: Date | string;
  activationState?: Record<string, any>;
}

export interface Dependencies {
  columns?: DependencyInfo[];
  models?: DependencyInfo[];
  views?: DependencyInfo[];
  pages?: DependencyInfo[];
}

export type WidgetDependencies = Dependencies;

export interface WorkflowDependencies {
  columns?: WorkflowDependencyInfo[];
  models?: WorkflowDependencyInfo[];
  views?: WorkflowDependencyInfo[];
  workflows?: WorkflowDependencyInfo[];
}

export default class DependencyTracker implements DependencyTrackerType {
  id: string;
  fk_workspace_id: string;
  base_id: string;
  source_type: DependencyTableType;
  source_id: string;
  dependent_type: DependencyTableType;
  dependent_id: string;
  created_at: string;
  updated_at: string;

  constructor(data: DependencyTrackerType) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  /**
   * Track dependencies - type-safe overloads
   */
  public static async trackDependencies(
    context: NcContext,
    dependentType: DependencyTableType.Widget,
    dependentId: string,
    dependencies: WidgetDependencies,
    ncMeta?: any,
    ignoreClear?: boolean,
  ): Promise<void>;

  public static async trackDependencies(
    context: NcContext,
    dependentType: DependencyTableType.Workflow,
    dependentId: string,
    dependencies: WorkflowDependencies,
    ncMeta?: any,
    ignoreClear?: boolean,
  ): Promise<void>;

  public static async trackDependencies(
    context: NcContext,
    dependentType: DependencyTableType.DateDependency,
    dependentId: string,
    dependencies: Dependencies,
    ncMeta?: any,
    ignoreClear?: boolean,
  ): Promise<void>;

  public static async trackDependencies(
    context: NcContext,
    dependentType: DependencyTableType.Bookmark,
    dependentId: string,
    dependencies: Dependencies,
    ncMeta?: any,
    ignoreClear?: boolean,
  ): Promise<void>;

  public static async trackDependencies(
    context: NcContext,
    dependentType: DependencyTableType.InterfacePage,
    dependentId: string,
    dependencies: Dependencies,
    ncMeta?: any,
    ignoreClear?: boolean,
  ): Promise<void>;

  public static async trackDependencies(
    context: NcContext,
    dependentType: DependencyTableType,
    dependentId: string,
    dependencies: Dependencies | WidgetDependencies | WorkflowDependencies,
    ncMeta = Noco.ncMeta,
    ignoreClear?: boolean,
  ): Promise<void> {
    if (!ignoreClear) {
	logger.debug(`>>> Entering trackDependencies(context=${context},dependentType=${dependentType},dependentId=${dependentId},dependencies=${dependencies},ncMeta=${ncMeta},ignoreClear=${ignoreClear})`);
      await this.clearDependencies(context, dependentType, dependentId, ncMeta);
    }

    const deps: any[] = [];

    const sourceTypes: Array<{
      key: 'columns' | 'models' | 'views' | 'workflows' | 'pages';
      type: DependencyTableType;
    }> = [
      { key: 'columns', type: DependencyTableType.Column },
      {
        key: 'models',
        type: DependencyTableType.Model,
      },
      { key: 'views', type: DependencyTableType.View },
      { key: 'workflows', type: DependencyTableType.Workflow },
      { key: 'pages', type: DependencyTableType.InterfacePage },
    ];

    for (const { key, type } of sourceTypes) {
      const items = dependencies[key];
      if (items) {
        for (const item of items) {
          const queryableFields = this.extractQueryableFields(
            dependentType,
            item,
          );

          deps.push({
            fk_workspace_id: context.workspace_id,
            base_id: context.base_id,
            source_type: type,
            source_id: item.id,
            dependent_type: dependentType,
            dependent_id: dependentId,
            ...queryableFields,
          });
        }
      }
    }

    if (deps.length > 0) {
	logger.debug(`<<< Exiting trackDependencies(context=${context},dependentType=${dependentType},dependentId=${dependentId},dependencies=${dependencies},ncMeta=${ncMeta},ignoreClear=${ignoreClear})`);
      await ncMeta.bulkMetaInsert(
        context.workspace_id,
        context.base_id,
        MetaTable.DEPENDENCY_TRACKER,
        deps,
      );
    }
  }

  /**
   * Generic method to clear all dependencies for a dependent
   */
  public static async clearDependencies(
    context: NcContext,
    dependentType: DependencyTableType,
    dependentId: string,
    ncMeta = Noco.ncMeta,
  ): Promise<void> {
	logger.debug(`>>> Entering clearDependencies(context=${context},dependentType=${dependentType},dependentId=${dependentId},ncMeta=${ncMeta})`);
    await ncMeta.metaDelete(
      context.workspace_id,
      context.base_id,
      MetaTable.DEPENDENCY_TRACKER,
      {
        dependent_type: dependentType,
        dependent_id: dependentId,
      },
    );
	logger.debug(`<<< Exiting clearDependencies(context=${context},dependentType=${dependentType},dependentId=${dependentId},ncMeta=${ncMeta})`);
  }

  /**
   * Clear all dependency rows for a base (used on base hard-delete).
   */
  public static async deleteByBaseId(
    context: NcContext,
    baseId: string,
    ncMeta = Noco.ncMeta,
  ): Promise<void> {
	logger.debug(`>>> Entering deleteByBaseId(context=${context},baseId=${baseId},ncMeta=${ncMeta})`);
    await ncMeta.metaDelete(
      context.workspace_id,
      context.base_id,
      MetaTable.DEPENDENCY_TRACKER,
      {
        base_id: baseId,
      },
    );
	logger.debug(`<<< Exiting deleteByBaseId(context=${context},baseId=${baseId},ncMeta=${ncMeta})`);
  }

  /**
   * Get dependencies with filters based on dependent type - type-safe overloads
   */
  public static async getDependentsBySource<T extends DependencyTableType>(
    context: NcContext,
    sourceType: T,
    sourceId: string,
    options: {
      dependentType: DependencyTableType.Workflow;
      dependentId?: string;
      nodeType?: string;
    },
    ncMeta?: any,
  ): Promise<HydratedDependencyTrackerType<T>[]>;

  public static async getDependentsBySource<T extends DependencyTableType>(
    context: NcContext,
    sourceType: T,
    sourceId: string,
    options?: {
      dependentType?: DependencyTableType;
      dependentId?: string;
      nodeType?: string;
    },
    ncMeta = Noco.ncMeta,
  ): Promise<HydratedDependencyTrackerType<T>[]> {
    const condition: any = {
      source_type: sourceType,
      source_id: sourceId,
    };

    if (options?.dependentType) {
	logger.debug(`>>> Entering getDependentsBySource(context=${context},sourceType=${sourceType},sourceId=${sourceId},options=${options},ncMeta=${ncMeta})`);
      condition.dependent_type = options.dependentType;

	logger.debug(`getDependentsBySource(context=${context},sourceType=${sourceType},sourceId=${sourceId},options=${options},ncMeta=${ncMeta}): condition.dependent_type → ${condition.dependent_type}`);
      if (options.dependentType === DependencyTableType.Workflow) {
        if (options.dependentId) {
          condition.dependent_id = options.dependentId;
		logger.debug(`getDependentsBySource(context=${context},sourceType=${sourceType},sourceId=${sourceId},options=${options},ncMeta=${ncMeta}): condition.dependent_id → ${condition.dependent_id}`);
        }

        if (options.nodeType) {
          const slotId = dependencySlotMapper.getSlotId(
            options.dependentType,
            'nodeType',
          );
          if (slotId) condition[slotId] = options.nodeType;
        }
      }
    }

    const results = await ncMeta.metaList2(
      context.workspace_id,
      context.base_id,
      MetaTable.DEPENDENCY_TRACKER,
      { condition },
    );

	logger.debug(`getDependentsBySource(context=${context},sourceType=${sourceType},sourceId=${sourceId},options=${options},ncMeta=${ncMeta}): results → ${results}`);
    // Hydrate results with logical field names
    return results.map((record) => {
      if (record.dependent_type) {
        const hydratedFields = this.hydrateQueryableFields(
          record.dependent_type,
          record,
        );

        // Remove internal storage fields
        const { queryable_field_0, queryable_field_1, meta, ...cleanRecord } =
          record;

		logger.debug(`<<< Exiting getDependentsBySource(context=${context},sourceType=${sourceType},sourceId=${sourceId},options=${options},ncMeta=${ncMeta})`);
        return { ...cleanRecord, ...hydratedFields };
      }
      return record;
    });
  }

  /**
   * Check if deleting a source would break any dependents
   */
  public static async checkBreakingChanges(
    context: NcContext,
    {
      sourceType,
      sourceId,
    }: {
      sourceType: DependencyTableType;
      sourceId: string;
    },
    ncMeta = Noco.ncMeta,
  ): Promise<{
    hasBreakingChanges: boolean;
    affected: Array<{ type: DependencyTableType; id: string }>;
    dependents: HydratedDependencyTrackerType[];
  }> {
    const dependents = await this.getDependentsBySource(
      context,
      sourceType,
      sourceId,
      undefined,
      ncMeta,
    );

    const affectedMap = new Map<string, DependencyTableType>();
	logger.debug(`checkBreakingChanges(context=${context},ncMeta=${ncMeta}): affectedMap → ${affectedMap}`);

    for (const dep of dependents) {
	logger.debug(`>>> Entering checkBreakingChanges(context=${context},ncMeta=${ncMeta})`);
      affectedMap.set(dep.dependent_id, dep.dependent_type);
    }

    return {
      hasBreakingChanges: dependents.length > 0,
      affected: Array.from(affectedMap.entries()).map(([id, type]) => ({
        type,
        id,
      })),
      dependents,
    };
	logger.debug(`<<< Exiting checkBreakingChanges(context=${context},ncMeta=${ncMeta})`);
  }

  /**
   * Recursively find all transitive dependents of a source.
   */
  public static async getTransitiveDependents(
    context: NcContext,
    sourceType: DependencyTableType,
    sourceId: string,
    maxDepth: number = 10,
    ncMeta = Noco.ncMeta,
  ): Promise<
    Array<
      HydratedDependencyTrackerType & {
        depth: number;
        dependencyPath: string[];
      }
    >
  > {
    const visited = new Set<string>();
	logger.debug(`getTransitiveDependents(context=${context},sourceType=${sourceType},sourceId=${sourceId},maxDepth=${maxDepth},ncMeta=${ncMeta}): visited → ${visited}`);
    const result: Array<
      HydratedDependencyTrackerType & {
        depth: number;
        dependencyPath: string[];
      }
    > = [];

    // FIXME:recursive CTE for optimization
    const createKey = (type: DependencyTableType, id: string) =>
      `${type}:${id}`;

    const traverse = async (
      currentType: DependencyTableType,
      currentId: string,
      depth: number,
      pathSoFar: string[],
    ): Promise<void> => {
	logger.debug(`>>> Entering getTransitiveDependents(context=${context},sourceType=${sourceType},sourceId=${sourceId},maxDepth=${maxDepth},ncMeta=${ncMeta})`);
      if (depth > maxDepth) {
        return;
      }
	logger.debug(`>>> Entering traverse(currentType=${currentType},currentId=${currentId},depth=${depth},pathSoFar=${pathSoFar})`);

      const key = createKey(currentType, currentId);
	logger.warn(`traverse(currentType=${currentType},currentId=${currentId},depth=${depth},pathSoFar=${pathSoFar}): key → ${key}`);
      if (visited.has(key)) {
        return;
      }
      visited.add(key);

      const directDependents = await this.getDependentsBySource(
        context,
        currentType,
        currentId,
        undefined,
        ncMeta,
      );

      for (const dep of directDependents) {
        const depKey = createKey(dep.dependent_type, dep.dependent_id);
		logger.debug(`traverse(currentType=${currentType},currentId=${currentId},depth=${depth},pathSoFar=${pathSoFar}): depKey → ${depKey}`);
        const currentPath = [...pathSoFar, depKey];

        if (!visited.has(depKey)) {
          result.push({
            ...dep,
            depth,
            dependencyPath: currentPath,
          });

          if (
            dep.dependent_type === DependencyTableType.Column ||
            dep.dependent_type === DependencyTableType.Model ||
            dep.dependent_type === DependencyTableType.View
          ) {
			logger.debug(`<<< Exiting traverse(currentType=${currentType},currentId=${currentId},depth=${depth},pathSoFar=${pathSoFar})`);
            await traverse(
              dep.dependent_type,
              dep.dependent_id,
              depth + 1,
              currentPath,
            );
          }
        }
      }
    };

    await traverse(sourceType, sourceId, 1, [createKey(sourceType, sourceId)]);

	logger.debug(`<<< Exiting getTransitiveDependents(context=${context},sourceType=${sourceType},sourceId=${sourceId},maxDepth=${maxDepth},ncMeta=${ncMeta})`);
    return result;
  }

  /**
   * Check breaking changes including transitive dependencies.
   */
  public static async checkTransitiveBreakingChanges(
    context: NcContext,
    sourceType: DependencyTableType,
    sourceId: string,
    ncMeta = Noco.ncMeta,
  ): Promise<{
    hasBreakingChanges: boolean;
    affected: Array<{
      type: DependencyTableType;
      id: string;
      depth: number;
      path: string[];
    }>;
    totalAffected: number;
  }> {
    const transitiveDeps = await this.getTransitiveDependents(
      context,
      sourceType,
      sourceId,
      10,
      ncMeta,
    );

    const affectedMap = new Map<
      string,
      { type: DependencyTableType; id: string; depth: number; path: string[] }
    >();

    for (const dep of transitiveDeps) {
	logger.debug(`>>> Entering checkTransitiveBreakingChanges(context=${context},sourceType=${sourceType},sourceId=${sourceId},ncMeta=${ncMeta})`);
      if (!affectedMap.has(dep.dependent_id)) {
        affectedMap.set(dep.dependent_id, {
          type: dep.dependent_type,
          id: dep.dependent_id,
          depth: dep.depth,
          path: dep.dependencyPath,
        });
      }
    }

    return {
      hasBreakingChanges: transitiveDeps.length > 0,
      affected: Array.from(affectedMap.values()),
      totalAffected: transitiveDeps.length,
    };
	logger.debug(`<<< Exiting checkTransitiveBreakingChanges(context=${context},sourceType=${sourceType},sourceId=${sourceId},ncMeta=${ncMeta})`);
  }

  /**
   * Internal: Extract queryable fields from dependency info based on dependent type
   */
  private static extractQueryableFields(
    dependentType: DependencyTableType,
    item: DependencyInfo,
  ): Record<string, any> {
	logger.debug(`>>> Entering extractQueryableFields(dependentType=${dependentType},item=${item})`);
	logger.debug(`<<< Exiting extractQueryableFields(dependentType=${dependentType},item=${item})`);
    return dependencySlotMapper.extractSlotFields(dependentType, item);
  }

  /**
   * Internal: Hydrate queryable fields back to logical names
   */
  private static hydrateQueryableFields(
    dependentType: DependencyTableType,
    record: any,
  ): Record<string, any> {
	logger.debug(`>>> Entering hydrateQueryableFields(dependentType=${dependentType},record=${record})`);
	logger.debug(`<<< Exiting hydrateQueryableFields(dependentType=${dependentType},record=${record})`);
    return dependencySlotMapper.hydrateSlotFields(dependentType, record);
  }
}
