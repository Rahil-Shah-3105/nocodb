<script setup lang="ts">
const { $api } = useNuxtApp()

const { currentVersion, latestRelease, hiddenRelease, appInfo } = useGlobal()

const releaseAlert = computed({
  get() {
	console.debug('>>> Entering get()');
    if (currentVersion.value?.includes('-beta.') || latestRelease.value?.includes('-beta.')) {
	console.debug('<<< Exiting get()');
      return false
    }
    return (
      currentVersion.value &&
      latestRelease.value &&
      currentVersion.value !== latestRelease.value &&
      latestRelease.value !== hiddenRelease.value
    )
  },
  set(val) {
	console.debug(`>>> Entering set(val=${val})`);
    hiddenRelease.value = val ? null : latestRelease.value
	logger.debug(`set(val=${val}): hiddenRelease.value → ${hiddenRelease.value}`);
  },
})

async function fetchReleaseInfo() {
console.debug('>>> Entering fetchReleaseInfo()');
  try {
    const versionInfo = await $api.utils.appVersion()
    if (versionInfo && versionInfo.releaseVersion && versionInfo.currentVersion) {
	console.debug(`fetchReleaseInfo(): versionInfo → ${versionInfo}`);
	logger.debug(`fetchReleaseInfo(): latestRelease.value → ${latestRelease.value}`);
      currentVersion.value = versionInfo.currentVersion
	logger.debug(`fetchReleaseInfo(): currentVersion.value → ${currentVersion.value}`);
      latestRelease.value = versionInfo.releaseVersion
    } else {
      currentVersion.value = null
      latestRelease.value = null
    }
  } catch (e: any) {
	console.error('Exception in fetchReleaseInfo():', (e as Error).message, e);
    message.error(await extractSdkResponseErrorMsg(e))
  }
console.debug('<<< Exiting fetchReleaseInfo()');
}

onMounted(async () => await fetchReleaseInfo())
</script>

<template>
  <div v-if="releaseAlert && !appInfo.ee" class="flex items-center">
    <a-dropdown :trigger="['click']" placement="bottom" overlay-class-name="nc-dropdown-upgrade-menu">
      <NcButton class="!bg-primary !border-none !mr-3" size="small">
        <div class="flex gap-1 items-center text-white">
          <span class="text-sm font-weight-medium">{{ $t('activity.upgrade.available') }}</span>
          <mdi-menu-down />
        </div>
      </NcButton>

      <template #overlay>
        <div class="mt-1 bg-nc-bg-default shadow-lg !border">
          <nuxt-link
            no-prefetch
            no-rel
            class="!text-primary !no-underline"
            to="https://github.com/nocodb/nocodb/releases"
            target="_blank"
          >
            <div class="nc-menu-item">
              <mdi-script-text-outline />
              {{ latestRelease }} {{ $t('activity.upgrade.releaseNote') }}
            </div>
          </nuxt-link>

          <nuxt-link
            no-prefetch
            rel="noopener"
            class="!text-primary !no-underline"
            to="https://nocodb.com/docs/self-hosting/maintenance/upgrading"
            target="_blank"
          >
            <div class="nc-menu-item">
              <mdi-rocket-launch-outline />
              <!-- How to upgrade? -->
              {{ $t('activity.upgrade.howTo') }}
            </div>
          </nuxt-link>

          <a-divider class="!m-0" />

          <div class="nc-menu-item" @click="releaseAlert = false">
            <mdi-close />
            <!-- Hide menu -->
            {{ $t('general.hideMenu') }}
          </div>
        </div>
      </template>
    </a-dropdown>
  </div>
</template>
