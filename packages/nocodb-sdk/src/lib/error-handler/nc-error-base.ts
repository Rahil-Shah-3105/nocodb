import { BaseType, SourceType } from '../Api';
import {
  BadRequestV2,
  MetaError,
  NcErrorArgs,
  NotAllowed,
  NotFound,
  OptionsNotExistsError,
  SsoError,
  TestConnectionError,
  UnprocessableEntity,
} from '../error/nc-base.error';
import {
  CreditsExhaustedDetailsType,
  NcErrorType,
  PlanLimitExceededDetailsType,
} from '../globals';
import {
  HigherPlan,
  PlanFeatureAddonMessages,
  PlanFeatureTypes,
  PlanFeatureUpgradeMessages,
} from '../payment';
import UITypes from '../UITypes';
import logger from "../../utils/logger.js";
import { NcErrorCodexManager } from './nc-error-codex-manager';

export class NcErrorBase {
  constructor() {
	logger.debug('>>> Entering constructor()');
    this._errorCodex = new NcErrorCodexManager();
	logger.debug('<<< Exiting constructor()');
  }
  protected _errorCodex: NcErrorCodexManager;
  get errorCodex() {
	logger.debug('>>> Entering errorCodex()');
	logger.debug('<<< Exiting errorCodex()');
    return this._errorCodex;
  }

  authenticationRequired(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering authenticationRequired(args=${args})`);
	logger.debug(`<<< Exiting authenticationRequired(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_AUTHENTICATION_REQUIRED,
      args
    );
  }

  apiTokenNotAllowed(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering apiTokenNotAllowed(args=${args})`);
	logger.debug(`<<< Exiting apiTokenNotAllowed(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_API_TOKEN_NOT_ALLOWED,
      args
    );
  }

  workspaceNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering workspaceNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting workspaceNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_WORKSPACE_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  orgNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering orgNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting orgNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_ORG_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  columnAssociatedWithLink(_id: string, args: NcErrorArgs): never {
	logger.debug(`>>> Entering columnAssociatedWithLink(_id=${_id},args=${args})`);
	logger.debug(`<<< Exiting columnAssociatedWithLink(_id=${_id},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_COLUMN_ASSOCIATED_WITH_LINK,
      args
    );
  }

  tableAssociatedWithLink(_id: string, args: NcErrorArgs): never {
	logger.debug(`>>> Entering tableAssociatedWithLink(_id=${_id},args=${args})`);
	logger.debug(`<<< Exiting tableAssociatedWithLink(_id=${_id},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_TABLE_ASSOCIATED_WITH_LINK,
      args
    );
  }

  viewColumnNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering viewColumnNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting viewColumnNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_VIEW_COLUMN_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  baseNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering baseNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting baseNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_BASE_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  trashNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering trashNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting trashNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_TRASH_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  parentInTrash(parentType: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering parentInTrash(parentType=${parentType},args=${args})`);
	logger.debug(`<<< Exiting parentInTrash(parentType=${parentType},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_PARENT_IN_TRASH, {
      params: parentType,
      ...args,
    });
  }

  dashboardNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering dashboardNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting dashboardNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_DASHBOARD_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  interfaceNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering interfaceNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting interfaceNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INTERFACE_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  interfacePageNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering interfacePageNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INTERFACE_PAGE_NOT_FOUND,
      {
        params: id,
        ...args,
      }
    );
	logger.debug(`<<< Exiting interfacePageNotFound(id=${id},args=${args})`);
  }

  /**
   * Write op attempted while previewing an interface as another USER — the
   * dedicated type lets the UI tell "you are previewing" apart from a real
   * permission denial.
   */
  interfacePreviewWriteBlocked(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering interfacePreviewWriteBlocked(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INTERFACE_PREVIEW_WRITE_BLOCKED,
      {
        ...args,
      }
    );
	logger.debug(`<<< Exiting interfacePreviewWriteBlocked(args=${args})`);
  }

  chatSessionNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering chatSessionNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_CHAT_SESSION_NOT_FOUND,
      {
        params: id,
        ...args,
      }
    );
	logger.debug(`<<< Exiting chatSessionNotFound(id=${id},args=${args})`);
  }

  chatMessageNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering chatMessageNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_CHAT_MESSAGE_NOT_FOUND,
      {
        params: id,
        ...args,
      }
    );
	logger.debug(`<<< Exiting chatMessageNotFound(id=${id},args=${args})`);
  }

  workflowNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering workflowNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting workflowNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_WORKFLOW_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  widgetNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering widgetNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting widgetNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_WIDGET_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  viewSectionNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering viewSectionNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_VIEW_SECTION_NOT_FOUND,
      {
        params: id,
        ...args,
      }
    );
	logger.debug(`<<< Exiting viewSectionNotFound(id=${id},args=${args})`);
  }

  baseSectionNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering baseSectionNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_BASE_SECTION_NOT_FOUND,
      {
        params: id,
        ...args,
      }
    );
	logger.debug(`<<< Exiting baseSectionNotFound(id=${id},args=${args})`);
  }

  apiClientNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering apiClientNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting apiClientNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_API_CLIENT_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  sourceNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering sourceNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting sourceNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_SOURCE_NOT_FOUND, {
      params: id,
      ...args,
    });
  }
  noSourcesFound(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering noSourcesFound(args=${args})`);
	logger.debug(`<<< Exiting noSourcesFound(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_DATA_SOURCES_NOT_FOUND,
      args
    );
  }

  tableNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering tableNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting tableNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_TABLE_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  userNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering userNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting userNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_USER_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  teamNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering teamNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting teamNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_TEAM_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  viewNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering viewNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting viewNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_VIEW_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  filterNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering filterNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting filterNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_FILTER_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  hookNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering hookNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting hookNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_HOOK_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  genericNotFound(resource: string, id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering genericNotFound(resource=${resource},id=${id},args=${args})`);
	logger.debug(`<<< Exiting genericNotFound(resource=${resource},id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_GENERIC_NOT_FOUND, {
      params: [resource, id],
      ...args,
    });
  }

  requiredFieldMissing(field: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering requiredFieldMissing(field=${field},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_REQUIRED_FIELD_MISSING,
      {
        params: field,
        ...args,
      }
    );
	logger.debug(`<<< Exiting requiredFieldMissing(field=${field},args=${args})`);
  }

  duplicateRecord(id: string | string[], args?: NcErrorArgs): never {
	logger.debug(`>>> Entering duplicateRecord(id=${id},args=${args})`);
	logger.debug(`<<< Exiting duplicateRecord(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_DUPLICATE_RECORD, {
      params: id,
      ...args,
    });
  }

  fieldNotFound(
    param:
      | string
      | {
          field: string;
          onSection?: string;
        }
      | null
      | undefined,
    args?: NcErrorArgs
  ): never {
    let message = '';
	logger.debug(`fieldNotFound(param=${param},args=${args}): message → ${message}`);
    if (typeof param === 'string') {
      message = `'${param}'`;
    } else if (param && typeof param === 'object') {
      const onSection = param.onSection ? ` on ${param.onSection}` : '';
	logger.debug(`fieldNotFound(param=${param},args=${args}): onSection → ${onSection}`);
      message = `'${param.field ?? 'unknown'}'${onSection}`;
    } else {
      message = `'unknown'`;
    }
    throw this.errorCodex.generateError(NcErrorType.ERR_FIELD_NOT_FOUND, {
      params: message,
      ...args,
    });
  }

  extensionNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering extensionNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting extensionNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_EXTENSION_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  invalidOffsetValue(offset: string | number, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidOffsetValue(offset=${offset},args=${args})`);
	logger.debug(`<<< Exiting invalidOffsetValue(offset=${offset},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INVALID_OFFSET_VALUE, {
      params: `${offset}`,
      ...args,
    });
  }
  invalidPageValue(page: string | number, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidPageValue(page=${page},args=${args})`);
	logger.debug(`<<< Exiting invalidPageValue(page=${page},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INVALID_PAGE_VALUE, {
      params: `${page}`,
      ...args,
    });
  }

  invalidPrimaryKey(value: any, pkColumn: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidPrimaryKey(value=${value},pkColumn=${pkColumn},args=${args})`);
	logger.debug(`<<< Exiting invalidPrimaryKey(value=${value},pkColumn=${pkColumn},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INVALID_PK_VALUE, {
      params: [value, pkColumn],
      ...args,
    });
  }

  invalidLimitValue(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidLimitValue(args=${args})`);
	logger.debug(`<<< Exiting invalidLimitValue(args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INVALID_LIMIT_VALUE, {
      ...args,
    });
  }

  invalidFilter(filter: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidFilter(filter=${filter},args=${args})`);
	logger.debug(`<<< Exiting invalidFilter(filter=${filter},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INVALID_FILTER, {
      params: filter,
      ...args,
    });
  }

  invalidValueForField(
    payload:
      | string
      | { value: string; column: string; type: UITypes; reason?: string },
    args?: NcErrorArgs
  ): never {
    const withReason =
      typeof payload === 'object' && payload.reason
        ? `, reason: ${payload.reason}`
        : ``;
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INVALID_VALUE_FOR_FIELD,
      {
        params:
          typeof payload === 'string'
            ? payload
            : `Invalid value '${payload.value}' for type '${payload.type}' on column '${payload.column}'${withReason}`,
        ...args,
      }
    );
  }

  unsupportedFilterOperation(operation: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering unsupportedFilterOperation(operation=${operation},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_UNSUPPORTED_FILTER_OPERATION,
      {
        params: operation,
        ...args,
      }
    );
	logger.debug(`<<< Exiting unsupportedFilterOperation(operation=${operation},args=${args})`);
  }

  valueLengthExceedLimit(
    payload: {
      column: string;
      type: UITypes;
      length: number;
      maxLength: number;
    },
    args?: NcErrorArgs
  ): never {
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INVALID_VALUE_FOR_FIELD,
      {
        params: `Value length '${payload.length}' is exceeding allowed limit '${payload.maxLength}' for type '${payload.type}' on column '${payload.column}'`,
        ...args,
      }
    );
  }

  invalidSharedViewPassword(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidSharedViewPassword(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INVALID_SHARED_VIEW_PASSWORD,
      {
        ...args,
      }
    );
	logger.debug(`<<< Exiting invalidSharedViewPassword(args=${args})`);
  }

  invalidSharedDashboardPassword(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidSharedDashboardPassword(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SHARED_DASHBOARD_PASSWORD_INVALID,
      {
        ...args,
      }
    );
	logger.debug(`<<< Exiting invalidSharedDashboardPassword(args=${args})`);
  }

  invalidSharedInterfacePagePassword(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidSharedInterfacePagePassword(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SHARED_INTERFACE_PAGE_PASSWORD_INVALID,
      {
        ...args,
      }
    );
	logger.debug(`<<< Exiting invalidSharedInterfacePagePassword(args=${args})`);
  }

  invalidAttachmentJson(payload: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidAttachmentJson(payload=${payload},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INVALID_ATTACHMENT_JSON,
      {
        params: payload,
        ...args,
      }
    );
	logger.debug(`<<< Exiting invalidAttachmentJson(payload=${payload},args=${args})`);
  }

  notImplemented(feature: string = 'Feature', args?: NcErrorArgs): never {
	logger.debug(`>>> Entering notImplemented(feature=${feature},args=${args})`);
	logger.debug(`<<< Exiting notImplemented(feature=${feature},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_NOT_IMPLEMENTED, {
      params: feature,
      ...args,
    });
  }

  internalServerError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering internalServerError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting internalServerError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INTERNAL_SERVER, {
      params: message,
      ...args,
    });
  }

  systemMisconfigured(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering systemMisconfigured(message=${message},args=${args})`);
	logger.debug(`<<< Exiting systemMisconfigured(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_SYSTEM_MISCONFIGURED, {
      params: message,
      ...args,
    });
  }

  formulaError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering formulaError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting formulaError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_FORMULA, {
      params: message,
      ...args,
    });
  }

  formulaCircularRefError(message?: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering formulaCircularRefError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_CIRCULAR_REF_IN_FORMULA,
      {
        params: message ?? 'Circular reference detected in formula',
        ...args,
      }
    );
	logger.debug(`<<< Exiting formulaCircularRefError(message=${message},args=${args})`);
  }

  unauthorized(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering unauthorized(message=${message},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_AUTHENTICATION_REQUIRED,
      {
        params: message,
        ...args,
      }
    );
	logger.debug(`<<< Exiting unauthorized(message=${message},args=${args})`);
  }

  forbidden(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering forbidden(message=${message},args=${args})`);
	logger.debug(`<<< Exiting forbidden(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_FORBIDDEN, {
      params: message,
      ...args,
    });
  }

  insufficientPrivilege(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering insufficientPrivilege(message=${message},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INSUFFICIENT_PRIVILEGE,
      {
        params: message,
        ...args,
      }
    );
	logger.debug(`<<< Exiting insufficientPrivilege(message=${message},args=${args})`);
  }

  sourceDataReadOnly(name: string) {
	logger.debug(`>>> Entering sourceDataReadOnly(name=${name})`);
    this.forbidden(`Source '${name}' is read-only`);
	logger.debug(`<<< Exiting sourceDataReadOnly(name=${name})`);
  }

  sourceMetaReadOnly(name: string) {
	logger.debug(`>>> Entering sourceMetaReadOnly(name=${name})`);
    this.forbidden(`Source '${name}' schema is read-only`);
	logger.debug(`<<< Exiting sourceMetaReadOnly(name=${name})`);
  }

  systemFieldNonModifiable(): never {
	logger.debug('>>> Entering systemFieldNonModifiable()');
	logger.debug('<<< Exiting systemFieldNonModifiable()');
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SYSTEM_FIELD_NON_MODIFIABLE,
      {}
    );
  }

  integrationNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering integrationNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting integrationNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INTEGRATION_NOT_FOUND, {
      params: id,
      ...(args || {}),
    });
  }

  syncConfigNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering syncConfigNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting syncConfigNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_SYNC_CONFIG_NOT_FOUND, {
      params: id,
      ...(args || {}),
    });
  }

  cannotCalculateIntermediateOrderError(): never {
	logger.debug('>>> Entering cannotCalculateIntermediateOrderError()');
	logger.debug('<<< Exiting cannotCalculateIntermediateOrderError()');
    throw this.errorCodex.generateError(
      NcErrorType.ERR_CANNOT_CALCULATE_INTERMEDIATE_ORDER,
      {}
    );
  }

  reorderFailed(): never {
	logger.debug('>>> Entering reorderFailed()');
	logger.debug('<<< Exiting reorderFailed()');
    throw this.errorCodex.generateError(NcErrorType.ERR_REORDER_FAILED, {});
  }

  integrationLinkedWithMultiple(
    bases: BaseType[],
    sources: SourceType[],
    args?: NcErrorArgs
  ): never {
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INTEGRATION_LINKED_WITH_BASES,
      {
        params: bases.map((s) => s.title).join(', '),
        details: {
          bases: bases.map((b) => {
            return {
              id: b.id,
              title: b.title,
            };
          }),
          sources: sources.map((s) => {
            return {
              id: s.id,
              base_id: s.base_id,
              title: s.alias,
            };
          }),
        },
        ...(args || {}),
      }
    );
  }

  invalidAttachmentUploadScope(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidAttachmentUploadScope(args=${args})`);
	logger.debug(`<<< Exiting invalidAttachmentUploadScope(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INVALID_ATTACHMENT_UPLOAD_SCOPE,
      args
    );
  }

  webhookError(message?: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering webhookError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting webhookError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_WEBHOOK_ERROR, {
      params: message,
      ...args,
    });
  }

  invalidWebhookUrl(url: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidWebhookUrl(url=${url},args=${args})`);
	logger.debug(`<<< Exiting invalidWebhookUrl(url=${url},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_WEBHOOK_URL_INVALID, {
      ...args,
      params: `Invalid URl ${url || ''}`,
    });
  }

  planLimitExceeded(
    message: string,
    details: Omit<PlanLimitExceededDetailsType, 'higherPlan'>,
    args?: NcErrorArgs
  ): never {
	logger.debug(`>>> Entering planLimitExceeded(message=${message},details=${details},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_PLAN_LIMIT_EXCEEDED, {
      params: message,
      ...args,
      details: {
        ...details,
        ...(details?.plan ? { higherPlan: HigherPlan[details.plan] } : {}),
      },
    });
  }

  creditPackNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering creditPackNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting creditPackNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_CREDIT_PACK_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  creditsExhausted(
    details?: CreditsExhaustedDetailsType,
    args?: NcErrorArgs
  ): never {
    throw this.errorCodex.generateError(NcErrorType.ERR_CREDITS_EXHAUSTED, {
      ...args,
      details,
    });
  }

  duplicateAlias(
    param: {
      type: 'table' | 'column' | 'view';
      alias: string;
      base: string;
      label?: string;
      additionalTrace?: Record<string, string>;
    },
    args?: NcErrorArgs
  ): never {
    const stackTrace = [
      ...Object.keys(param.additionalTrace ?? {}).map(
        (key) => `${key} '${param.additionalTrace[key]}'`
      ),
      `base '${param.base}'`,
    ].join(', ');
    throw this.errorCodex.generateError(NcErrorType.ERR_DUPLICATE_IN_ALIAS, {
      params: `Duplicate ${param.type} ${param.label ?? 'alias'} '${
        param.alias
      }' at ${stackTrace}`,
      ...args,
    });
  }

  allowedOnlySSOAccess(ncWorkspaceId: string): never {
	logger.debug(`>>> Entering allowedOnlySSOAccess(ncWorkspaceId=${ncWorkspaceId})`);
	logger.debug(`<<< Exiting allowedOnlySSOAccess(ncWorkspaceId=${ncWorkspaceId})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_SSO_LOGIN_REQUIRED, {
      params: ncWorkspaceId,
    });
  }
  allowedOnlySSOGeneratedToken(ncWorkspaceId: string): never {
	logger.debug(`>>> Entering allowedOnlySSOGeneratedToken(ncWorkspaceId=${ncWorkspaceId})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SSO_GENERATED_TOKEN_REQUIRED,
      {
        params: ncWorkspaceId,
      }
    );
	logger.debug(`<<< Exiting allowedOnlySSOGeneratedToken(ncWorkspaceId=${ncWorkspaceId})`);
  }
  mfaSetupRequired(ncWorkspaceId: string): never {
	logger.debug(`>>> Entering mfaSetupRequired(ncWorkspaceId=${ncWorkspaceId})`);
	logger.debug(`<<< Exiting mfaSetupRequired(ncWorkspaceId=${ncWorkspaceId})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_MFA_SETUP_REQUIRED, {
      params: ncWorkspaceId,
    });
  }
  maxPayloadLimitExceeded(limit: number, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering maxPayloadLimitExceeded(limit=${limit},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_MAX_PAYLOAD_LIMIT_EXCEEDED,
      {
        params: limit.toString(),
        ...args,
      }
    );
	logger.debug(`<<< Exiting maxPayloadLimitExceeded(limit=${limit},args=${args})`);
  }
  baseUserError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering baseUserError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting baseUserError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_BASE_COLLABORATION, {
      params: message,
      ...args,
    });
  }

  orgUserError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering orgUserError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting orgUserError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_ORG_USER, {
      params: message,
      ...args,
    });
  }

  tableError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering tableError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting tableError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_TABLE_OP_FAILED, {
      params: message,
      ...args,
    });
  }

  columnError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering columnError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting columnError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_COLUMN_OP_FAILED, {
      params: message,
      ...args,
    });
  }

  baseError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering baseError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting baseError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_BASE_OP_FAILED, {
      params: message,
      ...args,
    });
  }

  maxWorkspaceLimitReached(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering maxWorkspaceLimitReached(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_MAX_WORKSPACE_LIMIT_REACHED,
      {
        ...args,
      }
    );
	logger.debug(`<<< Exiting maxWorkspaceLimitReached(args=${args})`);
  }

  pluginTestError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering pluginTestError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting pluginTestError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_TEST_PLUGIN_FAILED, {
      params: message,
      ...args,
    });
  }

  relationFieldNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering relationFieldNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_RELATION_FIELD_NOT_FOUND,
      {
        params: id,
        ...args,
      }
    );
	logger.debug(`<<< Exiting relationFieldNotFound(id=${id},args=${args})`);
  }

  unSupportedRelation(relation: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering unSupportedRelation(relation=${relation},args=${args})`);
	logger.debug(`<<< Exiting unSupportedRelation(relation=${relation},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_UNSUPPORTED_RELATION, {
      params: `Relation ${relation} is not supported`,
      ...args,
    });
  }

  // for nc-sql-executor, the error returned is possible to be an Error object
  // thus `error.message` is needed to access it
  externalError(error: string | Error, args?: NcErrorArgs): never {
    let message: string = '';
    if (['string'].includes(typeof error)) {
	logger.debug(`>>> Entering externalError(error=${error},args=${args})`);
      message = `${error}`;
    } else if (typeof error === 'object') {
      if (error.message) {
        message = error.message;
      } else {
        // we log the error if we don't know the schema yet
        console.log(
          `Unknown error schema from nc-sql-executor: ${JSON.stringify(error)}`
        );
      }
    }
    if (!message || message === '') {
      // generic error message to prevent programmatic error to propagate to UI
      message = 'Error when executing query in external data source';
	logger.debug(`<<< Exiting externalError(error=${error},args=${args})`);
    }
    throw this.errorCodex.generateError(
      NcErrorType.ERR_IN_EXTERNAL_DATA_SOURCE,
      {
        params: message,
        ...args,
      }
    );
  }

  externalTimeOut(message?: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering externalTimeOut(message=${message},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_EXTERNAL_DATA_SOURCE_TIMEOUT,
      {
        params: message,
        ...args,
      }
    );
	logger.debug(`<<< Exiting externalTimeOut(message=${message},args=${args})`);
  }
  prohibitedSyncTableOperation(
    param: {
      modelName: string;
      operation: 'insert' | 'update' | 'delete' | 'create_form_view';
    },
    args?: NcErrorArgs
  ): never {
    let message = '';
    switch (param.operation) {
      case 'insert':
      case 'update':
      case 'delete':
        message = `Prohibited data insert / update / delete operation on synced table ${param.modelName}`;
        break;
      case 'create_form_view':
        message = `Form view creation is not supported for synced table ${param.modelName}`;
		logger.debug(`prohibitedSyncTableOperation(param=${param},args=${args}): message → ${message}`);
        break;
    }
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SYNC_TABLE_OPERATION_PROHIBITED,
      {
        params: message,
        ...args,
      }
    );
  }
  featureNotSupported(
    props: {
      feature: PlanFeatureTypes;
      isOnPrem?: boolean;
    },
    args?: NcErrorArgs
  ) {
    // Add-on-only: no plan tier grants it, so skip the upgrade prefix entirely.
    // On-prem entitlement is signed into the license key, hence sales-assisted.
    const addonMessage = PlanFeatureAddonMessages[props.feature];
    if (addonMessage) {
      throw this.errorCodex.generateError(
        NcErrorType.ERR_FEATURE_NOT_SUPPORTED,
        {
          params: props.isOnPrem
            ? `${addonMessage} Contact sales to add it to your license.`
            : `${addonMessage} Add it from your workspace billing settings.`,
          ...args,
        }
      );
    }

    if (props.isOnPrem) {
      throw this.errorCodex.generateError(
        NcErrorType.ERR_FEATURE_NOT_SUPPORTED,
        {
          params: `Please upgrade your license ${
            PlanFeatureUpgradeMessages[props.feature] ?? 'to use this feature.'
          }`,
          ...args,
        }
      );
    }

    throw this.errorCodex.generateError(NcErrorType.ERR_FEATURE_NOT_SUPPORTED, {
      params: `Upgrade to a higher plan ${
        PlanFeatureUpgradeMessages[props.feature] ?? 'to use this feature.'
      }`,
      ...args,
    });
  }

  invalidRequestBody(message: string): never {
	logger.debug(`>>> Entering invalidRequestBody(message=${message})`);
	logger.debug(`<<< Exiting invalidRequestBody(message=${message})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_INVALID_REQUEST_BODY, {
      params: message,
    });
  }

  unprocessableEntity(message = 'Unprocessable entity'): never {
	logger.debug(`>>> Entering unprocessableEntity(message=${message})`);
	logger.debug(`<<< Exiting unprocessableEntity(message=${message})`);
    throw new UnprocessableEntity(message);
  }

  testConnectionError(message = 'Unprocessable entity', code?: string): never {
	logger.debug(`>>> Entering testConnectionError(message=${message},code=${code})`);
	logger.debug(`<<< Exiting testConnectionError(message=${message},code=${code})`);
    throw new TestConnectionError(message, code);
  }

  notAllowed(message = 'Not allowed'): never {
	logger.debug(`>>> Entering notAllowed(message=${message})`);
	logger.debug(`<<< Exiting notAllowed(message=${message})`);
    throw new NotAllowed(message);
  }

  emailDomainNotAllowed(domain: string): never {
	logger.debug(`>>> Entering emailDomainNotAllowed(domain=${domain})`);
	logger.debug(`<<< Exiting emailDomainNotAllowed(domain=${domain})`);
    throw new SsoError(
      `Email domain ${domain} is not allowed for this organization`
    );
  }

  metaError(param: { message: string; sql: string }): never {
	logger.debug(`>>> Entering metaError(param=${param})`);
	logger.debug(`<<< Exiting metaError(param=${param})`);
    throw new MetaError(param);
  }

  notFound(message = 'Not found'): never {
	logger.debug(`>>> Entering notFound(message=${message})`);
	logger.debug(`<<< Exiting notFound(message=${message})`);
    throw new NotFound(message);
  }

  badRequest(message): never {
	logger.debug(`>>> Entering badRequest(message=${message})`);
	logger.debug(`<<< Exiting badRequest(message=${message})`);
    throw new BadRequestV2(message);
  }

  tooManyRequests(message?: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering tooManyRequests(message=${message},args=${args})`);
	logger.debug(`<<< Exiting tooManyRequests(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_TOO_MANY_REQUESTS, {
      customMessage: message,
      ...args,
    });
  }

  optionsNotExists(props: {
    columnTitle: string;
    options: string[];
    validOptions: string[];
  }): never {
    throw new OptionsNotExistsError(props);
  }

  outOfSync(message: string): never {
	logger.debug(`>>> Entering outOfSync(message=${message})`);
	logger.debug(`<<< Exiting outOfSync(message=${message})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_OUT_OF_SYNC, {
      params: message,
    });
  }

  filterVerificationFailed(errors: string[]): never {
	logger.debug(`>>> Entering filterVerificationFailed(errors=${errors})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_FILTER_VERIFICATION_FAILED,
      {
        params: errors.join(', '),
      }
    );
	logger.debug(`<<< Exiting filterVerificationFailed(errors=${errors})`);
  }
  storageFileCreateError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering storageFileCreateError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting storageFileCreateError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_STORAGE_FILE_CREATE, {
      params: message,
      ...args,
    });
  }

  storageFileReadError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering storageFileReadError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting storageFileReadError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_STORAGE_FILE_READ, {
      params: message,
      ...args,
    });
  }

  storageFileDeleteError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering storageFileDeleteError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting storageFileDeleteError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_STORAGE_FILE_DELETE, {
      params: message,
      ...args,
    });
  }

  storageFileStreamError(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering storageFileStreamError(message=${message},args=${args})`);
	logger.debug(`<<< Exiting storageFileStreamError(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_STORAGE_FILE_STREAM, {
      params: message,
      ...args,
    });
  }
  subscriptionAlreadyExists(
    workspaceOrOrgId: string,
    args?: NcErrorArgs
  ): never {
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SUBSCRIPTION_ALREADY_EXISTS,
      {
        params: workspaceOrOrgId,
        ...args,
      }
    );
  }

  subscriptionNotFound(workspaceOrOrgId: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering subscriptionNotFound(workspaceOrOrgId=${workspaceOrOrgId},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SUBSCRIPTION_NOT_FOUND,
      {
        params: workspaceOrOrgId,
        ...args,
      }
    );
	logger.debug(`<<< Exiting subscriptionNotFound(workspaceOrOrgId=${workspaceOrOrgId},args=${args})`);
  }

  planNotAvailable(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering planNotAvailable(args=${args})`);
	logger.debug(`<<< Exiting planNotAvailable(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_PLAN_NOT_AVAILABLE,
      args
    );
  }

  seatCountMismatch(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering seatCountMismatch(args=${args})`);
	logger.debug(`<<< Exiting seatCountMismatch(args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_SEAT_COUNT_MISMATCH, {
      params: 'There was a mismatch in the seat count, please try again',
      ...args,
    });
  }

  invalidPaymentPayload(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering invalidPaymentPayload(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INVALID_PAYMENT_PAYLOAD,
      {
        params: 'Invalid payment payload',
        ...args,
      }
    );
	logger.debug(`<<< Exiting invalidPaymentPayload(args=${args})`);
  }

  stripeCustomerNotFound(customerId: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering stripeCustomerNotFound(customerId=${customerId},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_STRIPE_CUSTOMER_NOT_FOUND,
      {
        params: customerId,
        ...args,
      }
    );
	logger.debug(`<<< Exiting stripeCustomerNotFound(customerId=${customerId},args=${args})`);
  }

  stripeSubscriptionNotFound(
    subscriptionId: string,
    args?: NcErrorArgs
  ): never {
    throw this.errorCodex.generateError(
      NcErrorType.ERR_STRIPE_SUBSCRIPTION_NOT_FOUND,
      {
        params: subscriptionId,
        ...args,
      }
    );
  }

  subscriptionOwnershipMismatch(
    entity: 'workspace' | 'org',
    args?: NcErrorArgs
  ): never {
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SUBSCRIPTION_OWNERSHIP_MISMATCH,
      {
        params: `Subscription does not belong to the ${entity}`,
        ...args,
      }
    );
  }

  internalCustomerNotSupported(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering internalCustomerNotSupported(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_INTERNAL_CUSTOMER_NOT_SUPPORTED,
      {
        params: 'Internal customer not supported',
        ...args,
      }
    );
	logger.debug(`<<< Exiting internalCustomerNotSupported(args=${args})`);
  }

  subscriptionCreateFailed(message: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering subscriptionCreateFailed(message=${message},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SUBSCRIPTION_CREATE_FAILED,
      {
        params: message,
        ...args,
      }
    );
	logger.debug(`<<< Exiting subscriptionCreateFailed(message=${message},args=${args})`);
  }

  stripeWebhookVerificationFailed(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering stripeWebhookVerificationFailed(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_STRIPE_WEBHOOK_VERIFICATION_FAILED,
      {
        params: 'Webhook signature verification failed',
        ...args,
      }
    );
	logger.debug(`<<< Exiting stripeWebhookVerificationFailed(args=${args})`);
  }
  planAlreadyExists(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering planAlreadyExists(id=${id},args=${args})`);
	logger.debug(`<<< Exiting planAlreadyExists(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_PLAN_ALREADY_EXISTS, {
      params: id,
      ...args,
    });
  }

  workflowEmptyNode(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering workflowEmptyNode(args=${args})`);
	logger.debug(`<<< Exiting workflowEmptyNode(args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_WORKFLOW_EMPTY_NODE, {
      ...args,
    });
  }

  workflowTriggerNodeNotFound(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering workflowTriggerNodeNotFound(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_WORKFLOW_TRIGGER_NODE_NOT_FOUND,
      {
        ...args,
      }
    );
	logger.debug(`<<< Exiting workflowTriggerNodeNotFound(args=${args})`);
  }

  workflowNodeExecutionFailed(
    nodeTitle: string,
    error: string,
    args?: NcErrorArgs
  ): never {
    throw this.errorCodex.generateError(
      NcErrorType.ERR_WORKFLOW_NODE_EXECUTION_FAILED,
      {
        params: `Node "${nodeTitle}" failed: ${error}`,
        ...args,
      }
    );
  }

  workflowWaitingExecutions(count: number, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering workflowWaitingExecutions(count=${count},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_WORKFLOW_WAITING_EXECUTIONS,
      {
        params: count.toString(),
        ...args,
      }
    );
	logger.debug(`<<< Exiting workflowWaitingExecutions(count=${count},args=${args})`);
  }

  workflowMaxIterationsExceeded(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering workflowMaxIterationsExceeded(args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_WORKFLOW_MAX_ITERATIONS_EXCEEDED,
      {
        ...args,
      }
    );
	logger.debug(`<<< Exiting workflowMaxIterationsExceeded(args=${args})`);
  }

  workflowNodeNotFound(nodeTitle: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering workflowNodeNotFound(nodeTitle=${nodeTitle},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_WORKFLOW_NODE_NOT_FOUND,
      {
        params: `Node "${nodeTitle}" not found`,
        ...args,
      }
    );
	logger.debug(`<<< Exiting workflowNodeNotFound(nodeTitle=${nodeTitle},args=${args})`);
  }

  scriptNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering scriptNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting scriptNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_SCRIPT_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  rlsPolicyNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering rlsPolicyNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting rlsPolicyNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_RLS_POLICY_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  tableSyncNotFound(id: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering tableSyncNotFound(id=${id},args=${args})`);
	logger.debug(`<<< Exiting tableSyncNotFound(id=${id},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_TABLE_SYNC_NOT_FOUND, {
      params: id,
      ...args,
    });
  }

  tableTrashNotSupported(tableTitle: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering tableTrashNotSupported(tableTitle=${tableTitle},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_TABLE_TRASH_NOT_SUPPORTED,
      {
        params: tableTitle,
        ...args,
      }
    );
	logger.debug(`<<< Exiting tableTrashNotSupported(tableTitle=${tableTitle},args=${args})`);
  }

  recordRestoreConflict(details: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering recordRestoreConflict(details=${details},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_RECORD_RESTORE_CONFLICT,
      {
        params: details,
        ...args,
      }
    );
	logger.debug(`<<< Exiting recordRestoreConflict(details=${details},args=${args})`);
  }

  recordNotTrashed(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering recordNotTrashed(args=${args})`);
	logger.debug(`<<< Exiting recordNotTrashed(args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_RECORD_NOT_TRASHED, {
      ...args,
    });
  }

  trashBatchLimitExceeded(limit: number, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering trashBatchLimitExceeded(limit=${limit},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_TRASH_BATCH_LIMIT_EXCEEDED,
      {
        params: limit.toString(),
        ...args,
      }
    );
	logger.debug(`<<< Exiting trashBatchLimitExceeded(limit=${limit},args=${args})`);
  }

  methodNotAllowed(method: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering methodNotAllowed(method=${method},args=${args})`);
	logger.debug(`<<< Exiting methodNotAllowed(method=${method},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_METHOD_NOT_ALLOWED, {
      params: `${method} method not allowed`,
      ...args,
    });
  }

  licenseRequired(feature?: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering licenseRequired(feature=${feature},args=${args})`);
	logger.debug(`<<< Exiting licenseRequired(feature=${feature},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_LICENSE_REQUIRED, {
      params: feature || '',
      ...args,
    });
  }

  licenseSuspended(args?: NcErrorArgs): never {
	logger.debug(`>>> Entering licenseSuspended(args=${args})`);
	logger.debug(`<<< Exiting licenseSuspended(args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_LICENSE_SUSPENDED, {
      ...args,
    });
  }

  sandboxBlocked(message?: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering sandboxBlocked(message=${message},args=${args})`);
	logger.debug(`<<< Exiting sandboxBlocked(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_SANDBOX_BLOCKED, {
      params: message || '',
      ...args,
    });
  }

  sandboxProductionBlocked(message?: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering sandboxProductionBlocked(message=${message},args=${args})`);
    throw this.errorCodex.generateError(
      NcErrorType.ERR_SANDBOX_PRODUCTION_BLOCKED,
      {
        params: message || '',
        ...args,
      }
    );
	logger.debug(`<<< Exiting sandboxProductionBlocked(message=${message},args=${args})`);
  }

  snapshotBlocked(message?: string, args?: NcErrorArgs): never {
	logger.debug(`>>> Entering snapshotBlocked(message=${message},args=${args})`);
	logger.debug(`<<< Exiting snapshotBlocked(message=${message},args=${args})`);
    throw this.errorCodex.generateError(NcErrorType.ERR_SNAPSHOT_BLOCKED, {
      params: message || '',
      ...args,
    });
  }
}
