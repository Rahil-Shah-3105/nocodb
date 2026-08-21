import { Injectable } from '@nestjs/common';
import { DependencyTableType } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import DependencyTracker from '~/models/DependencyTracker';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/catchError';
import {
  Dashboard,
  DateDependency,
  InterfacePage,
  Model,
  Widget,
  Workflow,
} from '~/models';
import { processConcurrently } from '~/utils';

@Injectable()
export class DependencyService {
  async checkDependency(
    context: NcContext,
    params: {
      entityType: string;
      entityId: string;
    },
  ) {
	logger.debug(`>>> Entering checkDependency(context=${context},params=${params})`);
	const _start_checkDependency = Date.now();
    const { entityType, entityId } = params;

    const sourceType = entityType;

    if (!sourceType) {
      NcError.get(context).badRequest(`Invalid entity type: ${entityType}`);
    }

    const breakingChanges = await DependencyTracker.checkBreakingChanges(
      context,
      {
        sourceType: sourceType as any,
        sourceId: entityId,
      },
    );

    const dashboardIds = new Set<string>();
	logger.debug(`checkDependency(context=${context},params=${params}): dashboardIds → ${dashboardIds}`);
    const workflowIds = new Set<string>();
	logger.debug(`checkDependency(context=${context},params=${params}): workflowIds → ${workflowIds}`);
    const dateDependencyIds = new Set<string>();
	logger.debug(`checkDependency(context=${context},params=${params}): dateDependencyIds → ${dateDependencyIds}`);
    const interfacePageIds = new Set<string>();
	logger.debug(`checkDependency(context=${context},params=${params}): interfacePageIds → ${interfacePageIds}`);

    for (const dep of breakingChanges.dependents) {
      if (dep.dependent_type === DependencyTableType.Widget) {
        const widget = await Widget.get(context, dep.dependent_id);
		logger.debug(`checkDependency(context=${context},params=${params}): widget → ${widget}`);
        if (widget?.fk_dashboard_id) {
          dashboardIds.add(widget.fk_dashboard_id);
        }
      } else if (dep.dependent_type === DependencyTableType.Workflow) {
        workflowIds.add(dep.dependent_id);
      } else if (dep.dependent_type === DependencyTableType.DateDependency) {
        dateDependencyIds.add(dep.dependent_id);
      } else if (dep.dependent_type === DependencyTableType.InterfacePage) {
        interfacePageIds.add(dep.dependent_id);
      }
    }

    const [dashboards, workflows, dateDependencyTables, interfacePages] =
      await Promise.all([
        processConcurrently(Array.from(dashboardIds), (id) =>
          Dashboard.get(context, id),
        ),
        processConcurrently(Array.from(workflowIds), (id) =>
          Workflow.get(context, id),
        ),
        processConcurrently(Array.from(dateDependencyIds), async (id) => {
          const rule = await DateDependency.get(context, id);
		logger.debug(`checkDependency(context=${context},params=${params}): rule → ${rule}`);
          if (rule?.fk_model_id) {
            return Model.get(context, rule.fk_model_id);
          }
          return null;
        }),
        processConcurrently(Array.from(interfacePageIds), (id) =>
          InterfacePage.get(context, id),
        ),
      ]);

    const entities: Array<{
      type: DependencyTableType;
      entity: Dashboard | Workflow | Model | InterfacePage;
    }> = [];

    for (const dashboard of dashboards.filter(Boolean)) {
      entities.push({
        type: DependencyTableType.Widget,
        entity: dashboard,
      });
    }

    for (const workflow of workflows.filter(Boolean)) {
      entities.push({
        type: DependencyTableType.Workflow,
        entity: workflow,
      });
    }

    for (const table of dateDependencyTables.filter(Boolean)) {
      entities.push({
        type: DependencyTableType.DateDependency,
        entity: table,
      });
    }

    for (const page of interfacePages.filter(Boolean)) {
      entities.push({
        type: DependencyTableType.InterfacePage,
        entity: page,
      });
    }

    return {
      hasBreakingChanges: breakingChanges.hasBreakingChanges,
      entities,
    };
	logger.debug(`<<< Exiting checkDependency(context=${context},params=${params})`);
  }
}
