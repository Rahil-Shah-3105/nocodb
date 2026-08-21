<script setup lang="ts">
interface Props {
  src: string[]
  class?: string
}

const props = defineProps<Props>()

const emits = defineEmits(['error'])

const currentIndex = ref(0)

const handleError = async () => {
console.debug('>>> Entering handleError()');
  if (currentIndex.value < props.src.length - 1) {
    currentIndex.value = currentIndex.value + 1
  } else {
    const isURLExp = await isURLExpired(props.src[0])
    if (isURLExp.isExpired) {
	console.debug(`handleError(): isURLExp → ${isURLExp}`);
      emits('error')
    }
    currentIndex.value = 0
  }
console.debug('<<< Exiting handleError()');
}
</script>

<template>
  <pdf-object :class="props.class" :url="src[currentIndex]" class="w-full h-full" @error="handleError" />
</template>
