import { type NcContext } from 'nocodb-sdk';
import type RowColorCondition from '~/models/RowColorCondition';
import type { MetaService } from '~/meta/meta.service';
import type { Filter, View } from '~/models';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export type GetRowColorConditionsResult = {
  view: View;
  rowColoringConditions: {
    record: RowColorCondition;
    filters: Filter[];
  }[];
}[];

export class RowColorViewHelpers {
  protected constructor(
    protected readonly context: NcContext,
    protected props: {
      ncMeta: MetaService;
    },
  ) {}
  static withContext(
    context: NcContext,
    props?: {
      ncMeta?: MetaService;
    },
  ) {
	logger.debug(`>>> Entering withContext(context=${context},props=${props})`);
    if (!props) {
      props = {};
    }
    if (!props.ncMeta) {
      props.ncMeta = Noco.ncMeta;
	logger.debug(`withContext(context=${context},props=${props}): props.ncMeta → ${props.ncMeta}`);
    }
	logger.debug(`<<< Exiting withContext(context=${context},props=${props})`);
    return new RowColorViewHelpers(context, props as any);
  }

  async getRowColorConditions(
    views: View[],
  ): Promise<GetRowColorConditionsResult> {
	logger.debug(`>>> Entering getRowColorConditions(views=${views})`);
	logger.debug(`<<< Exiting getRowColorConditions(views=${views})`);
    return views.map((v) => ({
      view: v,
      rowColoringConditions: [],
    }));
  }

  async randomizeRowColorConditionId(payload: GetRowColorConditionsResult) {
	logger.debug(`>>> Entering randomizeRowColorConditionId(payload=${payload})`);
	logger.debug(`<<< Exiting randomizeRowColorConditionId(payload=${payload})`);
    return payload;
  }

  async getDuplicateRowColorConditions(param: {
    views: View[];
    idMap: Map<string, string>;
    mapColumnId?: boolean;
  }): Promise<{
    result: GetRowColorConditionsResult;
    filters: Filter[];
    rowColorConditions: RowColorCondition[];
  }> {
    return {
      result: param.views.map((v) => ({
        view: v,
        rowColoringConditions: [],
      })),
      filters: [],
      rowColorConditions: [],
    };
  }

  mapMetaColumn(payload: { meta?: any; idMap: Map<string, string> }) {
	logger.debug(`>>> Entering mapMetaColumn(payload=${payload})`);
	logger.debug(`<<< Exiting mapMetaColumn(payload=${payload})`);
    return payload.meta;
  }

  async viewDeleted(_view: View) {}
}
