import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import type {
  AttachmentResType,
  BoolType,
  FormType,
  MetaType,
} from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import { PresignedUrl } from '~/models';
import FormViewColumn from '~/models/FormViewColumn';
import View from '~/models/View';
import { extractProps } from '~/helpers/extractProps';
import { isSafeRedirectUrl } from '~/helpers/isSafeRedirectUrl';
import { NcError } from '~/helpers/catchError';
import { isEE } from '~/utils';
import NocoCache from '~/cache/NocoCache';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { deserializeJSON, serializeJSON } from '~/utils/serialize';
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';
import { prepareForDb, prepareForResponse } from '~/utils/modelUtils';

dayjs.extend(utc);

type FormViewType = Omit<FormType, 'banner_image_url' | 'logo_url'> & {
  banner_image_url?: AttachmentResType | string;
  logo_url?: AttachmentResType | string;
};

export default class FormView implements FormViewType {
  show: BoolType;
  order: number;
  title?: string;
  heading?: string;
  subheading?: string;
  success_msg?: string;
  redirect_url?: string;
  redirect_after_secs?: string;
  email?: string;
  banner_image_url?: AttachmentResType | string;
  logo_url?: AttachmentResType | string;
  submit_another_form?: BoolType;
  show_blank_form?: BoolType;
  starts_at?: string;
  expires_at?: string;

  fk_view_id: string;
  columns?: FormViewColumn[];
  fk_workspace_id?: string;
  base_id?: string;
  source_id?: string;
  meta?: MetaType;

  constructor(data: FormView) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(
    context: NcContext,
    viewId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
    let view =
      viewId &&
      (await NocoCache.get(
        context,
        `${CacheScope.FORM_VIEW}:${viewId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!view) {
      view = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.FORM_VIEW,
        {
          fk_view_id: viewId,
        },
      );

      if (view) {
        view.meta = deserializeJSON(view.meta);
        await NocoCache.set(context, `${CacheScope.FORM_VIEW}:${viewId}`, view);
      } else {
        return null;
      }
    }

    const convertedAttachment = await this.convertAttachmentType(
      {
        banner_image_url: view?.banner_image_url,
        logo_url: view?.logo_url,
      },
      ncMeta,
    );

    view.banner_image_url = convertedAttachment.banner_image_url || null;
	logger.debug(`get(context=${context},viewId=${viewId},ncMeta=${ncMeta}): view.banner_image_url → ${view.banner_image_url}`);
    view.logo_url = convertedAttachment.logo_url || null;
	logger.debug(`get(context=${context},viewId=${viewId},ncMeta=${ncMeta}): view.logo_url → ${view.logo_url}`);

	logger.debug(`<<< Exiting get(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
    return view && new FormView(view);
  }

  static async insert(
    context: NcContext,
    view: Partial<FormView>,
    ncMeta = Noco.ncMeta,
  ) {
	const _start_insert = Date.now();
    const insertObj = extractProps(view, [
      'fk_view_id',
      'base_id',
      'source_id',
      'heading',
      'subheading',
      'success_msg',
      'redirect_url',
      'redirect_after_secs',
      'email',
      'banner_image_url',
      'logo_url',
      'submit_another_form',
      'show_blank_form',
      'save_draft_to_browser',
      'starts_at',
      'expires_at',
      'meta',
    ]);

    // Reject unsafe redirect targets at the write path — defense-in-depth for
    // the shared-form redirect XSS. See isSafeRedirectUrl.
    if (
      typeof insertObj.redirect_url === 'string' &&
      insertObj.redirect_url.trim() &&
      !isSafeRedirectUrl(insertObj.redirect_url)
    ) {
      NcError.get(context).badRequest(
        'Invalid redirect_url: only http(s) or relative URLs are allowed',
      );
    }

    if (insertObj.meta) {
      insertObj.meta = serializeJSON(insertObj.meta);
    }

    if (insertObj?.logo_url) {
      insertObj.logo_url = this.serializeAttachmentJSON(insertObj.logo_url);
    }

    if (insertObj?.banner_image_url) {
      insertObj.banner_image_url = this.serializeAttachmentJSON(
        insertObj.banner_image_url,
      );
    }

    const viewRef = await View.get(context, view.fk_view_id, false, ncMeta);

    if (!view.source_id) {
      insertObj.source_id = viewRef.source_id;
    }
    await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.FORM_VIEW,
      insertObj,
      true,
    );

	logger.debug(`<<< Exiting insert(context=${context},view=${view},ncMeta=${ncMeta})`);
    return this.get(context, view.fk_view_id, ncMeta);
  }

  static async update(
    context: NcContext,
    formId: string,
    body: Partial<FormView>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},formId=${formId},body=${body},ncMeta=${ncMeta})`);
    const updateObj = extractProps(body, [
      'heading',
      'subheading',
      'success_msg',
      'redirect_url',
      'redirect_after_secs',
      'email',
      'banner_image_url',
      'logo_url',
      'submit_another_form',
      'show_blank_form',
      'save_draft_to_browser',
      'starts_at',
      'expires_at',
      'meta',
    ]);

    // Reject unsafe redirect targets at the write path — defense-in-depth for
    // the shared-form redirect XSS. See isSafeRedirectUrl.
    if (
      typeof updateObj.redirect_url === 'string' &&
      updateObj.redirect_url.trim() &&
      !isSafeRedirectUrl(updateObj.redirect_url)
    ) {
      NcError.get(context).badRequest(
        'Invalid redirect_url: only http(s) or relative URLs are allowed',
      );
    }

    if (updateObj?.logo_url) {
      updateObj.logo_url = this.serializeAttachmentJSON(updateObj.logo_url);
    }

    if (updateObj?.banner_image_url) {
      updateObj.banner_image_url = this.serializeAttachmentJSON(
        updateObj.banner_image_url,
      );
    }

    // update meta
    const res = await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.FORM_VIEW,
      prepareForDb(updateObj),
      {
        fk_view_id: formId,
      },
    );

    await NocoCache.update(
      context,
      `${CacheScope.FORM_VIEW}:${formId}`,
      prepareForResponse(updateObj),
    );

	logger.debug(`<<< Exiting update(context=${context},formId=${formId},body=${body},ncMeta=${ncMeta})`);
    return res;
  }

  async getColumns(context: NcContext, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering getColumns(context=${context},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting getColumns(context=${context},ncMeta=${ncMeta})`);
    return (this.columns = await FormViewColumn.list(
      context,
      this.fk_view_id,
      ncMeta,
    ));
  }

  static async getWithInfo(
    context: NcContext,
    formViewId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering getWithInfo(context=${context},formViewId=${formViewId},ncMeta=${ncMeta})`);
	const _start_getWithInfo = Date.now();
	logger.info(`getWithInfo(context=${context}, formViewId=${formViewId}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_getWithInfo} ms`);
    const form = await this.get(context, formViewId, ncMeta);
    await form.getColumns(context, ncMeta);
	logger.debug(`<<< Exiting getWithInfo(context=${context},formViewId=${formViewId},ncMeta=${ncMeta})`);
    return form;
  }

  static serializeAttachmentJSON(attachment): string | null {
    if (attachment) {
	logger.debug(`>>> Entering serializeAttachmentJSON(attachment=${attachment})`);
	logger.debug(`<<< Exiting serializeAttachmentJSON(attachment=${attachment})`);
      return serializeJSON(
        extractProps(deserializeJSON(attachment), [
          'url',
          'path',
          'title',
          'mimetype',
          'size',
          'icon',
        ]),
      );
    }
    return attachment;
  }

  protected static async convertAttachmentType(
    formAttachments: Record<string, any>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering convertAttachmentType(formAttachments=${formAttachments},ncMeta=${ncMeta})`);
    try {
      if (formAttachments) {
        const promises = [];

        for (const key in formAttachments) {
          if (
            formAttachments[key] &&
            typeof formAttachments[key] === 'string'
          ) {
            formAttachments[key] = deserializeJSON(formAttachments[key]);
          }

          promises.push(
            PresignedUrl.signAttachment(
              {
                attachment: formAttachments[key],
              },
              ncMeta,
            ),
          );
        }
        await Promise.all(promises);
      }
    } catch {}
	logger.error(`Exception in convertAttachmentType(formAttachments=${formAttachments},ncMeta=${ncMeta}): (no error binding)`);
	logger.debug(`<<< Exiting convertAttachmentType(formAttachments=${formAttachments},ncMeta=${ncMeta})`);
    return formAttachments;
  }

  static async validateFormScheduling(
    context: NcContext,
    viewId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering validateFormScheduling(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
	const _start_validateFormScheduling = Date.now();
    if (!isEE) return;

    const formView = await this.get(context, viewId, ncMeta);
	logger.debug(`validateFormScheduling(context=${context},viewId=${viewId},ncMeta=${ncMeta}): formView → ${formView}`);
	logger.info(`validateFormScheduling(context=${context}, viewId=${viewId}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_validateFormScheduling} ms`);
    if (!formView) return;

    const now = dayjs.utc();
	logger.debug(`validateFormScheduling(context=${context},viewId=${viewId},ncMeta=${ncMeta}): now → ${now}`);

    if (formView.starts_at) {
      if (dayjs.utc(formView.starts_at).isAfter(now)) {
        NcError.get(context).badRequest(
          'This form is not yet accepting responses',
        );
      }
    }

    if (formView.expires_at) {
      if (dayjs.utc(formView.expires_at).isBefore(now)) {
		logger.debug(`<<< Exiting validateFormScheduling(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
        NcError.get(context).badRequest(
          'This form is no longer accepting responses',
        );
      }
    }
  }
}
