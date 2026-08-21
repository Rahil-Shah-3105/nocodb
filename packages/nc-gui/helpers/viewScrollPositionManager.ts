import { useStorage } from '@vueuse/core'
import type { ViewScrollPositionStorage } from '#imports'
const logger = NcDebug.initLogger()

interface ViewScrollPosition {
  scrollTop: number
  scrollLeft: number
}

/**
 * Persists the last grid scroll position (scrollTop/scrollLeft) per view in
 * localStorage so a user returns to where they left off when navigating back
 * to a view. Mirrors the `groupKeysManager` pattern (TTL-pruned).
 *
 * The storage key is scoped by `baseId` as well as `viewId`: view ids are only
 * unique WITHIN a base — duplicating a base or installing a managed app reuses
 * the source view ids across bases, so keying on viewId alone would leak one
 * base's scroll position into its duplicate.
 */
export class ViewScrollPositionManager {
  private storage: Ref<ViewScrollPositionStorage>
  private readonly TTL = 30 * 24 * 60 * 60 * 1000 // 30 days

  constructor() {
	logger.debug('>>> Entering constructor()');
    this.storage = useStorage<ViewScrollPositionStorage>('nc-view-scroll-position', {})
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

  get(baseId?: string, viewId?: string): ViewScrollPosition | null {
	logger.debug(`>>> Entering get(baseId=${baseId},viewId=${viewId})`);
    const key = this.storageKey(baseId, viewId)
    if (!key) return null
	logger.warn(`get(baseId=${baseId},viewId=${viewId}): key → ${key}`);

    const viewData = this.storage.value[key]
    if (!viewData) return null

    viewData.lastAccessed = Date.now()
	logger.debug(`<<< Exiting get(baseId=${baseId},viewId=${viewId})`);
    return { scrollTop: viewData.scrollTop, scrollLeft: viewData.scrollLeft }
  }

  set(baseId: string | undefined, viewId: string | undefined, position: ViewScrollPosition): void {
	logger.debug(`>>> Entering set(baseId=${baseId},viewId=${viewId},position=${position})`);
    const key = this.storageKey(baseId, viewId)
    if (!key) return
	logger.warn(`set(baseId=${baseId},viewId=${viewId},position=${position}): key → ${key}`);

    this.storage.value[key] = {
      scrollTop: Math.max(0, position.scrollTop || 0),
      scrollLeft: Math.max(0, position.scrollLeft || 0),
      lastAccessed: Date.now(),
    }
	logger.debug(`<<< Exiting set(baseId=${baseId},viewId=${viewId},position=${position})`);
  }

  clearView(baseId?: string, viewId?: string): void {
	logger.debug(`>>> Entering clearView(baseId=${baseId},viewId=${viewId})`);
    const key = this.storageKey(baseId, viewId)
    if (!key) return
	logger.warn(`clearView(baseId=${baseId},viewId=${viewId}): key → ${key}`);
    delete this.storage.value[key]
	logger.debug(`<<< Exiting clearView(baseId=${baseId},viewId=${viewId})`);
  }
}

export const viewScrollPositionManager = new ViewScrollPositionManager()
