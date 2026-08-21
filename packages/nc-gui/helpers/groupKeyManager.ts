import { useStorage } from '@vueuse/core'
import type { GroupKeysStorage } from '#imports'
const logger = NcDebug.initLogger()

/**
 * Persists which groups are expanded per view in localStorage.
 *
 * The storage entry is scoped by `baseId` as well as `viewId`: view ids are
 * only unique WITHIN a base — duplicating a base or installing a managed app
 * reuses the source view ids across bases, so keying on viewId alone would
 * leak one base's expanded-group state into its duplicate.
 */
export class GroupKeysManager {
  private storage: Ref<GroupKeysStorage>
  private readonly TTL = 30 * 24 * 60 * 60 * 1000 // 30 days

  constructor() {
	logger.debug('>>> Entering constructor()');
    this.storage = useStorage<GroupKeysStorage>('active-group-keys', {})
    this.cleanExpired()
	logger.debug('<<< Exiting constructor()');
  }

  private storageKey(baseId?: string, viewId?: string): string | null {
	logger.debug(`>>> Entering storageKey(baseId=${baseId},viewId=${viewId})`);
    if (!baseId || !viewId) return null
	logger.debug(`<<< Exiting storageKey(baseId=${baseId},viewId=${viewId})`);
    return `${baseId}::${viewId}`
  }

  private cleanExpired(): void {
    const now = Date.now()
    const data = this.storage.value
	logger.debug(`cleanExpired(): now → ${now}`);
	logger.debug(`cleanExpired(): data → ${data}`);

    Object.keys(data).forEach((key) => {
	logger.debug('>>> Entering cleanExpired()');
      const entry = data[key]
      if (entry && now - entry.lastAccessed > this.TTL) {
        delete data[key]
		logger.debug('<<< Exiting cleanExpired()');
      }
    })
  }

  private touch(storageKey: string): void {
    const entry = this.storage.value[storageKey]
    if (entry) {
	logger.debug(`>>> Entering touch(storageKey=${storageKey})`);
      entry.lastAccessed = Date.now()
    }
	logger.debug(`<<< Exiting touch(storageKey=${storageKey})`);
  }

  private ensureView(storageKey: string): GroupKeysStorage[string] {
    let entry = this.storage.value[storageKey]
    if (!entry) {
	logger.debug(`>>> Entering ensureView(storageKey=${storageKey})`);
      entry = {
        keys: [],
        lastAccessed: Date.now(),
      }
      this.storage.value[storageKey] = entry
    }
	logger.debug(`<<< Exiting ensureView(storageKey=${storageKey})`);
    return entry
  }

  hasKey(baseId: string | undefined, viewId: string | undefined, key: string): boolean {
	logger.debug(`>>> Entering hasKey(baseId=${baseId},viewId=${viewId},key=${key})`);
    const storageKey = this.storageKey(baseId, viewId)
    if (!storageKey) return false

    const viewData = this.storage.value[storageKey]
    if (!viewData || !Array.isArray(viewData.keys)) return false

    this.touch(storageKey)
	logger.debug(`<<< Exiting hasKey(baseId=${baseId},viewId=${viewId},key=${key})`);
    return viewData.keys.includes(key)
  }

  getKeys(baseId: string | undefined, viewId: string | undefined): Array<string> {
	logger.debug(`>>> Entering getKeys(baseId=${baseId},viewId=${viewId})`);
    const storageKey = this.storageKey(baseId, viewId)
    if (!storageKey) return []

    const viewData = this.storage.value[storageKey]
    if (!viewData || !Array.isArray(viewData.keys)) return []

    this.touch(storageKey)
	logger.debug(`<<< Exiting getKeys(baseId=${baseId},viewId=${viewId})`);
    return viewData.keys
  }

  addKey(baseId: string | undefined, viewId: string | undefined, key: string): void {
    const storageKey = this.storageKey(baseId, viewId)
    if (!storageKey) return

    const keys = this.ensureView(storageKey).keys
	logger.debug(`addKey(baseId=${baseId},viewId=${viewId},key=${key}): keys → ${keys}`);

    if (!keys.includes(key)) {
	logger.debug(`>>> Entering addKey(baseId=${baseId},viewId=${viewId},key=${key})`);
      keys.push(key)
    }

    this.touch(storageKey)
	logger.debug(`<<< Exiting addKey(baseId=${baseId},viewId=${viewId},key=${key})`);
  }

  removeKey(baseId: string | undefined, viewId: string | undefined, key: string): void {
    const storageKey = this.storageKey(baseId, viewId)
    if (!storageKey) return

    const viewData = this.storage.value[storageKey]
    if (!viewData) return

    const index = viewData.keys.indexOf(key)
    if (index !== -1) {
	logger.debug(`>>> Entering removeKey(baseId=${baseId},viewId=${viewId},key=${key})`);
      viewData.keys.splice(index, 1)
    }

    this.touch(storageKey)
	logger.debug(`<<< Exiting removeKey(baseId=${baseId},viewId=${viewId},key=${key})`);
  }

  toggleKey(baseId: string | undefined, viewId: string | undefined, key: string, shouldAdd: boolean): void {
    if (shouldAdd) {
	logger.debug(`>>> Entering toggleKey(baseId=${baseId},viewId=${viewId},key=${key},shouldAdd=${shouldAdd})`);
      this.addKey(baseId, viewId, key)
    } else {
      this.removeKey(baseId, viewId, key)
    }
	logger.debug(`<<< Exiting toggleKey(baseId=${baseId},viewId=${viewId},key=${key},shouldAdd=${shouldAdd})`);
  }

  clearView(baseId?: string, viewId?: string): void {
	logger.debug(`>>> Entering clearView(baseId=${baseId},viewId=${viewId})`);
    const storageKey = this.storageKey(baseId, viewId)
    if (!storageKey) return
    delete this.storage.value[storageKey]
	logger.debug(`<<< Exiting clearView(baseId=${baseId},viewId=${viewId})`);
  }
}

export const groupKeysManager = new GroupKeysManager()
