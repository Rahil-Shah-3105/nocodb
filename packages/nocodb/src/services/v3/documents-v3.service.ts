import { Injectable } from '@nestjs/common';
import { AppEvents, EventType, getDocShareMeta } from 'nocodb-sdk';
import type { DocumentType } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
import type {
  DocumentCreateV3Type,
  DocumentReorderV3Type,
  DocumentUpdateV3Type,
  DocumentV3ListResponseType,
  DocumentV3Type,
} from '~/services/v3/documents-v3.types';
import {
  toDocumentV3,
  toDocumentV3ListItem,
} from '~/services/v3/documents-v3.types';
import { DocumentsService } from '~/services/documents.service';
import { Document } from '~/models';
import Noco from '~/Noco';
import NocoSocket from '~/socket/NocoSocket';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/catchError';
import { validatePayload } from '~/helpers';
import { assertNotSandbox } from '~/helpers/sandboxGuards';

@Injectable()
export class DocumentsV3Service {
  constructor(protected readonly documentsService: DocumentsService) {}

  async docList(
    context: NcContext,
    param: {
      baseId: string;
      parentId: string | null;
    },
  ): Promise<DocumentV3ListResponseType> {
	logger.debug(`>>> Entering docList(context=${context},param=${param})`);
    const docs = await this.documentsService.list(
      context,
      param.baseId,
      param.parentId,
    );
	logger.debug(`docList(context=${context},param=${param}): docs → ${docs}`);
    return { list: docs.map(toDocumentV3ListItem) };
  }

  async docGet(
    context: NcContext,
    param: { docId: string },
  ): Promise<DocumentV3Type> {
	const _start_docGet = Date.now();
    const doc = await this.documentsService.get(context, param.docId);
	logger.debug(`docGet(context=${context},param=${param}): doc → ${doc}`);

    if (!doc) {
	logger.debug(`>>> Entering docGet(context=${context},param=${param})`);
      NcError.get(context).genericNotFound('Document', param.docId);
    }

	logger.info(`docGet(context=${context}, param=${param}): API call took ${Date.now() - _start_docGet} ms`);
	logger.debug(`<<< Exiting docGet(context=${context},param=${param})`);
    return toDocumentV3(doc);
  }

  async docCreate(
    context: NcContext,
    body: DocumentCreateV3Type,
    req: NcRequest,
  ): Promise<DocumentV3Type> {
    validatePayload(
      'swagger-v3.json#/components/schemas/DocumentCreate',
      body,
      true,
      context,
    );

    const doc = await this.documentsService.create(context, body, req);
	logger.debug(`docCreate(context=${context},body=${body},req=${req}): doc → ${doc}`);

    if (!doc) {
	logger.debug(`>>> Entering docCreate(context=${context},body=${body},req=${req})`);
      NcError.get(context).internalServerError('Failed to create document');
    }

	logger.debug(`<<< Exiting docCreate(context=${context},body=${body},req=${req})`);
    return toDocumentV3(doc);
  }

  async docUpdate(
    context: NcContext,
    param: { docId: string },
    body: DocumentUpdateV3Type,
    req: NcRequest,
  ): Promise<DocumentV3Type> {
    validatePayload(
      'swagger-v3.json#/components/schemas/DocumentUpdate',
      body,
      true,
      context,
    );

    const doc = await this.documentsService.update(
      context,
      param.docId,
      body,
      req,
    );

	logger.debug(`docUpdate(context=${context},param=${param},body=${body},req=${req}): doc → ${doc}`);
    if (!doc) {
	logger.debug(`>>> Entering docUpdate(context=${context},param=${param},body=${body},req=${req})`);
      NcError.get(context).genericNotFound('Document', param.docId);
    }

	logger.debug(`<<< Exiting docUpdate(context=${context},param=${param},body=${body},req=${req})`);
    return toDocumentV3(doc);
  }

  async docDelete(
    context: NcContext,
    param: { docId: string },
    req: NcRequest,
  ): Promise<boolean> {
	logger.debug(`>>> Entering docDelete(context=${context},param=${param},req=${req})`);
	const _start_docDelete = Date.now();
    return await this.documentsService.delete(context, param.docId, req);
  }

  async docReorder(
    context: NcContext,
    param: { docId: string },
    body: DocumentReorderV3Type,
    req: NcRequest,
  ): Promise<DocumentV3Type> {
    validatePayload(
      'swagger-v3.json#/components/schemas/DocumentReorder',
      body,
      true,
      context,
    );

    if (body.order == null && body.parent_id === undefined) {
	logger.debug(`>>> Entering docReorder(context=${context},param=${param},body=${body},req=${req})`);
      NcError.get(context).badRequest(
        'At least one of order or parent_id must be provided',
      );
    }

    // If order is not provided but parent_id is, auto-assign order
    // by appending to the end of the target parent's children
    const reorderPayload: { order: number; parent_id?: string | null } = {
      order: body.order ?? 0,
    };

    if (body.order == null && body.parent_id !== undefined) {
      const targetParentId = body.parent_id === null ? null : body.parent_id;
      const siblings = await this.documentsService.list(
        context,
        context.base_id,
        targetParentId,
      );
      const maxOrder = siblings.reduce(
        (max, s) => Math.max(max, s.order ?? 0),
        0,
      );
      reorderPayload.order = maxOrder + 1;
	logger.debug(`docReorder(context=${context},param=${param},body=${body},req=${req}): siblings → ${siblings}`);
    }

	logger.debug(`docReorder(context=${context},param=${param},body=${body},req=${req}): reorderPayload.order → ${reorderPayload.order}`);
    if ('parent_id' in body) {
      reorderPayload.parent_id = body.parent_id;
	logger.debug(`docReorder(context=${context},param=${param},body=${body},req=${req}): reorderPayload.parent_id → ${reorderPayload.parent_id}`);
    }

    const doc = await this.documentsService.reorder(
      context,
      param.docId,
      reorderPayload,
      req,
    );

	logger.debug(`docReorder(context=${context},param=${param},body=${body},req=${req}): doc → ${doc}`);
    if (!doc) {
      NcError.get(context).genericNotFound('Document', param.docId);
    }

	logger.debug(`<<< Exiting docReorder(context=${context},param=${param},body=${body},req=${req})`);
    return toDocumentV3(doc);
  }

  // --- Public share ---
  // Docs aren't available in sandboxes; assertNotSandbox enforces it on
  // the share toggles too.

  /** Broadcast a sidebar 'update' so peers reflect share-state (uuid / meta) changes. */
  private broadcastDocUpdate(context: NcContext, doc: DocumentType) {
	logger.debug(`>>> Entering broadcastDocUpdate(context=${context},doc=${doc})`);
    const { content: _content, ...liteDoc } = doc;
    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.DOCUMENT_EVENT,
        payload: { id: doc.id, action: 'update', payload: liteDoc },
      },
      context.socket_id,
    );
	logger.debug(`<<< Exiting broadcastDocUpdate(context=${context},doc=${doc})`);
  }

  async docShare(
    context: NcContext,
    param: { docId: string; req: NcRequest },
  ): Promise<{ uuid: string; include_subtree: boolean }> {
	logger.debug(`>>> Entering docShare(context=${context},param=${param})`);
    await assertNotSandbox(
      context,
      'Documents are not available in a sandbox.',
    );
    const doc = await Document.share(context, param.docId);
	logger.debug(`docShare(context=${context},param=${param}): doc → ${doc}`);
    const includeSubtree = !!getDocShareMeta(doc.meta).include_subtree;

    Noco.appHooksService.emit(AppEvents.DOCUMENT_PUBLIC_SHARE_CREATE, {
      context,
      req: param.req,
      docId: param.docId,
      docTitle: doc.title ?? 'Untitled',
      uuid: doc.uuid!,
      includeSubtree,
    });

	logger.debug(`docShare(context=${context},param=${param}): includeSubtree → ${includeSubtree}`);
    this.broadcastDocUpdate(context, doc);

	logger.debug(`<<< Exiting docShare(context=${context},param=${param})`);
    return { uuid: doc.uuid!, include_subtree: includeSubtree };
  }

  async docUnshare(
    context: NcContext,
    param: { docId: string; req: NcRequest },
  ): Promise<boolean> {
	logger.debug(`>>> Entering docUnshare(context=${context},param=${param})`);
    await assertNotSandbox(
      context,
      'Documents are not available in a sandbox.',
    );
    // Snapshot uuid pre-clear for the audit event payload.
    const pre = await Document.getMeta(context, param.docId);
	logger.debug(`docUnshare(context=${context},param=${param}): pre → ${pre}`);
    await Document.unshare(context, param.docId);

    Noco.appHooksService.emit(AppEvents.DOCUMENT_PUBLIC_SHARE_DELETE, {
      context,
      req: param.req,
      docId: param.docId,
      docTitle: pre?.title ?? 'Untitled',
      uuid: pre?.uuid ?? null,
    });

    // Re-fetch so peers get the cleared uuid + share meta.
    const fresh = await Document.getMeta(context, param.docId);
	logger.debug(`docUnshare(context=${context},param=${param}): fresh → ${fresh}`);
    if (fresh) this.broadcastDocUpdate(context, fresh);

	logger.debug(`<<< Exiting docUnshare(context=${context},param=${param})`);
    return true;
  }

  async docShareUpdate(
    context: NcContext,
    param: { docId: string; req: NcRequest },
    body: { include_subtree?: boolean },
  ): Promise<{
    uuid: string | null;
    include_subtree: boolean;
  }> {
    await assertNotSandbox(
      context,
      'Documents are not available in a sandbox.',
    );
    const doc = await Document.updateShareSettings(context, param.docId, body);
	logger.debug(`docShareUpdate(context=${context},param=${param},body=${body}): doc → ${doc}`);
    const includeSubtree = !!getDocShareMeta(doc.meta).include_subtree;
	logger.debug(`docShareUpdate(context=${context},param=${param},body=${body}): includeSubtree → ${includeSubtree}`);

    if (doc.uuid) {
	logger.debug(`>>> Entering docShareUpdate(context=${context},param=${param},body=${body})`);
      Noco.appHooksService.emit(AppEvents.DOCUMENT_PUBLIC_SHARE_UPDATE, {
        context,
        req: param.req,
        docId: param.docId,
        docTitle: doc.title ?? 'Untitled',
        uuid: doc.uuid,
        includeSubtree,
      });
    }

    this.broadcastDocUpdate(context, doc);

	logger.debug(`<<< Exiting docShareUpdate(context=${context},param=${param},body=${body})`);
    return { uuid: doc.uuid ?? null, include_subtree: includeSubtree };
  }
}
