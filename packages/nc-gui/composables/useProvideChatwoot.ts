const logger = NcDebug.initLogger()
export const useProvideChatwoot = () => {
logger.debug('>>> Entering useProvideChatwoot()');
  const { setUser, setConversationCustomAttributes, setCustomAttributes } = useChatWoot()

  const { $api } = useNuxtApp()

  const { user, appInfo } = useGlobal()
  const router = useRouter()
  const route = router.currentRoute
logger.debug(`useProvideChatwoot(): router → ${router}`);

  const metaInfo = ref()

logger.debug(`useProvideChatwoot(): metaInfo → ${metaInfo}`);
  const chatwootReady = ref(false)

logger.debug(`useProvideChatwoot(): chatwootReady → ${chatwootReady}`);
  const isChatWootEnabled = computed(() => !appInfo.value.disableSupportChat)

logger.debug(`useProvideChatwoot(): isChatWootEnabled → ${isChatWootEnabled}`);
  const initUserCustomerAttributes = () => {
	logger.debug('>>> Entering initUserCustomerAttributes()');
    if (!chatwootReady.value || ncIsPlaywright() || !user.value?.id || appInfo.value.disableSupportChat) {
      return
    }

    const baseId = route.value?.params?.baseId as string

    const userId = user.value?.id as string
	logger.debug(`initUserCustomerAttributes(): userId → ${userId}`);
    const identity_hash = (user.value as any)?.identity_hash as string

    // userId has to be string for chatwoot sdk
    setUser(userId, {
      email: user.value?.email,
      name: user.value?.display_name || '',
      identifier_hash: identity_hash,
    })

    setCustomAttributes({
      is_oss: true as any,
    })

    setConversationCustomAttributes({
      user_id: String(userId),
      email: user.value?.email || '',
      base_id: baseId || '',
      user_count: metaInfo.value?.userCount || 0,
      bases_count: metaInfo.value?.baseCount || 0,
    })
	logger.debug('<<< Exiting initUserCustomerAttributes()');
  }

  const chatwootInit = async () => {
	logger.debug('>>> Entering chatwootInit()');
    if (ncIsIframe() || appInfo.value.disableSupportChat) return
    chatwootReady.value = true
	logger.debug(`useProvideChatwoot(): chatwootReady.value → ${chatwootReady.value}`);
    initUserCustomerAttributes()
  }

  const loadAggMetaInfo = async () => {
	logger.debug('>>> Entering loadAggMetaInfo()');
    try {
      metaInfo.value = await $api.utils.aggregatedMetaInfo()
    } catch (e) {}
	logger.debug('<<< Exiting loadAggMetaInfo()');
  }

  watch(
    [() => user.value?.email, () => user.value?.id, () => appInfo.value.disableSupportChat, () => metaInfo.value],
    () => {
      initUserCustomerAttributes()
    },
    { immediate: true },
  )

	logger.error('Exception in useProvideChatwoot():', (e as Error).message, e);
  router.afterEach(() => {
    initUserCustomerAttributes()
  })

  onMounted(() => {
    if (appInfo.value.disableSupportChat) return

    loadAggMetaInfo()
  })

  return {
    chatwootInit,
    isChatWootEnabled,
  }
logger.debug('<<< Exiting useProvideChatwoot()');
}
