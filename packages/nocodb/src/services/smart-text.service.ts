import { Injectable } from '@nestjs/common';
import type { ProseMirrorDoc } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
const logger = new Logger('CacheMgr');

export interface SmartTextGetResult {
  pm: ProseMirrorDoc | null;
  markdown: string | null;
}

/**
 * SmartText cell content service. CE stub — returns no-op results.
 * EE override (`src/ee/services/smart-text.service.ts`) provides the
 * full read/write implementation against `nc_row_meta` JSONB.
 */
@Injectable()
export class SmartTextService {
  async getContent(
    _context: NcContext,
    _param: {
      tableId: string;
      rowId: string;
      columnId: string;
    },
  ): Promise<SmartTextGetResult> {
	logger.debug(`>>> Entering getContent(_context=${_context},_param=${_param})`);
	logger.debug(`<<< Exiting getContent(_context=${_context},_param=${_param})`);
    return { pm: null, markdown: null };
  }

  async updateContent(
    _context: NcContext,
    _param: {
      tableId: string;
      rowId: string;
      columnId: string;
      pmContent: ProseMirrorDoc;
      req: NcRequest;
    },
  ): Promise<SmartTextGetResult> {
	logger.debug(`>>> Entering updateContent(_context=${_context},_param=${_param})`);
	logger.debug(`<<< Exiting updateContent(_context=${_context},_param=${_param})`);
    return { pm: null, markdown: null };
  }
}
