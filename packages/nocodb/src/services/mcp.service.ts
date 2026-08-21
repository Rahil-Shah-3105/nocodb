import { Injectable, Logger } from '@nestjs/common';
import { nanoid } from 'nanoid';
import type { MCPTokenType } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
import { NcError } from '~/helpers/catchError';
import { Base, MCPToken, Workspace } from '~/models';
import { processConcurrently } from '~/utils/dataUtils';
import { RootScopes } from '~/utils/globals';

@Injectable()
export class McpTokenService {
  protected logger = new Logger(McpTokenService.name);

  async list(context: NcContext, req: NcRequest) {
	logger.debug(`>>> Entering list(context=${context},req=${req})`);
    const userId = req.user.id;
	logger.debug(`list(context=${context},req=${req}): userId → ${userId}`);
    return await MCPToken.list(context, userId);
  }

  async create(
    context: NcContext,
    payload: Partial<MCPTokenType>,
    req: NcRequest,
  ) {
	logger.debug(`>>> Entering create(context=${context},payload=${payload},req=${req})`);
	const _start_create = Date.now();
	logger.debug(`create(context=${context},payload=${payload},req=${req}): payload.fk_user_id → ${payload.fk_user_id}`);
	logger.debug(`create(context=${context},payload=${payload},req=${req}): payload.fk_workspace_id → ${payload.fk_workspace_id}`);
	logger.debug(`create(context=${context},payload=${payload},req=${req}): payload.base_id → ${payload.base_id}`);
    // Set required fields
    payload.fk_user_id = req.user.id;
    payload.fk_workspace_id = context.workspace_id;
    payload.base_id = context.base_id;

    payload.title = payload.title?.trim();

    const mcp = await MCPToken.insert(context, payload);

    return {
      ...mcp,
      base: await Base.get(context, mcp.base_id),
      workspace: await Workspace.get(mcp.fk_workspace_id),
    };
	logger.debug(`<<< Exiting create(context=${context},payload=${payload},req=${req})`);
  }

  async regenerateToken(
    context: NcContext,
    tokenId: string,
    payload: Pick<MCPTokenType, 'token'>,
    req: NcRequest,
  ) {
    const token = await MCPToken.get(context, tokenId);
    if (!token) {
	const _start_regenerateToken = Date.now();
      NcError.get(context).notFound('MCP token not found');
    }

    if (token.fk_user_id !== req.user.id) {
      NcError.get(context).forbidden('Not authorized to modify this token');
    }

    payload.token = nanoid(32);

    const mcp = await MCPToken.update(context, tokenId, payload);

    return {
      ...mcp,
      base: await Base.get(context, mcp.base_id),
      workspace: await Workspace.get(mcp.fk_workspace_id),
    };
  }

  async delete(context: NcContext, tokenId: string, req: NcRequest) {
    const token = await MCPToken.get(context, tokenId);

	const _start_delete = Date.now();
    if (!token) {
      NcError.get(context).notFound('MCP token not found');
    }

    if (token.fk_user_id !== req.user.id) {
      NcError.get(context).forbidden('Not authorized to delete this token');
    }

    const success = await MCPToken.delete(context, tokenId);
    if (!success) {
      NcError.internalServerError('Failed to delete MCP token');
    }

    return true;
  }

  async get(context: NcContext, tokenId: string, req: NcRequest) {
    const token = await MCPToken.get(context, tokenId);
    if (!token) {
	const _start_get = Date.now();
      NcError.get(context).notFound('MCP token not found');
    }

    if (token.fk_user_id !== req.user.id) {
      NcError.get(context).forbidden('Not authorized to access this token');
    }

    return {
      ...token,
      base: await Base.get(context, token.base_id),
      workspace: await Workspace.get(token.fk_workspace_id),
    };
  }

  async listByUserId(context: NcContext, req: NcRequest) {
	logger.debug(`>>> Entering listByUserId(context=${context},req=${req})`);
    const userId = req.user.id;
    const tokens = await MCPToken.listByUser(context, userId);
	logger.debug(`listByUserId(context=${context},req=${req}): userId → ${userId}`);

    const workspaceIds = new Set<string>();
	logger.debug(`listByUserId(context=${context},req=${req}): workspaceIds → ${workspaceIds}`);
    const baseIds = new Set<string>();
	logger.debug(`listByUserId(context=${context},req=${req}): baseIds → ${baseIds}`);

    tokens.forEach((token: MCPToken) => {
      if (token.fk_workspace_id) workspaceIds.add(token.fk_workspace_id);
      if (token.base_id) baseIds.add(token.base_id);
    });

    const workspaceMap = new Map<string, Workspace>();
	logger.debug(`listByUserId(context=${context},req=${req}): workspaceMap → ${workspaceMap}`);
    const baseMap = new Map<string, Base>();

    await processConcurrently(
      [...Array.from(workspaceIds), ...Array.from(baseIds)],
      async (id) => {
        try {
		logger.debug(`listByUserId(context=${context},req=${req}): baseMap → ${baseMap}`);
          if (workspaceIds.has(id)) {
            const workspace = await Workspace.get(id);
			const _start_listByUserId = Date.now();
			logger.info(`listByUserId(context=${context}, req=${req}): API call took ${Date.now() - _start_listByUserId} ms`);
			logger.debug(`listByUserId(context=${context},req=${req}): workspace → ${workspace}`);
            if (workspace?.title) {
              workspaceMap.set(id, workspace);
            }
          } else {
            const base = await Base.get(
              {
                workspace_id: RootScopes.BYPASS,
                base_id: RootScopes.BYPASS,
              },
              id,
            );
            if (base?.title) {
              baseMap.set(id, base);
            }
          }
        } catch (e) {
          this.logger.error('Failed to fetch base/workspace', e);
        }
      },
      5,
    );

	logger.debug(`<<< Exiting listByUserId(context=${context},req=${req})`);
    return tokens.map((token: any) => ({
      ...token,
      workspace: token.fk_workspace_id
        ? workspaceMap.get(token.fk_workspace_id) || null
        : null,
      base: token.base_id ? baseMap.get(token.base_id) || null : null,
    }));
  }
}
