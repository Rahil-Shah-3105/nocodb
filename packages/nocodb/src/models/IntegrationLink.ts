import { nanoid } from 'nanoid';
import type { NcContext } from '~/interface/config';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

export interface IntegrationLinkType {
  id?: string;
  fk_integration_id?: string;
  base_id?: string;
  fk_workspace_id?: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export default class IntegrationLink implements IntegrationLinkType {
  id?: string;
  fk_integration_id?: string;
  base_id?: string;
  fk_workspace_id?: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;

  constructor(body: Partial<IntegrationLinkType>) {
	logger.debug(`>>> Entering constructor(body=${body})`);
    Object.assign(this, body);
	logger.debug(`<<< Exiting constructor(body=${body})`);
  }

  private static getKnex(ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering getKnex(ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting getKnex(ncMeta=${ncMeta})`);
    return ncMeta.knex ?? Noco.ncMeta.knex;
  }

  /**
   * Insert a new integration link (integration → base).
   */
  static async insert(
    _context: NcContext,
    body: Partial<IntegrationLinkType>,
    _ncMeta = Noco.ncMeta,
  ): Promise<IntegrationLink> {
	logger.debug(`>>> Entering insert(_context=${_context},body=${body},_ncMeta=${_ncMeta})`);
    const id = `il_${nanoid(14)}`;
	logger.debug(`insert(_context=${_context},body=${body},_ncMeta=${_ncMeta}): id → ${id}`);

    const insertObj = {
      id,
      fk_integration_id: body.fk_integration_id,
      base_id: body.base_id,
      fk_workspace_id: body.fk_workspace_id,
      created_by: body.created_by,
    };

    await this.getKnex(_ncMeta)(MetaTable.INTEGRATION_LINKS).insert(insertObj);

	logger.debug(`<<< Exiting insert(_context=${_context},body=${body},_ncMeta=${_ncMeta})`);
    return new IntegrationLink(insertObj);
  }

  /**
   * Get a single link by id.
   */
  static async get(
    context: NcContext,
    id: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<IntegrationLink | null> {
    const data = await this.getKnex(_ncMeta)(MetaTable.INTEGRATION_LINKS)
      .where('id', id)
      .first();

    return data ? new IntegrationLink(data) : null;
  }

  /**
   * List all links for a given integration.
   */
  static async listByIntegration(
    context: NcContext,
    integrationId: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<IntegrationLink[]> {
	logger.debug(`>>> Entering listByIntegration(context=${context},integrationId=${integrationId},_ncMeta=${_ncMeta})`);
    const data = await this.getKnex(_ncMeta)(MetaTable.INTEGRATION_LINKS).where(
      'fk_integration_id',
      integrationId,
    );

	logger.debug(`listByIntegration(context=${context},integrationId=${integrationId},_ncMeta=${_ncMeta}): data → ${data}`);
	logger.debug(`<<< Exiting listByIntegration(context=${context},integrationId=${integrationId},_ncMeta=${_ncMeta})`);
    return data.map((d) => new IntegrationLink(d));
  }

  /**
   * List all links for a given base.
   */
  static async listByBase(
    context: NcContext,
    baseId: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<IntegrationLink[]> {
	logger.debug(`>>> Entering listByBase(context=${context},baseId=${baseId},_ncMeta=${_ncMeta})`);
    const data = await this.getKnex(_ncMeta)(MetaTable.INTEGRATION_LINKS).where(
      'base_id',
      baseId,
    );

	logger.debug(`listByBase(context=${context},baseId=${baseId},_ncMeta=${_ncMeta}): data → ${data}`);
	logger.debug(`<<< Exiting listByBase(context=${context},baseId=${baseId},_ncMeta=${_ncMeta})`);
    return data.map((d) => new IntegrationLink(d));
  }

  /**
   * Check if an integration is available to a base.
   *
   * Available if:
   *   - integration.is_restricted = false (unrestricted / legacy / workspace-created)
   *   - OR a link exists for (integration, base)
   *   - OR integration.is_global = true (checked by caller)
   */
  static async isAvailable(
    context: NcContext,
    param: {
      fk_integration_id: string;
      base_id: string;
      is_restricted?: boolean;
    },
    ncMeta = Noco.ncMeta,
  ): Promise<boolean> {
    // If caller already knows is_restricted, use it directly
    if (param.is_restricted === false) {
	logger.debug(`>>> Entering isAvailable(context=${context},param=${param},ncMeta=${ncMeta})`);
      return true;
    }

	const startTime: number = Date.now();
    const knex = this.getKnex(ncMeta);
    const link = await knex(MetaTable.INTEGRATION_LINKS)
      .where({
        fk_integration_id: param.fk_integration_id,
        base_id: param.base_id,
      })
      .first();

	logger.info(`isAvailable(context,param,ncMeta)=${context},${param},${ncMeta}: database operation took ${Date.now() - startTime} ms`);
	logger.debug(`<<< Exiting isAvailable(context=${context},param=${param},ncMeta=${ncMeta})`);
    return !!link;
  }

  /**
   * Delete a specific link (integration + base pair).
   */
  static async deleteByIntegrationAndBase(
    context: NcContext,
    integrationId: string,
    baseId: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<boolean> {
	logger.debug(`>>> Entering deleteByIntegrationAndBase(context=${context},integrationId=${integrationId},baseId=${baseId},_ncMeta=${_ncMeta})`);
    const knex = this.getKnex(_ncMeta);
	logger.debug(`deleteByIntegrationAndBase(context=${context},integrationId=${integrationId},baseId=${baseId},_ncMeta=${_ncMeta}): knex → ${knex}`);
    const link = await knex(MetaTable.INTEGRATION_LINKS)
      .where({
        fk_integration_id: integrationId,
        base_id: baseId,
      })
      .first();

    if (!link) return false;

	logger.debug(`deleteByIntegrationAndBase(context=${context},integrationId=${integrationId},baseId=${baseId},_ncMeta=${_ncMeta}): link → ${link}`);
    await knex(MetaTable.INTEGRATION_LINKS).where('id', link.id).del();

	logger.debug(`<<< Exiting deleteByIntegrationAndBase(context=${context},integrationId=${integrationId},baseId=${baseId},_ncMeta=${_ncMeta})`);
    return true;
  }

  /**
   * Delete all links for a given integration.
   */
  static async deleteByIntegration(
    context: NcContext,
    integrationId: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<void> {
	logger.debug(`>>> Entering deleteByIntegration(context=${context},integrationId=${integrationId},_ncMeta=${_ncMeta})`);
    await this.getKnex(_ncMeta)(MetaTable.INTEGRATION_LINKS)
      .where('fk_integration_id', integrationId)
      .del();
	logger.debug(`<<< Exiting deleteByIntegration(context=${context},integrationId=${integrationId},_ncMeta=${_ncMeta})`);
  }

  /**
   * Delete all links for a given base.
   */
  static async deleteByBase(
    context: NcContext,
    baseId: string,
    _ncMeta = Noco.ncMeta,
  ): Promise<void> {
	logger.debug(`>>> Entering deleteByBase(context=${context},baseId=${baseId},_ncMeta=${_ncMeta})`);
    await this.getKnex(_ncMeta)(MetaTable.INTEGRATION_LINKS)
      .where('base_id', baseId)
      .del();
	logger.debug(`<<< Exiting deleteByBase(context=${context},baseId=${baseId},_ncMeta=${_ncMeta})`);
  }

  /**
   * Replace all links for an integration with a new set of base IDs.
   */
  static async replaceLinksForIntegration(
    context: NcContext,
    param: {
      integrationId: string;
      baseIds: string[];
      workspaceId: string;
      userId: string;
    },
    ncMeta = Noco.ncMeta,
  ): Promise<void> {
    // Delete existing links
    await this.deleteByIntegration(context, param.integrationId, ncMeta);

    // Insert new links
    for (const baseId of param.baseIds) {
	logger.debug(`>>> Entering replaceLinksForIntegration(context=${context},param=${param},ncMeta=${ncMeta})`);
      await this.insert(
        context,
        {
          fk_integration_id: param.integrationId,
          base_id: baseId,
          fk_workspace_id: param.workspaceId,
          created_by: param.userId,
        },
        ncMeta,
      );
		logger.debug(`<<< Exiting replaceLinksForIntegration(context=${context},param=${param},ncMeta=${ncMeta})`);
    }
  }
}
