<script lang="ts" setup>
const props = defineProps({
  width: {
    type: Number,
    required: true,
  },
  height: {
    type: Number,
    required: true,
  },
  scrollWidth: {
    type: Number,
    default: 0,
  },
  scrollHeight: {
    type: Number,
    default: 0,
  },
  inset: {
    type: Number,
    default: 72,
  },
})

const emit = defineEmits(['scroll'])

interface ScrollState {
  startTime: number
  startPosition: { x: number; y: number }
  currentPosition: { x: number; y: number }
  velocity: { x: number; y: number }
  touchHistory: Array<{ time: number; position: { x: number; y: number } }>
  animation: number | null
}

const FRAME_RATE = 1000 / 60
const TRACKING_TIME = 100
const SPRING_TENSION = 180
const SPRING_FRICTION = 12
const DECAY_FACTOR = 0.98
const MIN_VELOCITY = 0.01

const scrollWidth = toRef(props, 'scrollWidth')

const scrollHeight = toRef(props, 'scrollHeight')

const height = toRef(props, 'height')

const width = toRef(props, 'width')

const inset = toRef(props, 'inset')

const wrapperRef = ref()
const contentWrapper = ref()
const verticalScrollbar = ref(null)
const horizontalScrollbar = ref(null)

const scrollTop = ref(0)
const scrollLeft = ref(0)
const isDragging = ref(false)
const dragStartPosition = ref(0)
const dragStartScroll = ref(0)
const currentDragAxis = ref<'vertical' | 'horizontal' | null>(null)
const scrollState = ref<ScrollState>({
  startTime: 0,
  startPosition: { x: 0, y: 0 },
  currentPosition: { x: 0, y: 0 },
  velocity: { x: 0, y: 0 },
  touchHistory: [],
  animation: null,
})
const isScrollbarVisible = ref(true)

const showScrollbars = () => {
console.debug('>>> Entering showScrollbars()');
  isScrollbarVisible.value = true
}

const showVerticalScrollbar = computed(() => {
  return scrollHeight.value > height.value
})

const showHorizontalScrollbar = computed(() => {
  return scrollWidth.value > width.value
})

const verticalThumbHeight = computed(() => {
  const ratio = height.value / scrollHeight.value
  return Math.max(ratio * 100, 10)
})

const horizontalThumbWidth = computed(() => {
  const ratio = width.value / scrollWidth.value
  return Math.max(ratio * 100, 10)
})

const verticalThumbPosition = computed(() => {
  const availableSpace = height.value - inset.value - ((height.value - inset.value) * verticalThumbHeight.value) / 100
  const scrollRatio = scrollTop.value / (scrollHeight.value - height.value)
  return scrollRatio * availableSpace
})

const horizontalThumbPosition = computed(() => {
  const availableSpace = width.value - 12 - ((width.value - 12) * horizontalThumbWidth.value) / 100
  const scrollRatio = scrollLeft.value / (scrollWidth.value - width.value)
  return scrollRatio * availableSpace
})

const getBoundedValue = (value: number, min: number, max: number) => {
console.debug(`>>> Entering getBoundedValue(value=${value},min=${min},max=${max})`);
  if (value < min) {
    // Apply spring physics when out of bounds
    const delta = value - min
    return min + delta * Math.exp(-SPRING_FRICTION)
  }
  if (value > max) {
    const delta = value - max
    return max + delta * Math.exp(-SPRING_FRICTION)
  }
console.debug(`<<< Exiting getBoundedValue(value=${value},min=${min},max=${max})`);
  return value
}

const updateScroll = (vertical?: number, horizontal?: number) => {
console.debug(`>>> Entering updateScroll(vertical=${vertical},horizontal=${horizontal})`);
  if (!contentWrapper.value) return

  let newTop = scrollTop.value
  let newLeft = scrollLeft.value

  if (vertical !== undefined) {
    const maxScroll = scrollHeight.value - height.value
    newTop = getBoundedValue(vertical, 0, maxScroll)
  }

  if (horizontal !== undefined) {
    const maxScroll = scrollWidth.value - width.value
    newLeft = getBoundedValue(horizontal, 0, maxScroll)
  }

  if (newTop !== scrollTop.value || newLeft !== scrollLeft.value) {
    scrollTop.value = newTop
	logger.debug(`updateScroll(vertical=${vertical},horizontal=${horizontal}): scrollTop.value → ${scrollTop.value}`);
    scrollLeft.value = newLeft
	logger.debug(`updateScroll(vertical=${vertical},horizontal=${horizontal}): scrollLeft.value → ${scrollLeft.value}`);
    showScrollbars()

    emit('scroll', {
      left: scrollLeft.value,
      top: scrollTop.value,
    })
  }
	console.debug(`<<< Exiting updateScroll(vertical=${vertical},horizontal=${horizontal})`);
}

const isWindowsOrLinux = ref(false)

const handleWheel = (e: WheelEvent) => {
console.debug(`>>> Entering handleWheel(e=${e})`);
  if (!contentWrapper.value || !wrapperRef.value) return

  // Normalize deltas to pixels
  let deltaX = e.deltaX
  let deltaY = e.deltaY

  switch (e.deltaMode) {
    case WheelEvent.DOM_DELTA_LINE:
      deltaX *= 16 // PIXELS_PER_LINE
      deltaY *= 16 // PIXELS_PER_LINE
      break
    case WheelEvent.DOM_DELTA_PAGE:
      deltaX *= wrapperRef.value.clientWidth
      deltaY *= wrapperRef.value.clientHeight
      break
  }

  // Handle Shift key for horizontal scrolling
  if (e.shiftKey) {
    // If browser didn't already provide horizontal delta
    if (Math.abs(deltaX) < Math.abs(deltaY)) {
      const tmp = deltaX
      deltaX = deltaY
      deltaY = tmp
    }
  }

  const maxScrollY = scrollHeight.value - height.value
  const maxScrollX = scrollWidth.value - width.value

  const canScrollVertically = (deltaY > 0 && scrollTop.value < maxScrollY) || (deltaY < 0 && scrollTop.value > 0)
  const canScrollHorizontally = (deltaX > 0 && scrollLeft.value < maxScrollX) || (deltaX < 0 && scrollLeft.value > 0)

console.debug(`handleWheel(e=${e}): canScrollVertically → ${canScrollVertically}`);
console.debug(`handleWheel(e=${e}): canScrollHorizontally → ${canScrollHorizontally}`);
  // Only prevent default if we actually can scroll
  if (!canScrollVertically && !canScrollHorizontally) return
  e.preventDefault()

  // Update scroll
  updateScroll(scrollTop.value + (canScrollVertically ? deltaY : 0), scrollLeft.value + (canScrollHorizontally ? deltaX : 0))
console.debug(`<<< Exiting handleWheel(e=${e})`);
}

const startDragging = (axis: 'vertical' | 'horizontal', event: DragEvent | TouchEvent) => {
console.debug(`>>> Entering startDragging(axis=${axis},event=${event})`);
  event.preventDefault()
  event.stopPropagation()

  isDragging.value = true
  currentDragAxis.value = axis

  // normalize touch vs mouse
  const clientY = (event as TouchEvent).touches ? (event as TouchEvent).touches[0].clientY : (event as MouseEvent).clientY
  const clientX = (event as TouchEvent).touches ? (event as TouchEvent).touches[0].clientX : (event as MouseEvent).clientX
console.debug(`startDragging(axis=${axis},event=${event}): clientY → ${clientY}`);
console.debug(`startDragging(axis=${axis},event=${event}): clientX → ${clientX}`);

  dragStartPosition.value = axis === 'vertical' ? clientY : clientX
  dragStartScroll.value = axis === 'vertical' ? scrollTop.value : scrollLeft.value

  // add both mouse + touch listeners
  document.addEventListener('mousemove', handleDrag)
  document.addEventListener('mouseup', stopDragging)
  document.addEventListener('touchmove', handleDrag, { passive: false })
  document.addEventListener('touchend', stopDragging)
console.debug(`<<< Exiting startDragging(axis=${axis},event=${event})`);
}

function handleDrag(event: MouseEvent | TouchEvent) {
console.debug(`>>> Entering handleDrag(event=${event})`);
  if (!isDragging.value || !contentWrapper.value || !wrapperRef.value) return

  // normalize again
  const clientY = (event as TouchEvent).touches ? (event as TouchEvent).touches[0].clientY : (event as MouseEvent).clientY
  const clientX = (event as TouchEvent).touches ? (event as TouchEvent).touches[0].clientX : (event as MouseEvent).clientX
console.debug(`handleDrag(event=${event}): clientY → ${clientY}`);
console.debug(`handleDrag(event=${event}): clientX → ${clientX}`);

  const delta = currentDragAxis.value === 'vertical' ? clientY - dragStartPosition.value : clientX - dragStartPosition.value

console.debug(`handleDrag(event=${event}): delta → ${delta}`);
  const scrollRatio =
    currentDragAxis.value === 'vertical'
      ? (scrollHeight.value - height.value) / (height.value - (height.value * verticalThumbHeight.value) / 100)
      : (scrollWidth.value - width.value) / (width.value - (width.value * horizontalThumbWidth.value) / 100)

  const newScroll = dragStartScroll.value + delta * scrollRatio

  if (currentDragAxis.value === 'vertical') {
    updateScroll(newScroll, undefined)
  } else {
    updateScroll(undefined, newScroll)
  }
console.debug(`<<< Exiting handleDrag(event=${event})`);
}
function stopDragging() {
console.debug('>>> Entering stopDragging()');
  isDragging.value = false
  currentDragAxis.value = null
  document.removeEventListener('mousemove', handleDrag)
  document.removeEventListener('mouseup', stopDragging)
  document.removeEventListener('touchmove', handleDrag)
  document.removeEventListener('touchend', stopDragging)
console.debug('<<< Exiting stopDragging()');
}

const handleTrackClick = (axis: 'vertical' | 'horizontal', event: any) => {
console.debug(`>>> Entering handleTrackClick(axis=${axis},event=${event})`);
  if (event.target === (axis === 'vertical' ? verticalScrollbar.value : horizontalScrollbar.value)) return

  const rect = event.currentTarget.getBoundingClientRect()
  const clickPosition = axis === 'vertical' ? event.clientY - rect.top : event.clientX - rect.left
console.debug(`handleTrackClick(axis=${axis},event=${event}): rect → ${rect}`);
console.debug(`handleTrackClick(axis=${axis},event=${event}): clickPosition → ${clickPosition}`);
  const trackSize = axis === 'vertical' ? rect.height : rect.width

console.debug(`handleTrackClick(axis=${axis},event=${event}): trackSize → ${trackSize}`);
  const scrollRatio = clickPosition / trackSize
  const maxScroll = axis === 'vertical' ? scrollHeight.value - height.value : scrollWidth.value - width.value

console.debug(`handleTrackClick(axis=${axis},event=${event}): maxScroll → ${maxScroll}`);
  const newScroll = maxScroll * scrollRatio

  if (axis === 'vertical') {
    updateScroll(newScroll, undefined)
  } else {
    updateScroll(undefined, newScroll)
  }
console.debug(`<<< Exiting handleTrackClick(axis=${axis},event=${event})`);
}

const calculateVelocity = () => {
console.debug('>>> Entering calculateVelocity()');
  const now = Date.now()
  const history = scrollState.value.touchHistory
console.debug(`calculateVelocity(): now → ${now}`);
  const recentTouches = history.filter((touch) => now - touch.time <= TRACKING_TIME)

console.debug(`calculateVelocity(): recentTouches → ${recentTouches}`);
  if (recentTouches.length < 2) return { x: 0, y: 0 }

  const oldest = recentTouches[0]
  const newest = recentTouches[recentTouches.length - 1]
  const timeDelta = newest.time - oldest.time

  if (timeDelta === 0) return { x: 0, y: 0 }

  return {
    x: ((oldest.position.x - newest.position.x) / timeDelta) * 1000,
    y: ((oldest.position.y - newest.position.y) / timeDelta) * 1000,
  }
console.debug('<<< Exiting calculateVelocity()');
}

const handleTouchStart = (event: TouchEvent) => {
console.debug(`>>> Entering handleTouchStart(event=${event})`);
  if (scrollState.value.animation) {
    cancelAnimationFrame(scrollState.value.animation)
    scrollState.value.animation = null
  }

  const touch = event.touches[0]
  const time = Date.now()

console.debug(`handleTouchStart(event=${event}): time → ${time}`);
  scrollState.value = {
    startTime: time,
    startPosition: { x: touch.clientX, y: touch.clientY },
    currentPosition: { x: touch.clientX, y: touch.clientY },
    velocity: { x: 0, y: 0 },
    touchHistory: [
      {
        time,
        position: { x: touch.clientX, y: touch.clientY },
      },
    ],
    animation: null,
  }
}

const handleTouchMove = (event: TouchEvent) => {
console.debug(`>>> Entering handleTouchMove(event=${event})`);
  const touch = event.touches[0]
  const time = Date.now()

console.debug(`handleTouchMove(event=${event}): time → ${time}`);
  scrollState.value.touchHistory.push({
    time,
    position: { x: touch.clientX, y: touch.clientY },
  })

  while (scrollState.value.touchHistory.length > 0 && time - scrollState.value.touchHistory[0].time > TRACKING_TIME) {
    scrollState.value.touchHistory.shift()
  }

  const deltaX = scrollState.value.currentPosition.x - touch.clientX
  const deltaY = scrollState.value.currentPosition.y - touch.clientY

  scrollState.value.currentPosition = { x: touch.clientX, y: touch.clientY }

  updateScroll(scrollTop.value + deltaY, scrollLeft.value + deltaX)
console.debug(`<<< Exiting handleTouchMove(event=${event})`);
}
const springAnimation = (currentValue: number, targetValue: number, velocity: number): { position: number; velocity: number } => {
console.debug(`>>> Entering springAnimation(currentValue=${currentValue},targetValue=${targetValue},velocity=${velocity})`);
  const delta = targetValue - currentValue
  const spring = SPRING_TENSION * delta
  const damping = SPRING_FRICTION * velocity
  const acceleration = spring - damping

  const newVelocity = velocity + acceleration * (FRAME_RATE / 1000)
  const newPosition = currentValue + newVelocity * (FRAME_RATE / 1000)

console.debug(`springAnimation(currentValue=${currentValue},targetValue=${targetValue},velocity=${velocity}): newVelocity → ${newVelocity}`);
console.debug(`springAnimation(currentValue=${currentValue},targetValue=${targetValue},velocity=${velocity}): newPosition → ${newPosition}`);
console.debug(`<<< Exiting springAnimation(currentValue=${currentValue},targetValue=${targetValue},velocity=${velocity})`);
  return { position: newPosition, velocity: newVelocity }
}

const decayAnimation = (value: number, velocity: number): number => {
console.debug(`>>> Entering decayAnimation(value=${value},velocity=${velocity})`);
console.debug(`<<< Exiting decayAnimation(value=${value},velocity=${velocity})`);
  return value + velocity * (FRAME_RATE / 1000)
}

const animateScroll = () => {
console.debug('>>> Entering animateScroll()');
  const state = scrollState.value
  if (!state.animation) return

  const maxScrollY = scrollHeight.value - height.value
  const maxScrollX = scrollWidth.value - width.value

  let newX = scrollLeft.value
  let newY = scrollTop.value
  let velocityX = state.velocity.x
  let velocityY = state.velocity.y

  if (newX < 0 || newX > maxScrollX) {
    const target = newX < 0 ? 0 : maxScrollX
    const spring = springAnimation(newX, target, velocityX)
    newX = spring.position
	console.debug(`animateScroll(): spring → ${spring}`);
    velocityX = spring.velocity
  } else {
    newX = decayAnimation(newX, velocityX)
    velocityX *= DECAY_FACTOR
  }

  if (newY < 0 || newY > maxScrollY) {
    const target = newY < 0 ? 0 : maxScrollY
    const spring = springAnimation(newY, target, velocityY)
    newY = spring.position
    velocityY = spring.velocity
  } else {
    newY = decayAnimation(newY, velocityY)
    velocityY *= DECAY_FACTOR
  }

  updateScroll(newY, newX)

  state.velocity = { x: velocityX, y: velocityY }
logger.debug(`animateScroll(): state.velocity → ${state.velocity}`);

  if (
    Math.abs(velocityX) > MIN_VELOCITY ||
    Math.abs(velocityY) > MIN_VELOCITY ||
    newX < 0 ||
    newX > maxScrollX ||
    newY < 0 ||
    newY > maxScrollY
  ) {
    state.animation = requestAnimationFrame(animateScroll)
  } else {
    state.animation = null
	logger.debug(`animateScroll(): state.animation → ${state.animation}`);
  }
console.debug('<<< Exiting animateScroll()');
}

const scrollBounds = computed(() => {
  return {
    left: 0,
    top: 0,
    right: scrollWidth.value - width.value,
    bottom: scrollHeight.value - height.value,
  }
})

const handleTouchEnd = () => {
console.debug('>>> Entering handleTouchEnd()');
  scrollState.value.velocity = calculateVelocity()
  scrollState.value.animation = requestAnimationFrame(animateScroll)
console.debug('<<< Exiting handleTouchEnd()');
}

const scrollTo = ({ left, top }: { left?: number; top?: number }) => {
console.debug(`>>> Entering scrollTo(left=${left},top=${top})`);
  if (left !== undefined) {
    const maxScrollLeft = scrollBounds.value.right
    scrollLeft.value = Math.max(0, Math.min(left, maxScrollLeft))
  }

  if (top !== undefined) {
    const maxScrollTop = scrollBounds.value.bottom
    scrollTop.value = Math.max(0, Math.min(top, maxScrollTop))
  }

  showScrollbars()

  emit('scroll', {
    left: scrollLeft.value,
    top: scrollTop.value,
  })
console.debug(`<<< Exiting scrollTo(left=${left},top=${top})`);
}

onMounted(() => {
  showScrollbars()
  isWindowsOrLinux.value =
    navigator.userAgent.toLowerCase().includes('windows') || navigator.userAgent.toLowerCase().includes('linux')
})

onUnmounted(() => {
  if (scrollState.value.animation) {
    cancelAnimationFrame(scrollState.value.animation)
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('mousemove', handleDrag)
  document.removeEventListener('mouseup', stopDragging)
})

defineExpose({
  scrollTo,
  getScrollPosition: () => ({
    left: scrollLeft.value,
    top: scrollTop.value,
  }),
  wrapperRef,
  scrollBounds,
})
</script>

<template>
  <div ref="wrapperRef" class="relative overflow-hidden" :style="{ width: `${width}px`, height: `${height}px` }">
    <div class="absolute inset-0 overflow-hidden">
      <div
        ref="contentWrapper"
        class="custom-scrollbar-content"
        @wheel="handleWheel"
        @touchstart="handleTouchStart"
        @touchmove="handleTouchMove"
        @touchend="handleTouchEnd"
      >
        <slot></slot>
      </div>
    </div>

    <div
      v-show="showVerticalScrollbar"
      :class="{ 'scrollbar-visible': isScrollbarVisible }"
      class="custom-scrollbar-track vertical"
      @click="handleTrackClick('vertical', $event)"
    >
      <div
        ref="verticalScrollbar"
        class="custom-scrollbar-thumb vertical"
        :style="{ height: `${verticalThumbHeight}%`, transform: `translateY(${verticalThumbPosition}px)` }"
        @mousedown="startDragging('vertical', $event)"
        @touchstart.prevent="startDragging('vertical', $event)"
      ></div>
    </div>

    <div
      v-show="showHorizontalScrollbar"
      :class="{ 'scrollbar-visible': isScrollbarVisible }"
      class="custom-scrollbar-track horizontal"
      @click="handleTrackClick('horizontal', $event)"
    >
      <div
        ref="horizontalScrollbar"
        class="custom-scrollbar-thumb horizontal"
        :style="{ width: `${horizontalThumbWidth}%`, transform: `translateX(${horizontalThumbPosition}px)` }"
        @mousedown="startDragging('horizontal', $event)"
        @touchstart.prevent="startDragging('horizontal', $event)"
      ></div>
    </div>
  </div>
</template>

<style scoped>
.custom-scrollbar-content {
  @apply relative h-full w-full;
  min-width: 100%;
  min-height: 100%;
}

.custom-scrollbar-track {
  opacity: 0;
  transition: opacity 0.3s ease;
  position: absolute;
  background: rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  z-index: 100;
}

.custom-scroller:hover .custom-scrollbar-track,
.custom-scrollbar-track.scrollbar-visible {
  opacity: 1;
}

.custom-scrollbar-track.vertical {
  top: 34px;
  right: 4px;
  bottom: 38px;
  width: 8px;
}

.custom-scrollbar-track.horizontal {
  left: 4px;
  right: 18px;
  bottom: 36px;
  height: 8px;
}

.custom-scrollbar-thumb {
  position: absolute;
  background: rgba(var(--rgb-base), 0.4);
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
  will-change: transform;
}

.custom-scrollbar-thumb:hover {
  background: rgba(var(--rgb-base), 0.6);
}

.custom-scrollbar-thumb.vertical {
  width: 100%;
}

.custom-scrollbar-thumb.horizontal {
  height: 100%;
}
</style>
