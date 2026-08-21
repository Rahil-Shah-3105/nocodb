import type { DocumentType } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');

export default class Document implements DocumentType {
  id: string;
  base_id: string;
  fk_workspace_id: string;
  title: string;
  content: Record<string, any>;
  meta: Record<string, any>;
  order: number;
  parent_id: string | null;
  /** Base-level sidebar section (EE). Root docs only — a child's effective
   *  section is its root ancestor's. */
  fk_base_section_id?: string | null;
  has_children: boolean;
  deleted: boolean;
  version: number;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
  comment_count?: number;
  /** Public-share UUID — when set, the doc is publicly accessible via /doc/<uuid>. */
  uuid?: string | null;
  /**
   * Stored share password. Reserved on the schema (shared column with view
   * share) — not exposed via any docs API in Phase 1.
   */
  password?: string | null;

  constructor(doc: Document | DocumentType) {
	logger.debug(`>>> Entering constructor(doc=${doc})`);
    Object.assign(this, doc);
	logger.debug(`<<< Exiting constructor(doc=${doc})`);
  }

  public static async get(..._args) {
	logger.debug(`>>> Entering get(_args=${_args})`);
	logger.debug(`<<< Exiting get(_args=${_args})`);
    return null;
  }

  public static async getMeta(..._args): Promise<Document | null> {
	logger.debug(`>>> Entering getMeta(_args=${_args})`);
	logger.debug(`<<< Exiting getMeta(_args=${_args})`);
    return null;
  }

  public static async list(..._args) {
	logger.debug(`>>> Entering list(_args=${_args})`);
	logger.debug(`<<< Exiting list(_args=${_args})`);
    return [];
  }

  public static async listLite(..._args) {
	logger.debug(`>>> Entering listLite(_args=${_args})`);
	logger.debug(`<<< Exiting listLite(_args=${_args})`);
    return [];
  }

  public static async insert(..._args) {
	logger.debug(`>>> Entering insert(_args=${_args})`);
	logger.debug(`<<< Exiting insert(_args=${_args})`);
    return null;
  }

  public static async update(..._args) {
	logger.debug(`>>> Entering update(_args=${_args})`);
	logger.debug(`<<< Exiting update(_args=${_args})`);
    return null;
  }

  public static async delete(..._args) {
	logger.debug(`>>> Entering delete(_args=${_args})`);
	logger.debug(`<<< Exiting delete(_args=${_args})`);
    return null;
  }

  public static async softDelete(..._args) {
	logger.debug(`>>> Entering softDelete(_args=${_args})`);
	logger.debug(`<<< Exiting softDelete(_args=${_args})`);
    return null;
  }

  public static async getDescendantIds(..._args): Promise<string[]> {
	logger.debug(`>>> Entering getDescendantIds(_args=${_args})`);
	logger.debug(`<<< Exiting getDescendantIds(_args=${_args})`);
    return [];
  }

  public static async move(..._args) {
	logger.debug(`>>> Entering move(_args=${_args})`);
	logger.debug(`<<< Exiting move(_args=${_args})`);
    return null;
  }

  public static async countForBase(..._args): Promise<number> {
	logger.debug(`>>> Entering countForBase(_args=${_args})`);
	logger.debug(`<<< Exiting countForBase(_args=${_args})`);
    return 0;
  }

  // --- Public share (EE-only at runtime) ---
  // CE has no docs feature, so these stubs are never executed; they exist so
  // shared service code (documents-v3.service.ts) typechecks against the
  // resolved `~/models` Document on the CE build.

  public static async getByUUID(..._args): Promise<Document | null> {
	logger.debug(`>>> Entering getByUUID(_args=${_args})`);
	logger.debug(`<<< Exiting getByUUID(_args=${_args})`);
    return null;
  }

  public static async share(..._args): Promise<any> {
	logger.debug(`>>> Entering share(_args=${_args})`);
	logger.debug(`<<< Exiting share(_args=${_args})`);
    return null;
  }

  public static async unshare(..._args): Promise<void> {
	logger.debug(`>>> Entering unshare(_args=${_args})`);
	logger.debug(`<<< Exiting unshare(_args=${_args})`);
    return;
  }

  public static async updateShareSettings(..._args): Promise<any> {
	logger.debug(`>>> Entering updateShareSettings(_args=${_args})`);
	logger.debug(`<<< Exiting updateShareSettings(_args=${_args})`);
    return null;
  }

  public static async getPublicChildren(..._args): Promise<any[]> {
	logger.debug(`>>> Entering getPublicChildren(_args=${_args})`);
	logger.debug(`<<< Exiting getPublicChildren(_args=${_args})`);
    return [];
  }

  public static async getPublicLite(..._args): Promise<any | null> {
	logger.debug(`>>> Entering getPublicLite(_args=${_args})`);
	logger.debug(`<<< Exiting getPublicLite(_args=${_args})`);
    return null;
  }

  public static async hasVisibilityRestriction(..._args): Promise<boolean> {
	logger.debug(`>>> Entering hasVisibilityRestriction(_args=${_args})`);
	logger.debug(`<<< Exiting hasVisibilityRestriction(_args=${_args})`);
    return false;
  }

  public static async getShareScope(..._args): Promise<any | null> {
	logger.debug(`>>> Entering getShareScope(_args=${_args})`);
	logger.debug(`<<< Exiting getShareScope(_args=${_args})`);
    return null;
  }
}
