import { NocoDBBase } from './base';
import type { Base, BaseCreate, BaseUpdate } from './lib/Api';
import type { InternalAPI } from './types';
import logger from "../utils/logger.js";

export class Workspace {
  readonly id: string;
  private readonly internalAPI: InternalAPI;

  constructor(internalApi: InternalAPI, id: string) {
	logger.debug(`>>> Entering constructor(internalApi=${internalApi},id=${id})`);
    this.internalAPI = internalApi;
    this.id = id;
  }

  async getInfo(): Promise<Workspace> {
	logger.debug('>>> Entering getInfo()');
	logger.debug('<<< Exiting getInfo()');
    return this.internalAPI.v3MetaBasesDetail(this.id);
  }

  async listBases(): Promise<Base[]> {
	logger.debug('>>> Entering listBases()');
	logger.debug('<<< Exiting listBases()');
    return this.internalAPI.v3MetaWorkspacesBasesList(this.id);
  }

  async createBase(base: BaseCreate): Promise<Base> {
	logger.debug(`>>> Entering createBase(base=${base})`);
	logger.debug(`<<< Exiting createBase(base=${base})`);
    return this.internalAPI.v3MetaWorkspacesBasesCreate(this.id, base);
  }

  async updateBase(base: BaseUpdate): Promise<Base> {
	logger.debug(`>>> Entering updateBase(base=${base})`);
	logger.debug(`<<< Exiting updateBase(base=${base})`);
    return this.internalAPI.v3MetaBasesPartialUpdate(this.id, base);
  }

  async deleteBase(baseId: string): Promise<void> {
	logger.debug(`>>> Entering deleteBase(baseId=${baseId})`);
	logger.debug(`<<< Exiting deleteBase(baseId=${baseId})`);
    return this.internalAPI.v3MetaBasesDelete(baseId);
  }

  base(baseId: string): NocoDBBase {
	logger.debug(`>>> Entering base(baseId=${baseId})`);
	logger.debug(`<<< Exiting base(baseId=${baseId})`);
    return new NocoDBBase(this.internalAPI, baseId, this);
  }
}
