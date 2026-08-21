import type { Base } from '../lib/Api';
import type { InternalAPI } from './types';
import type { Workspace } from './workspace';
import logger from "../utils/logger.js";

export class NocoDBBase implements Base {
  readonly id: string;
  private workspace: Workspace;
  private readonly internalAPI: InternalAPI;

  constructor(internalApi: InternalAPI, id: string, workspace: Workspace) {
	logger.debug(`>>> Entering constructor(internalApi=${internalApi},id=${id},workspace=${workspace})`);
    this.internalAPI = internalApi;
    this.id = id;
    this.workspace = workspace;
  }
}
