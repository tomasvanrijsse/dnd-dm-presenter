<script setup lang="ts">
import type { LocationMarker, Point } from '~/types/locationDisplay'

// Markers are DOM elements laid over the map rather than drawn on the fog canvas: they sit above the fog, stay
// crisp, and take their own pointer events. The layer covers the map exactly, so unit coordinates line up.
const props = withDefaults(defineProps<{
  markers: LocationMarker[]
  // The map's current zoom, cancelled out so a pin stays the same size on screen while the map is scaled.
  scale: number
  // The map's unzoomed on-screen width; on the players' screen pins grow with it so they read from a distance.
  mapWidth: number
  presenting?: boolean
  interactive?: boolean
  selectedMarkerId?: string | null
}>(), {
  selectedMarkerId: null
})

const emit = defineEmits<{
  select: [id: string]
  move: [id: string, point: Point]
}>()

const DM_MARKER_SIZE_PX = 26
const PRESENT_MARKER_MIN_SIZE_PX = 22
const PRESENT_MARKER_WIDTH_FRACTION = 0.028
const DRAG_THRESHOLD_PX = 4

const layerEl = ref<HTMLElement | null>(null)

const markerSize = computed(() => props.presenting
  ? Math.max(PRESENT_MARKER_MIN_SIZE_PX, props.mapWidth * PRESENT_MARKER_WIDTH_FRACTION)
  : DM_MARKER_SIZE_PX)

function markerStyle(marker: LocationMarker): Record<string, string> {
  return {
    left: `${marker.x * 100}%`,
    top: `${marker.y * 100}%`,
    fontSize: `${markerSize.value}px`,
    transform: `scale(${1 / props.scale})`
  }
}

// A marker the players can't see yet keeps its colour but is dimmed and dashed in the DM's view.
function pinClass(marker: LocationMarker): string {
  const hidden = !marker.visible && !props.presenting ? 'border-dashed opacity-60' : ''
  const selected = marker.id === props.selectedMarkerId ? 'ring-2 ring-amber-300' : ''
  const cursor = props.interactive ? 'pointer-events-auto cursor-grab touch-none' : ''

  return `${hidden} ${selected} ${cursor}`
}

const drag = ref<{ id: string, clientX: number, clientY: number, moved: boolean } | null>(null)

function onPointerDown(event: PointerEvent, marker: LocationMarker): void {
  if (!props.interactive) {
    return
  }

  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  drag.value = { id: marker.id, clientX: event.clientX, clientY: event.clientY, moved: false }
  emit('select', marker.id)
}

// A press only becomes a move past a small threshold, so clicking a pin to select it never nudges it.
function onPointerMove(event: PointerEvent): void {
  const current = drag.value
  if (!current || !layerEl.value) {
    return
  }

  if (!current.moved && Math.hypot(event.clientX - current.clientX, event.clientY - current.clientY) < DRAG_THRESHOLD_PX) {
    return
  }

  current.moved = true
  emit('move', current.id, unitPointIn(layerEl.value, event))
}

function endDrag(): void {
  drag.value = null
}
</script>

<template>
  <div
    ref="layerEl"
    class="pointer-events-none absolute inset-0"
  >
    <div
      v-for="(marker, index) in markers"
      :key="marker.id"
      class="absolute size-0 select-none"
      :style="markerStyle(marker)"
    >
      <div
        class="absolute left-0 top-0 flex size-[1em] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-white shadow-md shadow-black/60"
        :class="pinClass(marker)"
        :style="{ backgroundColor: markerColorHex(marker.color) }"
        :title="interactive ? marker.title || 'Untitled marker' : undefined"
        @pointerdown="onPointerDown($event, marker)"
        @pointermove="onPointerMove"
        @pointerup="endDrag"
        @pointercancel="endDrag"
      >
        <!-- Numbers are for the DM only, so the numbering never gives away that hidden markers exist. -->
        <span
          v-if="!presenting"
          class="text-[0.48em] font-bold leading-none"
        >
          {{ index + 1 }}
        </span>
      </div>

      <div
        v-if="marker.title"
        class="absolute left-0 top-[0.65em] -translate-x-1/2 whitespace-nowrap rounded bg-black/75 px-[0.5em] py-[0.15em] font-medium leading-tight text-white"
        :class="presenting ? 'text-[0.6em]' : 'text-[0.45em]'"
      >
        {{ marker.title }}
      </div>
    </div>
  </div>
</template>
