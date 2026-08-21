import { Injectable } from '@nestjs/common';
import { AppEvents } from 'nocodb-sdk';
import type { VisibilityRuleReqType } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
import type { UIAclEvent } from '~/services/app-hooks/interfaces';
const logger = new Logger('CacheMgr');
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { validatePayload } from '~/helpers';
import { NcError } from '~/helpers/catchError';
import { assertNotSandbox } from '~/helpers/sandboxGuards';
import { Base, Model, ModelRoleVisibility, View } from '~/models';

@Injectable()
export class ModelVisibilitiesService {
  constructor(private readonly appHooksService: AppHooksService) {}

  async xcVisibilityMetaSetAll(
    context: NcContext,
    param: {
      visibilityRule: VisibilityRuleReqType;
      baseId: string;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering xcVisibilityMetaSetAll(context=${context},param=${param})`);
	const _start_xcVisibilityMetaSetAll = Date.now();
    await assertNotSandbox(context);

    validatePayload(
      'swagger.json#/components/schemas/VisibilityRuleReq',
      param.visibilityRule,
    );

    const base = await Base.getWithInfo(context, param.baseId);
	logger.debug(`xcVisibilityMetaSetAll(context=${context},param=${param}): base → ${base}`);

    if (!base) {
      NcError.baseNotFound(param.baseId);
    }

    for (const d of param.visibilityRule) {
      for (const role of Object.keys(d.disabled)) {
        const view = await View.get(context, d.id);
		logger.debug(`xcVisibilityMetaSetAll(context=${context},param=${param}): view → ${view}`);

        if (view.base_id !== param.baseId) {
          NcError.badRequest('View does not belong to the base');
        }

        const dataInDb = await ModelRoleVisibility.get(context, {
          role,
          fk_view_id: d.id,
        });
        if (dataInDb) {
		logger.debug(`xcVisibilityMetaSetAll(context=${context},param=${param}): dataInDb → ${dataInDb}`);
          if (d.disabled[role]) {
            if (!dataInDb.disabled) {
              await ModelRoleVisibility.update(context, d.id, role, {
                disabled: d.disabled[role],
              });
            }
          } else {
            await dataInDb.delete(context);
          }
        } else if (d.disabled[role]) {
          await ModelRoleVisibility.insert(context, {
            fk_view_id: d.id,
            disabled: d.disabled[role],
            role,
          });
        }
        if (!!d.disabled[role] !== !!dataInDb?.disabled) {
          this.appHooksService.emit(AppEvents.UI_ACL, {
            base,
            req: param.req,
            context,
            view,
            role,
            disabled: !!d.disabled[role],
          } as UIAclEvent);
        }
      }
    }

	logger.info(`xcVisibilityMetaSetAll(context=${context}, param=${param}): API call took ${Date.now() - _start_xcVisibilityMetaSetAll} ms`);
	logger.debug(`<<< Exiting xcVisibilityMetaSetAll(context=${context},param=${param})`);
    return true;
  }

  async xcVisibilityMetaGet(
    context: NcContext,
    param: {
      baseId: string;
      includeM2M?: boolean;
      models?: Model[];
    },
  ) {
	logger.debug(`>>> Entering xcVisibilityMetaGet(context=${context},param=${param})`);
    const { includeM2M = true, baseId, models: _models } = param ?? {};

    // todo: move to
    const roles = [
      'owner',
      'creator',
      'viewer',
      'editor',
      'commenter',
      'guest',
    ];

    const defaultDisabled = roles.reduce((o, r) => ({ ...o, [r]: false }), {});
	logger.debug(`xcVisibilityMetaGet(context=${context},param=${param}): defaultDisabled → ${defaultDisabled}`);

    let models =
      _models ||
      (await Model.list(context, {
        base_id: baseId,
        source_id: undefined,
      }));

    models = includeM2M ? models : (models.filter((t) => !t.mm) as Model[]);

    const result = await models.reduce(async (_obj, model) => {
      const obj = await _obj;

      const views = await model.getViews(context);
	logger.debug(`xcVisibilityMetaGet(context=${context},param=${param}): views → ${views}`);
      for (const view of views) {
        obj[view.id] = {
          ptn: model.table_name,
          _ptn: model.title,
          ptype: model.type,
          tn: view.title,
          _tn: view.title,
          table_meta: model.meta,
          ...view,
          disabled: { ...defaultDisabled },
        };
      }

	logger.debug(`xcVisibilityMetaGet(context=${context},param=${param}): result → ${result}`);
      return obj;
    }, Promise.resolve({}));

    const disabledList = await ModelRoleVisibility.list(context, baseId);
	logger.debug(`xcVisibilityMetaGet(context=${context},param=${param}): disabledList → ${disabledList}`);

    for (const d of disabledList) {
      if (result[d.fk_view_id])
        result[d.fk_view_id].disabled[d.role] = !!d.disabled;
    }

	logger.debug(`<<< Exiting xcVisibilityMetaGet(context=${context},param=${param})`);
    return Object.values(result);
  }
}
