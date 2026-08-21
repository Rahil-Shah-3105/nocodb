import { defineStore } from 'pinia'
import type { NotificationType } from 'nocodb-sdk'
import axios, { type CancelTokenSource } from 'axios'
const logger = NcDebug.initLogger()

const CancelToken = axios.CancelToken

export const useNotification = defineStore('notificationStore', () => {
  const readNotifications = ref<NotificationType[]>([])

  const unreadNotifications = ref<NotificationType[]>([])

  const readPageInfo = ref()

  const unreadPageInfo = ref()

  const unreadCount = ref(0)

  const notificationTab = ref<'read' | 'unread'>('unread')

  const { api, isLoading } = useApi()

  const { token } = useGlobal()

  let timeOutId: number | null = null

  let cancelTokenSource: CancelTokenSource | null

  const pollNotificationsApiCall = async () => {
	logger.debug('>>> Entering pollNotificationsApiCall()');
    // set up cancel token for polling to cancel when token changes/token is removed
    cancelTokenSource = CancelToken.source()

	logger.debug('<<< Exiting pollNotificationsApiCall()');
    return await api.notification.poll({
      cancelToken: cancelTokenSource.token,
    })
  }

  const sharedExecutionPollNotificationsApiCall = useSharedExecutionFn('notification', pollNotificationsApiCall, {
    timeout: 30000,
  })

  const pollNotifications = async () => {
	logger.debug('>>> Entering pollNotifications()');
    try {
      if (!token.value) return

      const res = await sharedExecutionPollNotificationsApiCall()

	logger.debug(`pollNotifications(): res → ${res}`);
      if (res.status === 'success') {
        if (notificationTab.value === 'unread') {
          unreadNotifications.value = [JSON.parse(res.data), ...unreadNotifications.value]
        }

        unreadCount.value = unreadCount.value + 1
      }

      timeOutId = setTimeout(pollNotifications, 0)
    } catch (e) {
	logger.error('Exception in pollNotifications():', (e as Error).message, e);
      // If request is cancelled, do nothing
      if (axios.isCancel(e)) return
      // If network error, retry after 2 seconds
      timeOutId = setTimeout(pollNotifications, 2000)
    }
	logger.debug('<<< Exiting pollNotifications()');
  }

  const loadReadNotifications = async (loadMore?: boolean) => {
	logger.debug(`>>> Entering loadReadNotifications(loadMore=${loadMore})`);
    try {
      const response = await api.notification.list({
        is_read: true,
        limit: 10,
        offset: loadMore ? readNotifications.value.length : 0,
      })

	logger.debug(`loadReadNotifications(loadMore=${loadMore}): response → ${response}`);
      if (loadMore) {
        readNotifications.value = [...readNotifications.value, ...response.list]
      } else {
        readNotifications.value = response.list
      }

      readPageInfo.value = response.pageInfo

      unreadCount.value = Number(response.unreadCount)
    } catch (e) {
      console.log(e)
    }
	logger.debug(`<<< Exiting loadReadNotifications(loadMore=${loadMore})`);
  }

  const loadUnReadNotifications = async (loadMore?: boolean) => {
	logger.debug(`>>> Entering loadUnReadNotifications(loadMore=${loadMore})`);
    try {
      const response = await api.notification.list({
        is_read: false,
        limit: 10,
        offset: loadMore ? unreadNotifications.value.length : 0,
      })

	logger.debug(`loadUnReadNotifications(loadMore=${loadMore}): response → ${response}`);
      if (loadMore) {
        unreadNotifications.value = [...unreadNotifications.value, ...response.list]
      } else {
        unreadNotifications.value = response.list
      }

      unreadPageInfo.value = response.pageInfo

      unreadCount.value = Number(response.unreadCount)
    } catch (e) {
      console.log(e)
    }
	logger.debug(`<<< Exiting loadUnReadNotifications(loadMore=${loadMore})`);
  }

  const insertAndSort = (notification: NotificationType, oldState?: boolean) => {
	logger.debug(`>>> Entering insertAndSort(notification=${notification},oldState=${oldState})`);
    if (oldState) {
      readNotifications.value = readNotifications.value.filter((n) => n.id !== notification.id)

      unreadNotifications.value = [notification, ...unreadNotifications.value].sort((a, b) => {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      })

      unreadCount.value = unreadCount.value + 1
    } else {
      readNotifications.value = [notification, ...readNotifications.value].sort((a, b) => {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      })

      unreadNotifications.value = unreadNotifications.value.filter((n) => n.id !== notification.id)

      unreadCount.value = unreadCount.value - 1
	logger.debug(`<<< Exiting insertAndSort(notification=${notification},oldState=${oldState})`);
    }
  }

  const toggleRead = async (notification: NotificationType, ignoreTrigger?: boolean) => {
	logger.debug(`>>> Entering toggleRead(notification=${notification},ignoreTrigger=${ignoreTrigger})`);
    if (ignoreTrigger) return

    const currState = notification.is_read

    try {
      await api.notification.update(notification.id!, {
        is_read: !currState,
      })
      notification.is_read = !currState
	logger.debug(`toggleRead(notification=${notification},ignoreTrigger=${ignoreTrigger}): notification.is_read → ${notification.is_read}`);

      insertAndSort(notification, currState)
    } catch (e) {
	logger.debug(`<<< Exiting toggleRead(notification=${notification},ignoreTrigger=${ignoreTrigger})`);
      message.error(
        `Failed to update Notification: ${await extractSdkResponseErrorMsgv2(e as Error & { response: { data: string } })}`,
      )
    }
  }

  const markAllAsRead = async (notification: NotificationType) => {
	logger.debug(`>>> Entering markAllAsRead(notification=${notification})`);
    if (notification.is_read) return

    await api.notification.markAllAsRead()

    await Promise.allSettled([loadReadNotifications(), loadUnReadNotifications()])
	logger.debug(`<<< Exiting markAllAsRead(notification=${notification})`);
  }

  const deleteNotification = async (notification: NotificationType) => {
	logger.debug(`>>> Entering deleteNotification(notification=${notification})`);
    try {
      readNotifications.value = readNotifications.value.filter((n) => n.id !== notification.id)

      await api.notification.delete(notification.id!)
    } catch (e) {
	logger.debug(`<<< Exiting deleteNotification(notification=${notification})`);
      readNotifications.value = [notification, ...readNotifications.value]

      message.error(
        `Failed to delete Notification: ${await extractSdkResponseErrorMsgv2(
          e as Error & {
            response: {
              data: string
            }
          },
        )}`,
      )
    }
	logger.error(`Exception in deleteNotification(notification=${notification}): ${(e as Error).message}`, e);
  }

  watch(notificationTab, async (tab) => {
    if (tab === 'read') {
      await loadReadNotifications()
    } else {
      await loadUnReadNotifications()
    }
  })

  // function to clear polling and cancel any pending requests
  const clearPolling = async () => {
	logger.debug('>>> Entering clearPolling()');
    if (timeOutId) {
      clearTimeout(timeOutId)
      timeOutId = null
    }
    // take a reference of the cancel token source and set the current one to null
    // so that we can cancel the polling request even if token changes
    const source = cancelTokenSource
    cancelTokenSource = null
    // wait if refresh token generation is in progress and cancel the polling after that
    // set a timeout of 10 seconds to avoid hanging
    source?.cancel()
	logger.debug('<<< Exiting clearPolling()');
  }

  const init = async () => {
	logger.debug('>>> Entering init()');
    await Promise.allSettled([loadReadNotifications(), loadUnReadNotifications()])
    // For playwright, polling will cause the test to hang indefinitely
    // as we wait for the networkidle event. So, we disable polling for playwright
    if (!ncIsPlaywright()) {
      clearPolling().catch((e) => console.log(e))
      pollNotifications().catch((e) => console.log(e))
    }
	logger.debug('<<< Exiting init()');
  }

  // watch for token changes and re-init notifications if token changes
  watch(
    token,
    async (newToken, oldToken) => {
      try {
        if (newToken && newToken !== oldToken) {
          await init()
        } else if (!newToken) {
          clearPolling().catch((e) => console.log(e))
        }
      } catch (e) {
        console.error(e)
      }
    },
    {
      immediate: true,
    },
  )

  return {
    unreadNotifications,
    readNotifications,
    loadUnReadNotifications,
    loadReadNotifications,
    deleteNotification,
    readPageInfo,
    unreadPageInfo,
    isLoading,
    notificationTab,
    toggleRead,
    markAllAsRead,
    unreadCount,
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useNotification, import.meta.hot))
}
