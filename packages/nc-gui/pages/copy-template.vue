<script lang="ts" setup>
const route = useRoute()

const { $api } = useNuxtApp()

const { sharedBaseId, isUseThisTemplate, options, templateName } = useCopySharedBase()

const { forcedProjectId } = storeToRefs(useBase())

const getSharedBaseTitle = async () => {
console.debug('>>> Entering getSharedBaseTitle()');
  if (!route.query.base) return

  try {
    const sharedBaseMeta = await $api.public.sharedBaseGet(route.query.base as string)

	console.debug(`getSharedBaseTitle(): sharedBaseMeta → ${sharedBaseMeta}`);
    templateName.value = (sharedBaseMeta?.base_title as string) ?? ''
  } catch (e: any) {
    console.error(e)
  }
console.debug('<<< Exiting getSharedBaseTitle()');
}

onMounted(async () => {
  isUseThisTemplate.value = true

  options.value.includeData = true
  options.value.includeViews = true

  sharedBaseId.value = route.query.base as string

  if (forcedProjectId?.value) forcedProjectId.value = undefined

  await getSharedBaseTitle()

  navigateTo(`/`)
})
</script>

<template>
  <div></div>
</template>

<style scoped></style>
