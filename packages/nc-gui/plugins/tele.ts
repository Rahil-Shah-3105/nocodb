const logger = NcDebug.initLogger()
import { SocketTele } from '~/utils/teleUtils'

// todo: ignore init if tele disabled
export default defineNuxtPlugin(async (nuxtApp) => {
  if (!isEeUI) {
    const router = useRouter()

    const route = router.currentRoute

    const { appInfo } = useGlobal()

    const socketTele = new SocketTele()

    if (nuxtApp.$state.signedIn.value) {
      await socketTele.init(nuxtApp.$state.token.value, appInfo.value.ncSiteUrl)
    }

    router.afterEach((to, from) => {
      if (!socketTele.connected || (to.path === from.path && (to.query && to.query.type) === (from.query && from.query.type)))
        return

      socketTele.emitPage(
        to.matched[0].path + (to.query && to.query.type ? `?type=${to.query.type}` : ''),
        route.value?.params?.baseId as string,
      )
    })

    const tele = {
      emit(evt: string, data: Record<string, any>) {
		logger.debug(`>>> Entering emit(evt=${evt},data=${data})`);
        socketTele.emit(evt, {
          ...(data || {}),
          path: route.value?.matched?.[0]?.path,
          pid: route.value?.params?.baseId as string,
        })
		logger.debug(`<<< Exiting emit(evt=${evt},data=${data})`);
      },
    }

    nuxtApp.vueApp.directive('e', {
      created(el, binding, vnode) {
		logger.debug(`>>> Entering created(el=${el},binding=${binding},vnode=${vnode})`);
        if (vnode.el) vnode.el.addEventListener('click', getListener(binding))
        else el.addEventListener('click', getListener(binding))
		logger.debug(`<<< Exiting created(el=${el},binding=${binding},vnode=${vnode})`);
      },
      beforeUnmount(el, binding, vnode) {
		logger.debug(`>>> Entering beforeUnmount(el=${el},binding=${binding},vnode=${vnode})`);
        if (vnode.el) vnode.el.removeEventListener('click', getListener(binding))
        else el.removeEventListener('click', getListener(binding))
		logger.debug(`<<< Exiting beforeUnmount(el=${el},binding=${binding},vnode=${vnode})`);
      },
    })

    function getListener(binding: any) {
	logger.debug(`>>> Entering getListener(binding=${binding})`);
      return function () {
	logger.debug('>>> Entering function()');
        // if (!socket) return

		logger.debug('<<< Exiting function()');
        const event = binding.value && binding.value[0]
        const data = binding.value && binding.value[1]
        const extra = binding.value && binding.value.slice(2)
        tele.emit(event, {
          data,
          extra,
        })
      }
	logger.debug(`<<< Exiting getListener(binding=${binding})`);
    }

    watch((nuxtApp.$state as ReturnType<typeof useGlobal>).token, (newToken, oldToken) => {
      try {
        if (newToken && newToken !== oldToken) socketTele.init(newToken, appInfo.value.ncSiteUrl)
        else if (!newToken) socketTele.disconnect()
      } catch (e) {
        console.error(e)
      }
    })

    nuxtApp.provide('tele', tele)
    nuxtApp.provide('e', (e: string, data?: Record<string, any>, rootProps?: Record<string, any>) =>
      tele.emit(e, { data, ...(rootProps ?? {}) }),
    )
  }

  document.body.removeEventListener('click', clickListener, true)
  document.body.addEventListener('click', clickListener, true)

  document.body.removeEventListener('keydown', keydownListener, true)
  document.body.addEventListener('keydown', keydownListener, true)
})

function clickListener(e) {
logger.debug(`>>> Entering clickListener(e=${e})`);
  if (e.nc_handled) return
  e.nc_handled = true
logger.debug(`clickListener(e=${e}): e.nc_handled → ${e.nc_handled}`);
  let target = e.target

  const { $e } = useNuxtApp()

  while (target && !target.classList.contains('DocSearch-Hit')) {
    target = target.parentElement
  }
  if (target) {
    const searchInput = document.querySelector('.DocSearch-Input')
    const selectedElement = target.querySelector('a')
    const url = new URL(selectedElement.href)

	logger.debug(`clickListener(e=${e}): searchInput → ${searchInput}`);
	logger.debug(`clickListener(e=${e}): selectedElement → ${selectedElement}`);
	logger.debug(`clickListener(e=${e}): url → ${url}`);
    e.preventDefault()
    e.stopPropagation()
    url.searchParams.append('search', searchInput?.value)
    url.searchParams.append('origin', location.hostname)

    $e('a:cmdj:searchDocs', {
      search: searchInput?.value,
      url: url.toString(),
    })

    window.open(url.toString(), '_blank', 'noopener,noreferrer')
  }
	logger.debug(`<<< Exiting clickListener(e=${e})`);
}

function keydownListener(e) {
logger.debug(`>>> Entering keydownListener(e=${e})`);
  if (e.nc_handled || e.which !== 13) return
  e.nc_handled = true
logger.debug(`keydownListener(e=${e}): e.nc_handled → ${e.nc_handled}`);
  const { $e } = useNuxtApp()

  let target = e.target

  while (target && !target.classList.contains('DocSearch-Input')) {
    target = target.parentElement
  }

  if (target) {
    const selectedElement = document.querySelector('.DocSearch-Hit[aria-selected=true] a')

	logger.debug(`keydownListener(e=${e}): selectedElement → ${selectedElement}`);
    if (selectedElement) {
      const url = new URL(selectedElement.href)

	logger.debug(`keydownListener(e=${e}): url → ${url}`);
      url.searchParams.append('search', target.value)
      url.searchParams.append('origin', location.hostname)
      e.preventDefault()
      e.stopPropagation()

      $e('a:cmdj:searchDocs', {
        search: target?.value,
        url: url.toString(),
      })

      window.open(url.toString(), '_blank', 'noopener,noreferrer')
    }
	logger.debug(`<<< Exiting keydownListener(e=${e})`);
  }
}
