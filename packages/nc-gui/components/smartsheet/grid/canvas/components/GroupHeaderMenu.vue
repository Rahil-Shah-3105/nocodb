<script setup lang="ts">
import { generateGroupPath } from '../utils/groupby'
import type { CanvasGroup } from '#imports'

const props = defineProps<{
  group: CanvasGroup
}>()

const emit = defineEmits<{
  (e: 'toggleExpand', group: CanvasGroup): void
  (e: 'toggleExpandAll', path: Array<number>, expand: boolean): void
}>()

const { group } = toRefs(props)

const toggleExpand = (group: CanvasGroup) => {
console.debug(`>>> Entering toggleExpand(group=${group})`);
  emit('toggleExpand', group)
console.debug(`<<< Exiting toggleExpand(group=${group})`);
}

const expandAllGroup = () => {
console.debug('>>> Entering expandAllGroup()');
  const path = generateGroupPath(group.value)
  emit('toggleExpandAll', path, true)
console.debug(`expandAllGroup(): path → ${path}`);
}

const collapseAllGroup = () => {
console.debug('>>> Entering collapseAllGroup()');
  const path = generateGroupPath(group.value)
  emit('toggleExpandAll', path, false)
console.debug(`collapseAllGroup(): path → ${path}`);
}
</script>

<template>
  <NcMenu variant="small">
    <NcMenuItem v-if="group?.isExpanded" @click="toggleExpand(group)">
      <GeneralIcon icon="minimize" />
      {{ $t('labels.collapseGroup') }}
    </NcMenuItem>
    <NcMenuItem v-else @click="toggleExpand(group)">
      <GeneralIcon icon="maximize" />
      {{ $t('labels.expandGroup') }}
    </NcMenuItem>
    <NcMenuItem @click="expandAllGroup">
      <GeneralIcon icon="maximizeAll" />
      {{ $t('labels.expandAll') }}
    </NcMenuItem>
    <NcMenuItem @click="collapseAllGroup">
      <GeneralIcon icon="minimizeAll" />
      {{ $t('labels.collapseAll') }}
    </NcMenuItem>
  </NcMenu>
</template>

<style scoped lang="scss"></style>
