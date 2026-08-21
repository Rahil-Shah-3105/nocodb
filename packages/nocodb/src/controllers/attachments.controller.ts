import path from 'path';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import contentDisposition from 'content-disposition';
import { PublicAttachmentScope } from 'nocodb-sdk';
import type { AttachmentReqType, FileType } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');
import { UploadAllowedInterceptor } from '~/interceptors/is-upload-allowed/is-upload-allowed.interceptor';
import { GlobalGuard } from '~/guards/global/global.guard';
import { AttachmentsService } from '~/services/attachments.service';
import { PresignedUrl } from '~/models';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { NcContext, NcRequest } from '~/interface/config';
import {
  ATTACHMENT_ROOTS,
  isPreviewAllowed,
  localFileExists,
} from '~/helpers/attachmentHelpers';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { DataApiLimiterGuard } from '~/guards/data-api-limiter.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { NC_DATA_IMPORT_FILE_SIZE } from '~/constants';

@Controller()
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  @Post(['/api/v1/db/storage/upload', '/api/v2/storage/upload'])
  @HttpCode(200)
  @UseInterceptors(UploadAllowedInterceptor, AnyFilesInterceptor())
  async upload(
    @UploadedFiles() files: Array<FileType>,
    @Req() req: NcRequest,
    @Query('scope') scope?: PublicAttachmentScope,
  ) {
	logger.debug(`>>> Entering upload(files=${files},req=${req},scope=${scope})`);
    const attachments = await this.attachmentsService.upload({
      files: files,
      path: req.query?.path?.toString(),
      req,
      scope,
    });

	logger.debug(`upload(files=${files},req=${req},scope=${scope}): attachments → ${attachments}`);
	logger.debug(`<<< Exiting upload(files=${files},req=${req},scope=${scope})`);
    return attachments;
  }

  @Post(['/api/v1/db/storage/upload-by-url', '/api/v2/storage/upload-by-url'])
  @HttpCode(200)
  @UseInterceptors(UploadAllowedInterceptor)
  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  async uploadViaURL(
    @Body() body: Array<AttachmentReqType>,
    @Query('path') path: string,
    @Req() req: NcRequest,
    @Query('scope') scope?: PublicAttachmentScope,
  ) {
	logger.debug(`>>> Entering uploadViaURL(body=${body},path=${path},req=${req},scope=${scope})`);
    const attachments = await this.attachmentsService.uploadViaURL({
      urls: body,
      path,
      req,
      scope,
    });

	logger.debug(`uploadViaURL(body=${body},path=${path},req=${req},scope=${scope}): attachments → ${attachments}`);
	logger.debug(`<<< Exiting uploadViaURL(body=${body},path=${path},req=${req},scope=${scope})`);
    return attachments;
  }

  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  @Post(['/api/v1/db/data-import/upload'])
  @HttpCode(200)
  @UseInterceptors(
    UploadAllowedInterceptor,
    AnyFilesInterceptor({
      limits: {
        fileSize: NC_DATA_IMPORT_FILE_SIZE,
      },
    }),
  )
  async dataImportUpload(
    @UploadedFiles() files: Array<FileType>,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering dataImportUpload(files=${files},req=${req})`);
    const attachments = await this.attachmentsService.upload({
      files,
      path: req.query?.path?.toString(),
      req,
    });

	logger.debug(`dataImportUpload(files=${files},req=${req}): attachments → ${attachments}`);
	logger.debug(`<<< Exiting dataImportUpload(files=${files},req=${req})`);
    return attachments;
  }

  // @Get(/^\/download\/(.+)$/)
  // , getCacheMiddleware(), catchError(fileRead));
  @Get('/download/:filename(*)')
  // This route will match any URL that starts with
  async fileRead(
    @Param('filename') filename: string,
    @Res() res: Response,
    @Query('filename') queryFilename?: string,
  ) {
	logger.debug(`>>> Entering fileRead(filename=${filename},res=${res},queryFilename=${queryFilename})`);
    try {
      const file = await this.attachmentsService.getFile({
        path: path.join('nc', 'uploads', filename),
      });

	logger.debug(`fileRead(filename=${filename},res=${res},queryFilename=${queryFilename}): file → ${file}`);
      if (!(await localFileExists(file.path))) {
        return res.status(404).send('File not found');
      }

      if (isPreviewAllowed({ mimetype: file.type, path: file.path })) {
        if (queryFilename) {
          res.setHeader(
            'Content-Disposition',
            contentDisposition(queryFilename, { type: 'attachment' }),
          );
        }
        res.sendFile(file.path);
      } else {
        res.download(file.path, queryFilename);
      }
    } catch (e) {
	logger.error(`Exception in fileRead(filename=${filename},res=${res},queryFilename=${queryFilename}): ${(e as Error).message}`, e);
      res.status(404).send('Not found');
	logger.debug(`<<< Exiting fileRead(filename=${filename},res=${res},queryFilename=${queryFilename})`);
    }
  }

  // @Get(/^\/dl\/([^/]+)\/([^/]+)\/(.+)$/)
  @Get('/dl/:param1([a-zA-Z0-9_-]+)/:param2([a-zA-Z0-9_-]+)/:filename(*)')
  // getCacheMiddleware(),
  async fileReadv2(
    @Param('param1') param1: string,
    @Param('param2') param2: string,
    @Param('filename') filename: string,
    @Res() res: Response,
    @Query('filename') queryFilename?: string,
  ) {
	logger.debug(`>>> Entering fileReadv2(param1=${param1},param2=${param2},filename=${filename},res=${res},queryFilename=${queryFilename})`);
    try {
      const file = await this.attachmentsService.getFile({
        path: path.join(
          'nc',
          param1,
          param2,
          'uploads',
          ...filename.split('/'),
        ),
      });

	logger.debug(`fileReadv2(param1=${param1},param2=${param2},filename=${filename},res=${res},queryFilename=${queryFilename}): file → ${file}`);
      if (!(await localFileExists(file.path))) {
        return res.status(404).send('File not found');
      }

      if (isPreviewAllowed({ mimetype: file.type, path: file.path })) {
        if (queryFilename) {
          res.setHeader(
            'Content-Disposition',
            contentDisposition(queryFilename, { type: 'attachment' }),
          );
        }
        res.sendFile(file.path);
      } else {
        res.download(file.path, queryFilename);
      }
    } catch (e) {
	logger.error(`Exception in fileReadv2(param1=${param1},param2=${param2},filename=${filename},res=${res},queryFilename=${queryFilename}): ${(e as Error).message}`, e);
      res.status(404).send('Not found');
	logger.debug(`<<< Exiting fileReadv2(param1=${param1},param2=${param2},filename=${filename},res=${res},queryFilename=${queryFilename})`);
    }
  }

  @Get('/dltemp/:param(*)')
  async fileReadv3(@Param('param') param: string, @Res() res: Response) {
	logger.debug(`>>> Entering fileReadv3(param=${param},res=${res})`);
    try {
      const fullPath = await PresignedUrl.getPath(`dltemp/${param}`);
	logger.debug(`fileReadv3(param=${param},res=${res}): fullPath → ${fullPath}`);

      const queryHelper = fullPath.split('?');
	logger.debug(`fileReadv3(param=${param},res=${res}): queryHelper → ${queryHelper}`);

      const fpath = queryHelper[0];

      let queryResponseContentType = null;
	logger.debug(`fileReadv3(param=${param},res=${res}): queryResponseContentType → ${queryResponseContentType}`);
      let queryResponseContentDisposition = null;
      let queryResponseContentEncoding = null;
	logger.debug(`fileReadv3(param=${param},res=${res}): queryResponseContentEncoding → ${queryResponseContentEncoding}`);

      if (queryHelper.length > 1) {
        const query = new URLSearchParams(queryHelper[1]);
		logger.debug(`fileReadv3(param=${param},res=${res}): query → ${query}`);
        queryResponseContentType = query.get('ResponseContentType');
        queryResponseContentDisposition = query.get(
          'ResponseContentDisposition',
        );
        queryResponseContentEncoding = query.get('ResponseContentEncoding');
      }

      const targetParam = param.split('/')[2];
	logger.debug(`fileReadv3(param=${param},res=${res}): targetParam → ${targetParam}`);

      const filePath = ATTACHMENT_ROOTS.includes(targetParam) ? '' : 'uploads';

      const file = await this.attachmentsService.getFile({
        path: path.join('nc', filePath, fpath),
      });

	logger.debug(`fileReadv3(param=${param},res=${res}): filePath → ${filePath}`);
	logger.debug(`fileReadv3(param=${param},res=${res}): file → ${file}`);
      if (!(await localFileExists(file.path))) {
        return res.status(404).send('File not found');
      }

      if (queryResponseContentType) {
        res.setHeader('Content-Type', queryResponseContentType);

        if (queryResponseContentEncoding) {
          res.setHeader(
            'Content-Type',
            `${queryResponseContentType}; charset=${queryResponseContentEncoding}`,
          );
        }
      }

      if (queryResponseContentDisposition) {
        res.setHeader('Content-Disposition', queryResponseContentDisposition);
      }

      if (queryResponseContentEncoding) {
        res.setHeader('Content-Encoding', queryResponseContentEncoding);
      }

      res.sendFile(file.path);
    } catch (e) {
	logger.error(`Exception in fileReadv3(param=${param},res=${res}): ${(e as Error).message}`, e);
      res.status(404).send('Not found');
    }
	logger.debug(`<<< Exiting fileReadv3(param=${param},res=${res})`);
  }

  @UseGuards(DataApiLimiterGuard, GlobalGuard)
  @Get('/api/v2/downloadAttachment/:modelId/:columnId/:rowId')
  @Acl('dataRead')
  async downloadAttachment(
    @TenantContext() context: NcContext,
    @Param('modelId') modelId: string,
    @Param('columnId') columnId: string,
    @Param('rowId') rowId: string,
    @Query('urlOrPath') urlOrPath: string,
  ) {
	logger.debug(`>>> Entering downloadAttachment(context=${context},modelId=${modelId},columnId=${columnId},rowId=${rowId},urlOrPath=${urlOrPath})`);
	logger.debug(`<<< Exiting downloadAttachment(context=${context},modelId=${modelId},columnId=${columnId},rowId=${rowId},urlOrPath=${urlOrPath})`);
    return this.attachmentsService.downloadAttachment(context, {
      modelId,
      columnId,
      rowId,
      urlOrPath,
    });
  }
}
