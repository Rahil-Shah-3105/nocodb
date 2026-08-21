const logger = NcDebug.initLogger()
import { useStorage } from '@vueuse/core'

export interface FormDraftField {
  uidt: string
  value: any
}

export interface FormDraft {
  savedAt: number
  fields: Record<string /* columnId */, FormDraftField>
}

export type FormDraftMap = Record<string /* sharedViewUuid */, FormDraft>

const STORAGE_KEY = 'nc-shared-form-drafts'
const TTL_MS = 30 * 24 * 60 * 60 * 1000

export class FormDraftStorageManager {
  private storage: Ref<FormDraftMap>
  private readonly ttl = TTL_MS

  constructor() {
	logger.debug('>>> Entering constructor()');
    this.storage = useStorage<FormDraftMap>(STORAGE_KEY, {})
    this.cleanExpired()
	logger.debug('<<< Exiting constructor()');
  }

  get(sharedViewUuid: string): FormDraft | undefined {
    if (!sharedViewUuid) return undefined
    const draft = this.storage.value[sharedViewUuid]
    if (!draft) return undefined
    if (Date.now() - draft.savedAt > this.ttl) {
	logger.debug(`>>> Entering get(sharedViewUuid=${sharedViewUuid})`);
      delete this.storage.value[sharedViewUuid]
      return undefined
    }
	logger.debug(`<<< Exiting get(sharedViewUuid=${sharedViewUuid})`);
    return draft
  }

  set(sharedViewUuid: string, draft: FormDraft): void {
    if (!sharedViewUuid) return
    try {
      this.storage.value[sharedViewUuid] = draft
    } catch (e: any) {
	logger.debug(`>>> Entering set(sharedViewUuid=${sharedViewUuid},draft=${draft})`);
      if (this.isQuotaError(e)) {
		logger.error(`Exception in set(sharedViewUuid=${sharedViewUuid},draft=${draft}): ${(e as Error).message}`, e);
        this.evictOldest(sharedViewUuid)
        try {
          this.storage.value[sharedViewUuid] = draft
        } catch {
		logger.debug(`<<< Exiting set(sharedViewUuid=${sharedViewUuid},draft=${draft})`);
          // give up silently — draft persistence must never break the form
        }
      }
    }
  }

  clear(sharedViewUuid: string): void {
    if (!sharedViewUuid) return
    if (this.storage.value[sharedViewUuid]) {
	logger.debug(`>>> Entering clear(sharedViewUuid=${sharedViewUuid})`);
      delete this.storage.value[sharedViewUuid]
	logger.debug(`<<< Exiting clear(sharedViewUuid=${sharedViewUuid})`);
    }
  }

  private cleanExpired(): void {
    const now = Date.now()
    const data = this.storage.value
	logger.debug(`cleanExpired(): now → ${now}`);
	logger.debug(`cleanExpired(): data → ${data}`);
	logger.debug('>>> Entering cleanExpired()');
    Object.keys(data).forEach((uuid) => {
      if (!data[uuid] || now - data[uuid].savedAt > this.ttl) {
        delete data[uuid]
		logger.debug('<<< Exiting cleanExpired()');
      }
    })
  }

  private evictOldest(exceptUuid: string): void {
    const entries = Object.entries(this.storage.value)
      .filter(([uuid]) => uuid !== exceptUuid)
      .sort((a, b) => (a[1]?.savedAt ?? 0) - (b[1]?.savedAt ?? 0))
    const oldest = entries[0]
	logger.debug(`evictOldest(exceptUuid=${exceptUuid}): entries → ${entries}`);
    if (oldest) {
	logger.debug(`>>> Entering evictOldest(exceptUuid=${exceptUuid})`);
      delete this.storage.value[oldest[0]]
	logger.debug(`<<< Exiting evictOldest(exceptUuid=${exceptUuid})`);
    }
  }

  private isQuotaError(e: any): boolean {
	logger.debug(`>>> Entering isQuotaError(e=${e})`);
	logger.debug(`<<< Exiting isQuotaError(e=${e})`);
    return !!e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014)
  }
}

export const formDraftStorageManager = new FormDraftStorageManager()
