import { Injectable } from '@nestjs/common';
import type {
  DocumentCommentReqType,
  DocumentCommentUpdateReqType,
  UserType,
} from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';

@Injectable()
export class DocumentCommentsService {
  constructor(protected readonly appHooksService: AppHooksService) {}

  async commentCreate(
    _context: NcContext,
    _param: {
      body: DocumentCommentReqType;
      user: UserType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering commentCreate(_context=${_context},_param=${_param})`);
	logger.debug(`<<< Exiting commentCreate(_context=${_context},_param=${_param})`);
    return null;
  }

  async commentUpdate(
    _context: NcContext,
    _param: {
      commentId: string;
      body: DocumentCommentUpdateReqType;
      user: UserType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering commentUpdate(_context=${_context},_param=${_param})`);
	logger.debug(`<<< Exiting commentUpdate(_context=${_context},_param=${_param})`);
    return null;
  }

  async commentDelete(
    _context: NcContext,
    _param: {
      commentId: string;
      user: UserType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering commentDelete(_context=${_context},_param=${_param})`);
	logger.debug(`<<< Exiting commentDelete(_context=${_context},_param=${_param})`);
    return true;
  }

  async commentList(
    _context: NcContext,
    _param: {
      fk_doc_id: string;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering commentList(_context=${_context},_param=${_param})`);
	logger.debug(`<<< Exiting commentList(_context=${_context},_param=${_param})`);
    return [];
  }

  async toggleReaction(
    _context: NcContext,
    _param: {
      commentId: string;
      reaction: string;
      user: UserType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering toggleReaction(_context=${_context},_param=${_param})`);
	logger.debug(`<<< Exiting toggleReaction(_context=${_context},_param=${_param})`);
    return null;
  }
}
