import { Injectable, Logger } from '@nestjs/common';
import { IntegrationsType as IntegrationsTypeEnum } from 'nocodb-sdk';
import type { IntegrationReqType, IntegrationsType } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
import type { MetaService } from '~/meta/meta.service';
import { Base, Integration, IntegrationLink } from '~/models';
import { NcBaseError, NcError } from '~/helpers/catchError';
import { MetaTable } from '~/utils/globals';
import Noco from '~/Noco';
import { IntegrationsService } from '~/services/integrations.service';
import { maskKnexConfig } from '~/helpers/responseHelpers';

@Injectable()
export class BaseIntegrationsService {
  protected logger = new Logger(BaseIntegrationsService.name);

  constructor(protected integrationsService: IntegrationsService) {}

  /**
   * List integrations available to a base.
   * Returns integrations that:
   *   - is_restricted = false (unrestricted / legacy), OR
   *   - Have an explicit link to this base, OR
   *   - Are global (env var)
   */
  async listForBase(
    context: NcContext,
    param: {
      baseId: string;
      type?: IntegrationsType;
      subType?: string;
      userId?: string;
    },
  ) {
	logger.debug(`>>> Entering listForBase(context=${context},param=${param})`);
    const base = await Base.get(context, param.baseId);
    if (!base) {
	const _startApi_listForBase = Date.now();
	logger.info(`listForBase(context=${context}, param=${param}): API call took ${Date.now() - _startApi_listForBase} ms`);
      NcError.get(context).baseNotFound(param.baseId);
    }

	logger.debug(`listForBase(context=${context},param=${param}): base → ${base}`);
    const workspaceId = base.fk_workspace_id;

	const startTime: number = Date.now();
    const knex = Noco.ncMeta.knex;
    const integrations = await knex(MetaTable.INTEGRATIONS)
      .select(
        `${MetaTable.INTEGRATIONS}.id`,
        `${MetaTable.INTEGRATIONS}.title`,
        `${MetaTable.INTEGRATIONS}.type`,
        `${MetaTable.INTEGRATIONS}.sub_type`,
        `${MetaTable.INTEGRATIONS}.is_private`,
        `${MetaTable.INTEGRATIONS}.is_global`,
        `${MetaTable.INTEGRATIONS}.is_restricted`,
        `${MetaTable.INTEGRATIONS}.created_by`,
        `${MetaTable.INTEGRATIONS}.meta`,
        `${MetaTable.INTEGRATIONS}.created_at`,
      )
      .where(`${MetaTable.INTEGRATIONS}.fk_workspace_id`, workspaceId)
      .where((qb) => {
        qb.where(`${MetaTable.INTEGRATIONS}.deleted`, false).orWhereNull(
          `${MetaTable.INTEGRATIONS}.deleted`,
        );
      })
      .modify((qb) => {
        if (param.type) {
          qb.where(`${MetaTable.INTEGRATIONS}.type`, param.type);
		logger.debug(`listForBase(context=${context},param=${param}): integrations → ${integrations}`);
        }
        if (param.subType) {
          qb.where(`${MetaTable.INTEGRATIONS}.sub_type`, param.subType);
        }
      });
	logger.info(`listForBase(context,param)=${context},${param}: database operation took ${Date.now() - startTime} ms`);

    // Get integration IDs explicitly linked to this base
    const linkedIntegrationIds = await knex(MetaTable.INTEGRATION_LINKS)
      .select('fk_integration_id')
      .where('base_id', param.baseId)
      .then((rows) => new Set(rows.map((r) => r.fk_integration_id)));

	logger.debug(`listForBase(context=${context},param=${param}): linkedIntegrationIds → ${linkedIntegrationIds}`);
    // Filter: available if unrestricted OR explicitly linked OR global
    // Also exclude private integrations not created by the current user
	logger.debug(`<<< Exiting listForBase(context=${context},param=${param})`);
    return integrations.filter((integration) => {
      if (
        integration.is_private &&
        param.userId &&
        integration.created_by !== param.userId
      ) {
        return false;
      }
      if (integration.is_global) return true;
      if (!integration.is_restricted) return true;
      return linkedIntegrationIds.has(integration.id);
    });
  }

  /**
   * Read a single integration from a base context (with config).
   * Only the creator can see the config; verifies the integration is available to the base.
   */
  async readFromBase(
    context: NcContext,
    param: {
      baseId: string;
      integrationId: string;
      userId?: string;
      includeConfig?: boolean;
    },
  ) {
	logger.debug(`>>> Entering readFromBase(context=${context},param=${param})`);
	const _start_readFromBase = Date.now();
    const integration = await Integration.get(context, param.integrationId);
    if (!integration) {
	logger.debug(`readFromBase(context=${context},param=${param}): integration → ${integration}`);
      NcError.get(context).integrationNotFound(param.integrationId);
    }

    // Verify integration is available to this base
    const isAvailable = await IntegrationLink.isAvailable(context, {
      fk_integration_id: param.integrationId,
      base_id: param.baseId,
      is_restricted: !!integration.is_restricted,
    });

    if (!isAvailable) {
      NcError.get(context).badRequest(
        'Integration is not available to this base.',
      );
    }

    // Clear config unless the caller explicitly requested it AND is allowed to
    // see it. The safe behavior must NOT depend on `includeConfig` being present
    // — otherwise omitting it leaks the raw stored config. Mirrors the
    // workspace-scoped read in integrations.controller.ts.
    if (
      !param.includeConfig ||
      (integration.is_private && param.userId !== integration.created_by)
    ) {
      integration.config = undefined;
    } else {
      integration.config = await integration.getConnectionConfig();
    }

    // Runs only on the decrypted config object (or `undefined`) — never on the
    // raw stored string, so the DB password mask actually takes effect.
    if (integration.type === IntegrationsTypeEnum.Database) {
      maskKnexConfig(integration);
    }

	logger.info(`readFromBase(context=${context}, param=${param}): API call took ${Date.now() - _start_readFromBase} ms`);
	logger.debug(`<<< Exiting readFromBase(context=${context},param=${param})`);
    return integration;
  }

  /**
   * Create an integration from a base context.
   * The integration is workspace-level but marked as restricted
   * and auto-linked to this base only.
   */
  async createFromBase(
    context: NcContext,
    param: {
      baseId: string;
      integration: IntegrationReqType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering createFromBase(context=${context},param=${param})`);
    const workspaceId = context.workspace_id;
    const userId = param.req.user?.id;
	logger.debug(`createFromBase(context=${context},param=${param}): userId → ${userId}`);

    if (!workspaceId) {
      NcError.get(context).badRequest('Workspace ID is required');
    }

    const ncMeta = await (Noco.ncMeta as MetaService).startTransaction();
	logger.debug(`createFromBase(context=${context},param=${param}): ncMeta → ${ncMeta}`);

    try {
      // Delegate to integrationsService.integrationCreate which handles:
      // - validatePayload (swagger schema validation)
      // - SQLite duplicate file check
      // - Title trimming
      // - AppEvents.INTEGRATION_CREATE (audit trail)
      const integration = await this.integrationsService.integrationCreate(
        context,
        {
          workspaceId,
          integration: {
            ...param.integration,
            is_restricted: true,
          },
          req: param.req,
        },
        ncMeta,
      );

	logger.debug(`createFromBase(context=${context},param=${param}): integration → ${integration}`);
      // Auto-link to this base
      await IntegrationLink.insert(
        context,
        {
          fk_integration_id: integration.id,
          base_id: param.baseId,
          fk_workspace_id: workspaceId,
          created_by: userId,
        },
        ncMeta,
      );

      await ncMeta.commit();

	logger.debug(`<<< Exiting createFromBase(context=${context},param=${param})`);
      return integration;
    } catch (e) {
      await ncMeta.rollback(e);
      if (e instanceof NcError || e instanceof NcBaseError) throw e;
      this.logger.error(e.message, e.stack);
      NcError.get(context).internalServerError(
        'Failed to create integration from base',
      );
    }
  }

  /**
   * Update an integration from a base context.
   * Only the creator of the integration can update it.
   */
  async updateFromBase(
    context: NcContext,
    param: {
      baseId: string;
      integrationId: string;
      integration: IntegrationReqType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering updateFromBase(context=${context},param=${param})`);
	const _start_updateFromBase = Date.now();
    const integration = await Integration.get(context, param.integrationId);
    if (!integration) {
      NcError.get(context).integrationNotFound(param.integrationId);
	logger.debug(`updateFromBase(context=${context},param=${param}): integration → ${integration}`);
    }

    // Only the creator can update from base context
    if (integration.created_by !== param.req.user?.id) {
      NcError.get(context).unauthorized(
        'Only the creator can update this integration.',
      );
    }

    // Verify integration is available to this base
    const isAvailable = await IntegrationLink.isAvailable(context, {
      fk_integration_id: param.integrationId,
      base_id: param.baseId,
      is_restricted: !!integration.is_restricted,
    });

    if (!isAvailable) {
      NcError.get(context).badRequest(
        'Integration is not available to this base.',
      );
    }

    return this.integrationsService.integrationUpdate(context, {
      integrationId: param.integrationId,
      integration: param.integration,
      req: param.req,
    });
	logger.info(`updateFromBase(context=${context}, param=${param}): API call took ${Date.now() - _start_updateFromBase} ms`);
  }

  /**
   * Link an existing integration to a base.
   */
  async link(
    context: NcContext,
    param: {
      baseId: string;
      integrationId: string;
      userId: string;
    },
  ) {
	logger.debug(`>>> Entering link(context=${context},param=${param})`);
	const _start_link = Date.now();
    const base = await Base.get(context, param.baseId);
    if (!base) {
	logger.debug(`link(context=${context},param=${param}): base → ${base}`);
      NcError.get(context).baseNotFound(param.baseId);
    }

    const integration = await Integration.get(context, param.integrationId);
	logger.debug(`link(context=${context},param=${param}): integration → ${integration}`);
    if (!integration) {
      NcError.get(context).integrationNotFound(param.integrationId);
    }

    // Verify integration belongs to the same workspace
    if (integration.fk_workspace_id !== base.fk_workspace_id) {
      NcError.get(context).badRequest(
        'Integration does not belong to this workspace.',
      );
    }

    // Check visibility: private integrations can only be linked by their creator
    if (integration.is_private && integration.created_by !== param.userId) {
      NcError.get(context).badRequest(
        'Cannot link a private integration created by another user.',
      );
    }

    // Check if already linked
    const links = await IntegrationLink.listByIntegration(
      context,
      param.integrationId,
    );
    if (links.some((l) => l.base_id === param.baseId)) {
      return { linked: true };
    }

    await IntegrationLink.insert(context, {
      fk_integration_id: param.integrationId,
      base_id: param.baseId,
      fk_workspace_id: base.fk_workspace_id,
      created_by: param.userId,
    });

	logger.info(`link(context=${context}, param=${param}): API call took ${Date.now() - _start_link} ms`);
	logger.debug(`<<< Exiting link(context=${context},param=${param})`);
    return { linked: true };
  }

  /**
   * Unlink an integration from a base.
   */
  async unlink(
    context: NcContext,
    param: {
      baseId: string;
      integrationId: string;
    },
  ) {
	logger.debug(`>>> Entering unlink(context=${context},param=${param})`);
    const deleted = await IntegrationLink.deleteByIntegrationAndBase(
      context,
      param.integrationId,
      param.baseId,
    );

    if (!deleted) {
      NcError.get(context).badRequest(
        'Integration is not linked to this base.',
      );
    }

	logger.debug(`<<< Exiting unlink(context=${context},param=${param})`);
    return { unlinked: true };
  }

  /**
   * List bases linked to a specific integration.
   * (Workspace-admin endpoint)
   */
  async linkedBaseList(
    context: NcContext,
    param: {
      integrationId: string;
    },
  ) {
	logger.debug(`>>> Entering linkedBaseList(context=${context},param=${param})`);
    const integration = await Integration.get(context, param.integrationId);
    if (!integration) {
	const _startApi_linkedBaseList = Date.now();
	logger.info(`linkedBaseList(context=${context}, param=${param}): API call took ${Date.now() - _startApi_linkedBaseList} ms`);
      NcError.get(context).integrationNotFound(param.integrationId);
    }

	logger.debug(`linkedBaseList(context=${context},param=${param}): integration → ${integration}`);
    if (!integration.is_restricted) {
      return { all_bases: true, bases: [] };
    }

    const links = await IntegrationLink.listByIntegration(
      context,
      param.integrationId,
    );

    const baseIds = links.map((l) => l.base_id).filter(Boolean) as string[];
	logger.debug(`linkedBaseList(context=${context},param=${param}): baseIds → ${baseIds}`);

    const bases: { id: string; title: string }[] = [];

    if (baseIds.length) {
      const knex = Noco.ncMeta.knex;
      const rows = await knex(MetaTable.PROJECT)
        .select('id', 'title')
        .whereIn('id', baseIds);

      for (const row of rows) {
		logger.debug(`linkedBaseList(context=${context},param=${param}): rows → ${rows}`);
        bases.push({ id: row.id, title: row.title });
      }
    }
	logger.info(`linkedBaseList(context,param)=${context},${param}: database operation took ${Date.now() - startTime} ms`);

	logger.debug(`<<< Exiting linkedBaseList(context=${context},param=${param})`);
    return { all_bases: false, bases };
  }

  /**
   * Replace base assignments for an integration.
   * (Workspace-admin endpoint)
   *
   * - { all_bases: true } → set is_restricted = false, delete all links
   * - { base_ids: [...] } → set is_restricted = true, replace links
   */
  async updateLinkedBases(
    context: NcContext,
    param: {
      integrationId: string;
      allBases?: boolean;
      baseIds?: string[];
      userId: string;
    },
  ) {
	logger.debug(`>>> Entering updateLinkedBases(context=${context},param=${param})`);
	const _start_updateLinkedBases = Date.now();
    const integration = await Integration.get(context, param.integrationId);
    if (!integration) {
	logger.debug(`updateLinkedBases(context=${context},param=${param}): integration → ${integration}`);
      NcError.get(context).integrationNotFound(param.integrationId);
    }

    // Validate before opening a transaction — otherwise falling through to
    // the bad-request throw below would leak an open trx.
    if (!param.allBases && !param.baseIds?.length) {
      NcError.get(context).badRequest(
        'Either all_bases or base_ids must be provided.',
      );
    }

    const ncMeta = await (Noco.ncMeta as MetaService).startTransaction();
	logger.debug(`updateLinkedBases(context=${context},param=${param}): ncMeta → ${ncMeta}`);

    try {
      if (param.allBases) {
        // Delete all links + set unrestricted
        await IntegrationLink.deleteByIntegration(
          context,
          param.integrationId,
          ncMeta,
        );
        await Integration.updateIntegration(
          context,
          param.integrationId,
          { is_restricted: false },
          ncMeta,
        );
        await ncMeta.commit();
        return { all_bases: true };
      }

      // Set restricted + replace links
      await Integration.updateIntegration(
        context,
        param.integrationId,
        { is_restricted: true },
        ncMeta,
      );
      await IntegrationLink.replaceLinksForIntegration(
        context,
        {
          integrationId: param.integrationId,
          baseIds: param.baseIds,
          workspaceId: integration.fk_workspace_id,
          userId: param.userId,
        },
        ncMeta,
      );
      await ncMeta.commit();
	logger.info(`updateLinkedBases(context=${context}, param=${param}): API call took ${Date.now() - _start_updateLinkedBases} ms`);
	logger.debug(`<<< Exiting updateLinkedBases(context=${context},param=${param})`);
      return { all_bases: false, base_ids: param.baseIds };
    } catch (e) {
      await ncMeta.rollback(e);
      if (e instanceof NcError || e instanceof NcBaseError) throw e;
      this.logger.error(e.message, e.stack);
      NcError.get(context).internalServerError('Failed to update linked bases');
    }
  }
}
