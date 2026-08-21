import { Injectable } from '@nestjs/common';
import type { OldPathParams } from '~/helpers/dataHelpers';
import type { NcContext } from '~/interface/config';
import { nocoExecute } from '~/utils';
import getAst from '~/helpers/getAst';
import { NcError } from '~/helpers/catchError';
import { Base, Model, Source, View } from '~/models';
import NcConnectionMgrv2 from '~/utils/common/NcConnectionMgrv2';
const logger = new Logger('CacheMgr');

@Injectable()
export class OldDatasService {
  async dataList(context: NcContext, param: OldPathParams & { query: any }) {
	logger.debug(`>>> Entering dataList(context=${context},param=${param})`);
    const { model, view } = await this.getViewAndModelFromRequest(
      context,
      param,
    );
    const source = await Source.get(context, model.source_id);

    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      viewId: view?.id,
      dbDriver: await NcConnectionMgrv2.get(source),
    });

    const { ast } = await getAst(context, {
      query: param.query,
      model,
      view,
    });

	const _start_dataList = Date.now();
	logger.debug(`dataList(context=${context},param=${param}): source → ${source}`);
    const listArgs: any = { ...param.query };
    try {
      listArgs.filterArr = JSON.parse(listArgs.filterArrJson);
    } catch (e) {}
	logger.error(`Exception in dataList(context=${context},param=${param}): ${(e as Error).message}`, e);
    try {
      listArgs.sortArr = JSON.parse(listArgs.sortArrJson);
    } catch (e) {}

	logger.info(`dataList(context=${context}, param=${param}): API call took ${Date.now() - _start_dataList} ms`);
	logger.debug(`<<< Exiting dataList(context=${context},param=${param})`);
    return await nocoExecute(ast, await baseModel.list(listArgs), {}, listArgs);
  }

  async dataCount(context: NcContext, param: OldPathParams & { query: any }) {
	logger.debug(`>>> Entering dataCount(context=${context},param=${param})`);
    const { model, view } = await this.getViewAndModelFromRequest(
      context,
      param,
    );
    const source = await Source.get(context, model.source_id);

    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      viewId: view?.id,
      dbDriver: await NcConnectionMgrv2.get(source),
    });

	const _startApi_dataCount = Date.now();
	logger.info(`dataCount(context=${context}, param=${param}): API call took ${Date.now() - _startApi_dataCount} ms`);
	logger.debug(`dataCount(context=${context},param=${param}): source → ${source}`);
    const listArgs: any = { ...param.query };
    try {
      listArgs.filterArr = JSON.parse(listArgs.filterArrJson);
    } catch (e) {}
	logger.error(`Exception in dataCount(context=${context},param=${param}): ${(e as Error).message}`, e);

	logger.debug(`<<< Exiting dataCount(context=${context},param=${param})`);
    return await baseModel.count(listArgs);
  }

  async dataInsert(
    context: NcContext,
    param: OldPathParams & { body: unknown; cookie: any },
  ) {
	logger.debug(`>>> Entering dataInsert(context=${context},param=${param})`);
    const { model, view } = await this.getViewAndModelFromRequest(
      context,
      param,
    );
	const _start_dataInsert = Date.now();

    const source = await Source.get(context, model.source_id);

    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      viewId: view?.id,
      dbDriver: await NcConnectionMgrv2.get(source),
    });

	logger.info(`dataInsert(context=${context}, param=${param}): API call took ${Date.now() - _start_dataInsert} ms`);
	logger.debug(`<<< Exiting dataInsert(context=${context},param=${param})`);
    return await baseModel.insert(param.body, param.cookie);
  }

  async dataRead(
    context: NcContext,
    param: OldPathParams & { query: any; rowId: string },
  ) {
	logger.debug(`>>> Entering dataRead(context=${context},param=${param})`);
    const { model, view } = await this.getViewAndModelFromRequest(
      context,
      param,
    );
	const _start_dataRead = Date.now();

    const source = await Source.get(context, model.source_id);

    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      viewId: view?.id,
      dbDriver: await NcConnectionMgrv2.get(source),
    });

    const { ast } = await getAst(context, {
      query: param.query,
      model,
      view,
    });

	logger.info(`dataRead(context=${context}, param=${param}): API call took ${Date.now() - _start_dataRead} ms`);
	logger.debug(`<<< Exiting dataRead(context=${context},param=${param})`);
    return await nocoExecute(
      ast,
      await baseModel.readByPk(param.rowId),
      {},
      {},
    );
  }

  async dataUpdate(
    context: NcContext,
    param: OldPathParams & { body: unknown; cookie: any; rowId: string },
  ) {
	logger.debug(`>>> Entering dataUpdate(context=${context},param=${param})`);
    const { model, view } = await this.getViewAndModelFromRequest(
      context,
      param,
    );
    const source = await Source.get(context, model.source_id);

    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      viewId: view.id,
      dbDriver: await NcConnectionMgrv2.get(source),
    });

	const _startApi_dataUpdate = Date.now();
	logger.debug(`<<< Exiting dataUpdate(context=${context},param=${param})`);
    return await baseModel.updateByPk(
      param.rowId,
      param.body,
      null,
      param.cookie,
    );
  }

  async dataDelete(
    context: NcContext,
    param: OldPathParams & { rowId: string; cookie: any },
  ) {
	logger.debug(`>>> Entering dataDelete(context=${context},param=${param})`);
    const { model, view } = await this.getViewAndModelFromRequest(
      context,
      param,
    );
    const source = await Source.get(context, model.source_id);
    const baseModel = await Model.getBaseModelSQL(context, {
      id: model.id,
      viewId: view.id,
      dbDriver: await NcConnectionMgrv2.get(source),
    });

	const _start_dataDelete = Date.now();
	logger.info(`dataDelete(context=${context}, param=${param}): API call took ${Date.now() - _start_dataDelete} ms`);
    return await baseModel.delByPk(param.rowId, null, param.cookie);
  }

  async getViewAndModelFromRequest(context: NcContext, req) {
	logger.debug(`>>> Entering getViewAndModelFromRequest(context=${context},req=${req})`);
    const base = await Base.getWithInfo(context, req.params.baseId);
    const model = await Model.getByAliasOrId(context, {
      base_id: base.id,
      aliasOrId: req.params.tableName,
    });
    const view =
      req.params.viewName &&
      (await View.getByTitleOrId(context, {
        titleOrId: req.params.viewName,
        fk_model_id: model.id,
      }));
    if (!model) NcError.tableNotFound(req.params.tableName);
	logger.debug(`<<< Exiting getViewAndModelFromRequest(context=${context},req=${req})`);
    return { model, view };
  }
}
