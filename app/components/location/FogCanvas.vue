<script setup lang="ts">
import type { FogSelectionMode, LocationMarker, LocationView, Point, RevealArea } from '~/types/locationDisplay'

// `image` is a resolved, renderable src — the parent resolves the stored image reference.
const props = withDefaults(defineProps<{
  image: string
  revealedAreas: RevealArea[]
  fogEnabled: boolean
  view: LocationView
  mode: 'dm-preview' | 'true-fog'
  interactive?: boolean
  selectionMode?: FogSelectionMode
  markers?: LocationMarker[]
  selectedMarkerId?: string | null
  placingMarker?: boolean
}>(), {
  selectionMode: 'rect',
  markers: () => [],
  selectedMarkerId: null
})

const emit = defineEmits<{
  'reveal': [area: RevealArea]
  'update:view': [view: LocationView]
  'place-marker': [point: Point]
  'select-marker': [id: string]
  'move-marker': [id: string, point: Point]
}>()

const DM_MARKER_SIZE_PX = 26
const PRESENT_MARKER_MIN_SIZE_PX = 22
const PRESENT_MARKER_WIDTH_FRACTION = 0.028
const MARKER_DRAG_THRESHOLD_PX = 4

const STROKE_WIDTH_PX = 2
const DASH_PX = [6, 4]

const CLOSABLE_COLOR = '#4ade80'
const CLOSABLE_FILL = 'rgba(74, 222, 128, 0.35)'

const wrapperEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)

const surface = useCanvasSurface({
  canvas: canvasEl,
  container: () => wrapperEl.value?.parentElement,
  image: () => props.image,
  scale: () => props.view.scale,
  redraw: () => draw()
})

// `wrapperStyle` is pulled out so the template gets an auto-unwrapped ref rather than `viewport.wrapperStyle.value`.
const { wrapperStyle, ...viewport } = useCanvasViewport({
  canvas: canvasEl,
  displaySize: surface.displaySize,
  view: () => props.view,
  interactive: () => Boolean(props.interactive),
  setView: next => emit('update:view', next)
})

const selection = useFogSelection({
  surface,
  mode: () => props.selectionMode,
  interactive: () => Boolean(props.interactive),
  reveal: area => emit('reveal', area)
})

const cursorClass = computed(() => {
  if (!props.interactive) {
    return ''
  }

  if (viewport.panMode.value) {
    if (!viewport.canPan.value) {
      return 'cursor-not-allowed'
    }

    return viewport.isPanning.value ? 'cursor-grabbing' : 'cursor-grab'
  }

  if (props.placingMarker) {
    return 'cursor-copy'
  }

  return 'cursor-crosshair'
})

function onPointerDown(event: PointerEvent): void {
  if (!props.interactive) {
    return
  }

  if (viewport.panMode.value) {
    viewport.beginPan(event)
    return
  }

  if (props.placingMarker) {
    return
  }

  canvasEl.value?.setPointerCapture(event.pointerId)
  selection.begin(event)
}

// Placing waits for the click rather than the press: the press still moves focus, which would take it straight
// back off the title field the new marker opens with.
function onClick(event: MouseEvent): void {
  if (props.interactive && props.placingMarker && !viewport.panMode.value) {
    emit('place-marker', surface.pointerToUnit(event))
  }
}

function onPointerMove(event: PointerEvent): void {
  if (!props.interactive) {
    return
  }

  if (viewport.isPanning.value) {
    viewport.updatePan(event)
    return
  }

  selection.track(event)
}

function onPointerUp(event: PointerEvent): void {
  if (!props.interactive) {
    return
  }

  if (viewport.isPanning.value) {
    viewport.endPan()
    return
  }

  selection.finish(event)
}

function onPointerCancel(): void {
  if (!props.interactive) {
    return
  }

  viewport.endPan()
  selection.cancel()
}

function draw(): void {
  const canvas = canvasEl.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) {
    return
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  if (props.fogEnabled) {
    ctx.fillStyle = props.mode === 'true-fog' ? 'rgba(0, 0, 0, 1)' : 'rgba(0, 0, 0, 0.55)'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = 'rgba(0, 0, 0, 1)'
    for (const area of props.revealedAreas) {
      tracePath(ctx, area, canvas)
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  drawPreview(ctx, canvas)
}

// The preview is gesture-agnostic: a dashed polyline, plus the close handle a free-form loop is confirmed on.
function drawPreview(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement): void {
  const preview = selection.preview.value
  if (!preview) {
    return
  }

  ctx.strokeStyle = 'white'
  ctx.lineWidth = surface.toCanvasPx(STROKE_WIDTH_PX)
  ctx.setLineDash(DASH_PX.map(dash => surface.toCanvasPx(dash)))

  tracePath(ctx, preview.points, canvas)
  if (preview.closed) {
    ctx.closePath()
  }
  ctx.stroke()
  ctx.setLineDash([])

  if (!preview.closeHandle) {
    return
  }

  ctx.beginPath()
  ctx.arc(preview.closeHandle.x * canvas.width, preview.closeHandle.y * canvas.height, preview.closeHandleRadius, 0, Math.PI * 2)
  ctx.strokeStyle = preview.closeHandleActive ? CLOSABLE_COLOR : 'white'
  ctx.stroke()

  if (preview.closeHandleActive) {
    ctx.fillStyle = CLOSABLE_FILL
    ctx.fill()
  }
}

function tracePath(ctx: CanvasRenderingContext2D, points: Point[], canvas: HTMLCanvasElement): void {
  ctx.beginPath()
  points.forEach((point, index) => {
    if (index === 0) {
      ctx.moveTo(point.x * canvas.width, point.y * canvas.height)
    } else {
      ctx.lineTo(point.x * canvas.width, point.y * canvas.height)
    }
  })
}

// Markers are DOM elements over the canvas rather than drawn on it: they sit above the fog, stay crisp, and
// take their own pointer events. On the players' screen they scale with the map so they read from a distance.
const isPresenting = computed(() => props.mode === 'true-fog')

const markerSize = computed(() => isPresenting.value
  ? Math.max(PRESENT_MARKER_MIN_SIZE_PX, surface.displaySize.value.width * PRESENT_MARKER_WIDTH_FRACTION)
  : DM_MARKER_SIZE_PX)

// The inverse scale keeps a pin the same size on screen while the map underneath it is zoomed.
function markerStyle(marker: LocationMarker): Record<string, string> {
  return {
    left: `${marker.x * 100}%`,
    top: `${marker.y * 100}%`,
    fontSize: `${markerSize.value}px`,
    transform: `scale(${1 / props.view.scale})`
  }
}

// A marker the players can't see yet keeps its colour but is dimmed and dashed in the DM's view.
function markerPinClass(marker: LocationMarker): string {
  const hidden = !marker.visible && !isPresenting.value ? 'border-dashed opacity-60' : ''
  const selected = marker.id === props.selectedMarkerId ? 'ring-2 ring-amber-300' : ''
  const cursor = props.interactive ? 'pointer-events-auto cursor-grab touch-none' : ''

  return `${hidden} ${selected} ${cursor}`
}

const markerDrag = ref<{ id: string, clientX: number, clientY: number, moved: boolean } | null>(null)

function onMarkerPointerDown(event: PointerEvent, marker: LocationMarker): void {
  if (!props.interactive) {
    return
  }

  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  markerDrag.value = { id: marker.id, clientX: event.clientX, clientY: event.clientY, moved: false }
  emit('select-marker', marker.id)
}

// A press only becomes a move past a small threshold, so clicking a pin to select it never nudges it.
function onMarkerPointerMove(event: PointerEvent): void {
  const drag = markerDrag.value
  if (!drag) {
    return
  }

  if (!drag.moved && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) < MARKER_DRAG_THRESHOLD_PX) {
    return
  }

  drag.moved = true
  emit('move-marker', drag.id, surface.pointerToUnit(event))
}

function endMarkerDrag(): void {
  markerDrag.value = null
}

watch(
  [() => props.fogEnabled, () => props.revealedAreas, () => props.mode, selection.preview],
  draw,
  { deep: true }
)
</script>

<template>
  <div
    ref="wrapperEl"
    class="relative"
    :style="wrapperStyle"
  >
    <img
      :src="image"
      alt=""
      class="block h-full w-full select-none object-contain"
    >
    <canvas
      ref="canvasEl"
      class="absolute inset-0 h-full w-full touch-none"
      :class="cursorClass"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @click="onClick"
    />

    <div
      v-for="(marker, index) in markers"
      :key="marker.id"
      class="pointer-events-none absolute size-0 select-none"
      :style="markerStyle(marker)"
    >
      <div
        class="absolute left-0 top-0 flex size-[1em] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-white shadow-md shadow-black/60"
        :class="markerPinClass(marker)"
        :style="{ backgroundColor: markerColorHex(marker.color) }"
        :title="interactive ? marker.title || 'Untitled marker' : undefined"
        @pointerdown="onMarkerPointerDown($event, marker)"
        @pointermove="onMarkerPointerMove"
        @pointerup="endMarkerDrag"
        @pointercancel="endMarkerDrag"
      >
        <span
          v-if="!isPresenting"
          class="text-[0.48em] font-bold leading-none"
        >
          {{ index + 1 }}
        </span>
      </div>

      <div
        v-if="marker.title"
        class="absolute left-0 top-[0.65em] -translate-x-1/2 whitespace-nowrap rounded bg-black/75 px-[0.5em] py-[0.15em] font-medium leading-tight text-white"
        :class="isPresenting ? 'text-[0.6em]' : 'text-[0.45em]'"
      >
        {{ marker.title }}
      </div>
    </div>
  </div>
</template>
