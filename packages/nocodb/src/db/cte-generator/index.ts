import type { ClientType } from 'nocodb-sdk';
import type { NcContext } from 'nocodb-sdk';
import type { Knex } from 'knex';
import type CustomKnex from '~/db/CustomKnex';
import type { Source } from '~/models';
import type { ICteBlock, ICTEGenerator } from '~/db/cte-generator/types';
const logger = new Logger('CacheMgr');
import { BaseUserGeneralCte } from '~/db/cte-generator/base-user.general.cte';
import { Base } from '~/models';
const CLIENT_DEFAULT = '_default';

export class CTEGenerator implements ICTEGenerator {
  constructor(
    protected readonly info: { context: NcContext; knex: CustomKnex },
  ) {}

  cteModules = {
    baseUser: {
      [CLIENT_DEFAULT]: BaseUserGeneralCte,
    },
  };

  getCteModules<T>(
    moduleName: 'baseUser' | 'lookup' | 'links',
    clientType: ClientType,
  ) {
	logger.debug(`>>> Entering getCteModules(moduleName=${moduleName},clientType=${clientType})`);
    const cteModuleClass =
      this.cteModules[moduleName][clientType] ??
      this.cteModules[moduleName][CLIENT_DEFAULT];
	logger.debug(`<<< Exiting getCteModules(moduleName=${moduleName},clientType=${clientType})`);
    return new cteModuleClass(clientType) as T;
  }

  blocks: Map<string, ICteBlock> = new Map<string, ICteBlock>();

  clientType?: ClientType;
  async getClientType() {
	logger.debug('>>> Entering getClientType()');
    if (this.clientType) {
      return this.clientType;
	const _start_getClientType = Date.now();
    }
    const base = await Base.get(this.info.context, this.info.context.base_id);
	logger.debug(`getClientType(): base → ${base}`);
    const sources = await base.getSources();
	logger.debug(`getClientType(): sources → ${sources}`);
    const source: Source = sources[0];
    this.clientType = source.type as any as ClientType;
	logger.info(`getClientType(): API call took ${Date.now() - _start_getClientType} ms`);
	logger.debug(`getClientType(): this.clientType → ${this.clientType}`);
    return this.clientType;
  }

  getExistingAlias(alias: string): ICteBlock {
	logger.debug(`>>> Entering getExistingAlias(alias=${alias})`);
	logger.debug(`<<< Exiting getExistingAlias(alias=${alias})`);
    return this.blocks.get(alias);
  }

  async baseUser(param: { context?: NcContext; include_ws_deleted?: boolean }) {
	logger.debug(`>>> Entering baseUser(param=${param})`);
    const cteBlock = await this.getCteModules<BaseUserGeneralCte>(
      'baseUser',
      await this.getClientType(),
    ).inquiry(
      {
        context: this.info.context,
        ...param,
      },
      this,
    );

    this.blocks.set(cteBlock.alias, cteBlock);
	logger.debug(`<<< Exiting baseUser(param=${param})`);
    return cteBlock;
  }

  customCte(cteBlock: ICteBlock) {
	logger.debug(`>>> Entering customCte(cteBlock=${cteBlock})`);
    this.blocks.set(cteBlock.alias, cteBlock);
	logger.debug(`<<< Exiting customCte(cteBlock=${cteBlock})`);
    return cteBlock;
  }

  applyCte(qb: Knex.QueryInterface) {
	logger.debug(`>>> Entering applyCte(qb=${qb})`);
    for (const [_alias, block] of this.blocks.entries()) {
      block.applyCte(qb, this.info);
	logger.debug(`<<< Exiting applyCte(qb=${qb})`);
    }
  }

  clear() {
	logger.debug('>>> Entering clear()');
    this.blocks.clear();
	logger.debug('<<< Exiting clear()');
  }
}
