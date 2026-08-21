import { type NcContext } from 'nocodb-sdk';
import type CustomKnex from '~/db/CustomKnex';
import type { LinkUnlinkRequest } from '~/db/links/types';
const logger = new Logger('CacheMgr');
import { getBaseModelSqlFromModelId } from '~/helpers/dbHelpers';
import { Column, Model } from '~/models';

export class LinksRequestHandler {
  async validateLinkRequest(
    _context: NcContext,
    payload: LinkUnlinkRequest,
    _knex: CustomKnex,
  ) {
	logger.debug(`>>> Entering validateLinkRequest(_context=${_context},payload=${payload},_knex=${_knex})`);
	logger.debug(`<<< Exiting validateLinkRequest(_context=${_context},payload=${payload},_knex=${_knex})`);
    return payload;
  }

  async generateLinkRequest(
    context: NcContext,
    payload: Omit<LinkUnlinkRequest, 'unlinks'> & { replaceMode?: boolean },
    _knex?: CustomKnex,
  ) {
	logger.debug(`>>> Entering generateLinkRequest(context=${context},payload=${payload},_knex=${_knex})`);
	const _start_generateLinkRequest = Date.now();
    const column =
      payload.column ??
      (await Column.get(context, { colId: payload.columnId }));
    const model = payload.model ?? (await Model.get(context, payload.modelId));
	logger.debug(`generateLinkRequest(context=${context},payload=${payload},_knex=${_knex}): model → ${model}`);
    const colOptions =
      payload.colOptions ?? (await column.getColOptions(context));

    const baseModel =
      payload.baseModel ??
	logger.debug(`<<< Exiting generateLinkRequest(context=${context},payload=${payload},_knex=${_knex})`);
      (await getBaseModelSqlFromModelId({
        modelId: payload.modelId,
        context,
      }));
    return {
      ...payload,
      colOptions,
      baseModel,
      column,
      model,
    };
  }

  async handle(
    _context: NcContext,
    _payload: LinkUnlinkRequest,
    _knex?: CustomKnex,
  ) {}
}
