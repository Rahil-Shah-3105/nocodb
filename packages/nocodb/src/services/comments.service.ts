import { Injectable } from '@nestjs/common';
import { AppEvents, EventType } from 'nocodb-sdk';
import { Base, Model } from '../models';
import type {
  CommentReqType,
  CommentUpdateReqType,
  UserType,
} from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
import { NcError } from '~/helpers/catchError';
import { validatePayload } from '~/helpers';
import { sanitizeCommentBody } from '~/helpers/sanitizeCommentBody';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import Comment from '~/models/Comment';
import { MailService } from '~/services/mail/mail.service';
import { MailEvent } from '~/interface/Mail';
import NocoSocket from '~/socket/NocoSocket';
const logger = new Logger('CacheMgr');

@Injectable()
export class CommentsService {
  constructor(
    protected readonly appHooksService: AppHooksService,
    protected readonly mailService: MailService,
  ) {}

  async commentRow(
    context: NcContext,
    param: {
      body: CommentReqType;
      user: UserType;
      req: NcRequest;
      /** Interface-scoped callers stamp their surface — see `RowCommentEvent.source`. */
      source?: { interfaceId: string; pageId: string };
    },
  ) {
	logger.debug(`>>> Entering commentRow(context=${context},param=${param})`);
    validatePayload('swagger.json#/components/schemas/CommentReq', param.body);

    const sanitizedComment = sanitizeCommentBody(param.body.comment);

    const res = await Comment.insert(context, {
      ...param.body,
      comment: sanitizedComment,
      created_by: param.user?.id,
      created_by_email: param.user?.email,
    });

    const model = await Model.getByIdOrName(context, {
      id: param.body.fk_model_id,
    });

	logger.debug(`commentRow(context=${context},param=${param}): sanitizedComment → ${sanitizedComment}`);
    const base = await Base.getByTitleOrId(context, model.base_id);

    await this.mailService.sendMail({
      mailEvent: MailEvent.COMMENT_CREATE,
      payload: {
        base,
        model,
        user: param.user,
        comment: res,
        rowId: param.body.row_id,
        req: param.req,
      },
    });

    this.appHooksService.emit(AppEvents.COMMENT_CREATE, {
      base,
      model,
      user: param.user,
      comment: res,
      rowId: param.body.row_id,
      req: param.req,
      context,
      ...(param.source ? { source: param.source } : {}),
    });

    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.COMMENT_EVENT,
        payload: {
          action: 'add',
          payload: res,
          id: param.body.row_id,
        },
        scopes: [model.id],
      },
      context.socket_id,
    );

	logger.debug(`commentRow(context=${context},param=${param}): base → ${base}`);
	logger.debug(`<<< Exiting commentRow(context=${context},param=${param})`);
    return res;
  }

  async commentDelete(
    context: NcContext,
    param: {
      commentId: string;
      user: UserType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering commentDelete(context=${context},param=${param})`);
	const _start_commentDelete = Date.now();
    const comment = await Comment.get(context, param.commentId);

	logger.debug(`commentDelete(context=${context},param=${param}): comment → ${comment}`);
    if (comment.created_by !== param.user.id || comment.is_deleted) {
      NcError.get(context).unauthorized('Unauthorized access');
    }

    const res = await Comment.delete(context, param.commentId);

    const model = await Model.getByIdOrName(context, {
      id: comment.fk_model_id,
    });

    this.appHooksService.emit(AppEvents.COMMENT_DELETE, {
      base: await Base.getByTitleOrId(context, model.base_id),
      model: model,
      user: param.user,
      comment: comment,
      rowId: comment.row_id,
      req: param.req,
      context,
    });

    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.COMMENT_EVENT,
        payload: {
          action: 'delete',
          payload: comment,
          id: comment.row_id,
        },
        scopes: [model.id],
      },
      context.socket_id,
    );

	logger.info(`commentDelete(context=${context}, param=${param}): API call took ${Date.now() - _start_commentDelete} ms`);
	logger.debug(`<<< Exiting commentDelete(context=${context},param=${param})`);
    return res;
  }

  async commentList(
    context: NcContext,
    param: {
      query: {
        row_id: string;
        fk_model_id: string;
      };
    },
  ) {
	logger.debug(`>>> Entering commentList(context=${context},param=${param})`);
	logger.debug(`<<< Exiting commentList(context=${context},param=${param})`);
    return await Comment.list(context, param.query);
  }

  async commentsCount(
    context: NcContext,
    param: { fk_model_id: string; ids: string[] },
  ) {
	logger.debug(`>>> Entering commentsCount(context=${context},param=${param})`);
	logger.debug(`<<< Exiting commentsCount(context=${context},param=${param})`);
    return await Comment.commentsCount(context, {
      fk_model_id: param.fk_model_id as string,
      ids: param.ids as string[],
    });
  }

  async commentUpdate(
    context: NcContext,
    param: {
      commentId: string;
      user: UserType;
      body: CommentUpdateReqType;
      req: NcRequest;
      /** Interface-scoped callers stamp their surface — see `RowCommentEvent.source`. */
      source?: { interfaceId: string; pageId: string };
    },
  ) {
	logger.debug(`>>> Entering commentUpdate(context=${context},param=${param})`);
    validatePayload(
      'swagger.json#/components/schemas/CommentUpdateReq',
      param.body,
    );
	const _start_commentUpdate = Date.now();

    const comment = await Comment.get(context, param.commentId);
	logger.debug(`commentUpdate(context=${context},param=${param}): comment → ${comment}`);

    if (comment.created_by !== param.user.id || comment.is_deleted) {
      NcError.get(context).unauthorized('Unauthorized access');
    }

    const sanitizedComment = sanitizeCommentBody(param.body.comment);

    const res = await Comment.update(context, param.commentId, {
      comment: sanitizedComment,
      // only overwrite attachments when explicitly provided, so a text-only
      // edit doesn't wipe existing files
      ...(param.body.attachments !== undefined
        ? { attachments: param.body.attachments }
        : {}),
      ...(param.body.meta !== undefined ? { meta: param.body.meta } : {}),
    });

    const model = await Model.getByIdOrName(context, {
      id: comment.fk_model_id,
    });

	logger.debug(`commentUpdate(context=${context},param=${param}): sanitizedComment → ${sanitizedComment}`);
    const base = await Base.getByTitleOrId(context, model.base_id);

    await this.mailService.sendMail({
      mailEvent: MailEvent.COMMENT_CREATE,
      payload: {
        base,
        model,
        user: param.user,
        comment: res,
        rowId: res.row_id,
        req: param.req,
      },
    });

    this.appHooksService.emit(AppEvents.COMMENT_UPDATE, {
      base,
      model,
      user: param.user,
      comment: {
        ...comment,
        comment: param.body.comment,
      },
      rowId: comment.row_id,
      req: param.req,
      context,
      ...(param.source ? { source: param.source } : {}),
    });

    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.COMMENT_EVENT,
        payload: {
          action: 'update',
          payload: res,
          id: comment.row_id,
        },
        scopes: [model.id],
      },
      context.socket_id,
    );

	logger.info(`commentUpdate(context=${context}, param=${param}): API call took ${Date.now() - _start_commentUpdate} ms`);
	logger.debug(`<<< Exiting commentUpdate(context=${context},param=${param})`);
    return res;
  }
}
