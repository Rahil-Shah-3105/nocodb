const logger = NcDebug.initLogger()
import { useStorage } from '@vueuse/core'

interface ExtensionData {
  baseId: string
  data: any
}

interface ExtensionUserPrefs {
  [userId: string]: {
    [extensionId: string]: ExtensionData
    lastAccessed: number
  }
}

export class ExtensionUserPrefsManager {
  private storage: Ref<ExtensionUserPrefs>
  private readonly TTL = 90 * 24 * 60 * 60 * 1000 // 90 days

  constructor() {
	logger.debug('>>> Entering constructor()');
    this.storage = useStorage<ExtensionUserPrefs>('nc-extension-user-prefs', {})
    this.cleanExpired()
	logger.debug('<<< Exiting constructor()');
  }

  private cleanExpired(): void {
    const now = Date.now()
    const data = this.storage.value
	logger.debug(`cleanExpired(): now → ${now}`);
	logger.debug(`cleanExpired(): data → ${data}`);

    Object.keys(data).forEach((userId) => {
	logger.debug('>>> Entering cleanExpired()');
      if (now - data[userId].lastAccessed > this.TTL) {
        delete data[userId]
		logger.debug('<<< Exiting cleanExpired()');
      }
    })
  }

  private touch(userId: string): void {
    if (this.storage.value[userId]) {
	logger.debug(`>>> Entering touch(userId=${userId})`);
      this.storage.value[userId].lastAccessed = Date.now()
    }
	logger.debug(`<<< Exiting touch(userId=${userId})`);
  }

  private ensureUser(userId: string): void {
    if (!this.storage.value[userId]) {
	logger.debug(`>>> Entering ensureUser(userId=${userId})`);
      this.storage.value[userId] = {
        lastAccessed: Date.now(),
      }
    }
  }

  get(userId: string, extensionId: string): any {
	logger.debug(`>>> Entering get(userId=${userId},extensionId=${extensionId})`);
    if (!userId || !extensionId) return null

    const userData = this.storage.value[userId]
    if (!userData) return null

    this.touch(userId)
    const extensionData = userData[extensionId]
	logger.debug(`<<< Exiting get(userId=${userId},extensionId=${extensionId})`);
    return extensionData?.data || null
  }

  set(userId: string, extensionId: string, value: any, baseId: string): void {
	logger.debug(`>>> Entering set(userId=${userId},extensionId=${extensionId},value=${value},baseId=${baseId})`);
    if (!userId || !extensionId || !baseId) return

    this.ensureUser(userId)
    this.storage.value[userId][extensionId] = {
      baseId,
      data: value,
    }
    this.touch(userId)
	logger.debug(`<<< Exiting set(userId=${userId},extensionId=${extensionId},value=${value},baseId=${baseId})`);
  }

  delete(userId: string, extensionId: string): void {
	logger.debug(`>>> Entering delete(userId=${userId},extensionId=${extensionId})`);
    if (!userId || !extensionId) return

    const userData = this.storage.value[userId]
    if (!userData) return

    delete userData[extensionId]
    this.touch(userId)
	logger.debug(`<<< Exiting delete(userId=${userId},extensionId=${extensionId})`);
  }

  /**
   * Delete all extension preferences for a specific extension ID across all users
   * Used when an extension is deleted
   */
  deleteExtension(extensionId: string): void {
    if (!extensionId) return

    const data = this.storage.value
	logger.debug(`deleteExtension(extensionId=${extensionId}): data → ${data}`);
    Object.keys(data).forEach((userId) => {
	logger.debug(`>>> Entering deleteExtension(extensionId=${extensionId})`);
      if (data[userId][extensionId]) {
        delete data[userId][extensionId]
		logger.debug(`<<< Exiting deleteExtension(extensionId=${extensionId})`);
      }
    })
  }

  /**
   * Delete all extension preferences for a specific base across all users
   * Used when a base is deleted
   */
  deleteBase(baseId: string): void {
    if (!baseId) return

    const data = this.storage.value
	logger.debug(`deleteBase(baseId=${baseId}): data → ${data}`);
    Object.keys(data).forEach((userId) => {
	logger.debug(`>>> Entering deleteBase(baseId=${baseId})`);
      const userData = data[userId]
      Object.keys(userData).forEach((extensionId) => {
        if (extensionId === 'lastAccessed') return
        const extensionData = userData[extensionId] as ExtensionData
        if (extensionData?.baseId === baseId) {
          delete userData[extensionId]
		logger.debug(`<<< Exiting deleteBase(baseId=${baseId})`);
        }
      })
    })
  }

  /**
   * Verify and clean up extension preferences based on loaded extensions
   * Removes preferences for extensions that no longer exist
   */
  verifyAndCleanup(userId: string, validExtensionIds: string[]): void {
    if (!userId) return

    const userData = this.storage.value[userId]
    if (!userData) return

    const validSet = new Set(validExtensionIds)
    Object.keys(userData).forEach((extensionId) => {
	logger.debug(`verifyAndCleanup(userId=${userId},validExtensionIds=${validExtensionIds}): validSet → ${validSet}`);
      if (extensionId === 'lastAccessed') return
      if (!validSet.has(extensionId)) {
        delete userData[extensionId]
      }
    })

    this.touch(userId)
	logger.debug(`<<< Exiting verifyAndCleanup(userId=${userId},validExtensionIds=${validExtensionIds})`);
  }

  /**
   * Get all extension IDs stored for a user
   */
  getExtensionIds(userId: string): string[] {
	logger.debug(`>>> Entering getExtensionIds(userId=${userId})`);
    if (!userId) return []

    const userData = this.storage.value[userId]
    if (!userData) return []

	logger.debug(`<<< Exiting getExtensionIds(userId=${userId})`);
    return Object.keys(userData).filter((key) => key !== 'lastAccessed')
  }
}

export const extensionUserPrefsManager = new ExtensionUserPrefsManager()
