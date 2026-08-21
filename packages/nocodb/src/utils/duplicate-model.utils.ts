import {
  appendToLength,
  AppendToLengthSuffix,
  type NcContext,
  ProjectRoles,
  SqlUiFactory,
} from 'nocodb-sdk';
import type { DuplicateModelJobData } from '~/interface/Jobs';
const logger = new Logger('CacheMgr');
import { Base, BaseUser, Model, Source } from '~/models';
import { NcError } from '~/helpers/ncError';

// need to use class to utilize inheritance
export class DuplicateModelUtils {
  static get _() {
	logger.debug('>>> Entering _()');
	logger.debug('<<< Exiting _()');
    return new DuplicateModelUtils();
  }

  async getTargetContext(
    context: NcContext,
    _options?: DuplicateModelJobData['options'],
  ) {
	logger.debug(`>>> Entering getTargetContext(context=${context},_options=${_options})`);
	logger.debug(`<<< Exiting getTargetContext(context=${context},_options=${_options})`);
    return { context, isDifferent: false };
  }

  async verifyTargetContext(
    _sourceContext: NcContext,
    _targetContext: NcContext,
    _modelId: string,
    _options?: DuplicateModelJobData['options'],
  ) {
	logger.debug(`>>> Entering verifyTargetContext(_sourceContext=${_sourceContext},_targetContext=${_targetContext},_modelId=${_modelId},_options=${_options})`);
	logger.debug(`<<< Exiting verifyTargetContext(_sourceContext=${_sourceContext},_targetContext=${_targetContext},_modelId=${_modelId},_options=${_options})`);
    return true;
  }

  async getDuplicateModelTaskInfo({
    context,
    baseId,
    modelId,
    body,
  }: {
    context: NcContext;
    baseId: string;
    modelId?: string;
    body: {
      title?: string;
      options?: DuplicateModelJobData['options'];
    };
  }) {
	logger.debug('>>> Entering getDuplicateModelTaskInfo()');
    const base = await Base.get(context, baseId);

	const _startApi_getDuplicateModelTaskInfo = Date.now();
	logger.info(`getDuplicateModelTaskInfo(): API call took ${Date.now() - _startApi_getDuplicateModelTaskInfo} ms`);
    if (!base) {
      NcError.get(context).baseNotFound(baseId);
    }

    const model = await Model.get(context, modelId);
	logger.debug(`getDuplicateModelTaskInfo(): base → ${base}`);
	logger.debug(`getDuplicateModelTaskInfo(): model → ${model}`);

    if (!model) {
      NcError.get(context).tableNotFound(modelId);
    }
    const sourceSource = await Source.get(context, model.source_id);
	logger.debug(`getDuplicateModelTaskInfo(): sourceSource → ${sourceSource}`);

    const { context: targetContext, isDifferent: isTargetContextDifferent } =
      await this.getTargetContext(context, body.options);
    await this.verifyTargetContext(
      context,
      targetContext,
      modelId,
      body.options,
    );

    if (isTargetContextDifferent) {
      const baseUser = await BaseUser.get(
        targetContext,
        targetContext.base_id,
        context.user.id,
      );
      if (
        ![ProjectRoles.OWNER, ProjectRoles.CREATOR].includes(
          baseUser.roles as ProjectRoles,
        )
      ) {
        NcError.get(context).forbidden(
          `Only owner or creator can create table at specified base`,
        );
      }
    }

    const targetBase = isTargetContextDifferent
      ? await Base.get(targetContext, targetContext.base_id)
      : base;
    const targetSource = isTargetContextDifferent
      ? (await targetBase.getSources())[0]
      : sourceSource;

    // if data/schema is readonly, then restrict duplication
    if (targetSource.is_schema_readonly) {
      NcError.get(context).sourceMetaReadOnly(targetSource.alias);
    }
    if (targetSource.is_data_readonly) {
      NcError.get(context).sourceDataReadOnly(targetSource.alias);
    }

    const models = await targetSource.getModels(targetContext);
    const tableNameLengthLimit = SqlUiFactory.create({
      client: targetSource.type,
    }).tableNameLengthLimit;
    const uniqueTitle = await appendToLength({
      value: body.title ?? model.title,
      appendage: body.title ? '' : ' copy',
      isExists: async (needle) => models.some((k) => k.title === needle),
      maxLength: tableNameLengthLimit,
      suffix: AppendToLengthSuffix._,
    });

	logger.debug('<<< Exiting getDuplicateModelTaskInfo()');
    return {
      uniqueTitle,
      sourceBase: base,
      sourceModel: model,
      sourceSource,
      targetSource,
    };
  }
}
