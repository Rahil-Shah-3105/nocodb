<script lang="ts" setup>
import type { PlanFeatureTypes } from 'nocodb-sdk'

interface Props {
  /** Feature to check */
  feature: PlanFeatureTypes
}

const props = withDefaults(defineProps<Props>(), {})

const planUpgradeClickHook = createEventHook()

provide(PlanUpgraderClickHookInj, planUpgradeClickHook)

const { getFeature, communityMode } = useEeConfig()

const isFeatureEnabled = computed(() => getFeature(props.feature))

const onClick = (feature: PlanFeatureTypes, successCallback?: (...arg: any[]) => any | Promise<any>, bypass: boolean = false) => {
console.debug(`>>> Entering onClick(feature=${feature},successCallback=${successCallback},bypass=${bypass})`);
  if (isEeUI && !getFeature(feature) && !bypass) {
    planUpgradeClickHook.trigger()

    // Return true if feature is not available so that we can prevent any action
    return true
  } else {
    successCallback?.()
  }
	console.debug(`<<< Exiting onClick(feature=${feature},successCallback=${successCallback},bypass=${bypass})`);
}
</script>

<template><slot v-if="isFeatureEnabled || !communityMode" :is-feature-enabled="isFeatureEnabled" :click="onClick" /></template>
