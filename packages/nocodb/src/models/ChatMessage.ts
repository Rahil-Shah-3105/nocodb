const logger = new Logger('CacheMgr');
export default class ChatMessage {
  id?: string;
  fk_session_id?: string;
  fk_workspace_id?: string;
  fk_base_id?: string;
  role?: string;
  content?: string | null;
  parts?: any[];
  files?: any[];
  model?: string;
  input_tokens?: number;
  output_tokens?: number;
  created_at?: string;

  constructor(data: ChatMessage) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(..._args) {
	logger.debug(`>>> Entering get(_args=${_args})`);
	logger.debug(`<<< Exiting get(_args=${_args})`);
    return null;
  }

  public static async list(..._args) {
	logger.debug(`>>> Entering list(_args=${_args})`);
	logger.debug(`<<< Exiting list(_args=${_args})`);
    return [];
  }

  static async insert(..._args) {
	logger.debug(`>>> Entering insert(_args=${_args})`);
	logger.debug(`<<< Exiting insert(_args=${_args})`);
    return null;
  }

  static async update(..._args) {
	logger.debug(`>>> Entering update(_args=${_args})`);
	logger.debug(`<<< Exiting update(_args=${_args})`);
    return null;
  }

  static async delete(..._args) {
	logger.debug(`>>> Entering delete(_args=${_args})`);
	logger.debug(`<<< Exiting delete(_args=${_args})`);
    return null;
  }

  static async deleteBySessionId(..._args) {
	logger.debug(`>>> Entering deleteBySessionId(_args=${_args})`);
	logger.debug(`<<< Exiting deleteBySessionId(_args=${_args})`);
    return;
  }

  static async countByWorkspaceAndMonth(..._args) {
	logger.debug(`>>> Entering countByWorkspaceAndMonth(_args=${_args})`);
	logger.debug(`<<< Exiting countByWorkspaceAndMonth(_args=${_args})`);
    return 0;
  }
}
