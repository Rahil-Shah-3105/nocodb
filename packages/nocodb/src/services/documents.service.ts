import { Injectable } from '@nestjs/common';
import type { DocumentType } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';

@Injectable()
export class DocumentsService {
  constructor(protected readonly appHooksService: AppHooksService) {}

  async list(
    _context: NcContext,
    _baseId: string,
    _parentId: string | null,
    _req?: NcRequest,
  ): Promise<DocumentType[]> {
	logger.debug(`>>> Entering list(_context=${_context},_baseId=${_baseId},_parentId=${_parentId},_req=${_req})`);
	logger.debug(`<<< Exiting list(_context=${_context},_baseId=${_baseId},_parentId=${_parentId},_req=${_req})`);
    return [];
  }

  async listAll(
    _context: NcContext,
    _baseId: string,
    _req?: NcRequest,
  ): Promise<DocumentType[]> {
	logger.debug(`>>> Entering listAll(_context=${_context},_baseId=${_baseId},_req=${_req})`);
	logger.debug(`<<< Exiting listAll(_context=${_context},_baseId=${_baseId},_req=${_req})`);
    return [];
  }

  async get(
    _context: NcContext,
    _docId: string,
    _req?: NcRequest,
  ): Promise<DocumentType> {
	logger.debug(`>>> Entering get(_context=${_context},_docId=${_docId},_req=${_req})`);
	logger.debug(`<<< Exiting get(_context=${_context},_docId=${_docId},_req=${_req})`);
    return null;
  }

  async create(
    _context: NcContext,
    _payload: Partial<DocumentType>,
    _req: NcRequest,
  ): Promise<DocumentType> {
	logger.debug(`>>> Entering create(_context=${_context},_payload=${_payload},_req=${_req})`);
	logger.debug(`<<< Exiting create(_context=${_context},_payload=${_payload},_req=${_req})`);
    return null;
  }

  async update(
    _context: NcContext,
    _docId: string,
    _payload: Partial<DocumentType>,
    _req: NcRequest,
  ): Promise<DocumentType> {
	logger.debug(`>>> Entering update(_context=${_context},_docId=${_docId},_payload=${_payload},_req=${_req})`);
	logger.debug(`<<< Exiting update(_context=${_context},_docId=${_docId},_payload=${_payload},_req=${_req})`);
    return null;
  }

  async delete(
    _context: NcContext,
    _docId: string,
    _req: NcRequest,
  ): Promise<boolean> {
	logger.debug(`>>> Entering delete(_context=${_context},_docId=${_docId},_req=${_req})`);
	logger.debug(`<<< Exiting delete(_context=${_context},_docId=${_docId},_req=${_req})`);
    return true;
  }

  async reorder(
    _context: NcContext,
    _docId: string,
    _payload: { order: number; parent_id?: string | null },
    _req: NcRequest,
  ): Promise<DocumentType> {
	logger.debug(`>>> Entering reorder(_context=${_context},_docId=${_docId},_payload=${_payload},_req=${_req})`);
	logger.debug(`<<< Exiting reorder(_context=${_context},_docId=${_docId},_payload=${_payload},_req=${_req})`);
    return null;
  }
}
