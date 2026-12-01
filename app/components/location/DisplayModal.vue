<script setup lang="ts">
import type { Location } from '~/types/location'
import type { FogSelectionMode, LocationView, Point, RevealArea } from '~/types/locationDisplay'

const props = defineProps<{ location: Location | null }>()

const emit = defineEmits<{
  close: []
}>()

const locationDisplayStore = useLocationDisplayStore()
const { selectionMode } = storeToRefs(locationDisplayStore)
const { isActive, showLocation, hideLocation, getFogState, getView, setView, addFog, clearFog, revealArea, undoReveal, setSelectionMode } = locationDisplayStore

const { removeLocation } = useLocationsStore()

const { getMarkers, addMarker, updateMarker } = useLocationMarkersStore()

const markers = computed(() => props.location ? getMarkers(props.location.id) : [])
const placingMarker = ref(false)
const selectedMarkerId = ref<string | null>(null)
const markerPanel = useTemplateRef('markerPanel')

const confirmingDelete = ref(false)

const stageEl = ref<HTMLElement | null>(null)

const fogState = computed(() => props.location ? getFogState(props.location.id) : { fogEnabled: false, revealedAreas: [] })
const imageSource = useImageSource(() => props.location?.image ?? '')

const view = computed(() => props.location ? getView(props.location.id) : { scale: 1, offsetX: 0, offsetY: 0 })

const selectionHint = computed(() => {
  if (placingMarker.value) {
    return 'Click the map to place the marker'
  }

  return selectionMode.value === 'freeform'
    ? 'Draw a loop and release on the start dot to reveal it'
    : 'Drag a square to reveal it'
})

function focusStage(): void {
  stageEl.value?.focus()
}

watch(() => props.location, async (location) => {
  confirmingDelete.value = false
  placingMarker.value = false
  selectedMarkerId.value = null

  if (!location) {
    return
  }

  await nextTick()
  focusStage()
})

function onAddFog(id: string): void {
  addFog(id)
  focusStage()
}

function onClearFog(id: string): void {
  clearFog(id)
  focusStage()
}

function onSelectionMode(mode: FogSelectionMode): void {
  placingMarker.value = false
  setSelectionMode(mode)
  focusStage()
}

function onUndo(id: string): void {
  undoReveal(id)
  focusStage()
}

function onReveal(area: RevealArea): void {
  if (props.location) {
    revealArea(props.location.id, area)
  }
}

function onDelete(): void {
  if (props.location) {
    removeLocation(props.location.id)
  }

  emit('close')
}

function onToggleDisplay(id: string): void {
  if (isActive(id)) {
    hideLocation()
  } else {
    showLocation(id)
  }

  focusStage()
}

function onTogglePlacing(): void {
  placingMarker.value = !placingMarker.value
  focusStage()
}

// Placing is one-shot: the tool drops back to revealing fog, and the new marker's title is ready to type.
function onPlaceMarker(point: Point): void {
  if (!props.location) {
    return
  }

  placingMarker.value = false
  selectedMarkerId.value = addMarker(props.location.id, point, markers.value.at(-1)?.color)
  void markerPanel.value?.focusTitle()
}

function onMoveMarker(id: string, point: Point): void {
  if (props.location) {
    updateMarker(props.location.id, id, point)
  }
}

function onViewChange(next: LocationView): void {
  if (props.location) {
    setView(props.location.id, next)
  }
}
</script>

<template>
  <UModal
    :open="location !== null"
    title="Display location"
    :ui="{ content: 'sm:max-w-6xl' }"
    @update:open="value => { if (!value) emit('close') }"
    @after:enter="focusStage"
  >
    <template #body>
      <div
        v-if="location"
        class="flex flex-col gap-4"
      >
        <div class="flex flex-col gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <UFieldGroup>
              <UTooltip text="Reveal squares">
                <UButton
                  icon="i-lucide-square-dashed"
                  :color="selectionMode === 'rect' ? 'primary' : 'neutral'"
                  :variant="selectionMode === 'rect' ? 'solid' : 'subtle'"
                  aria-label="Reveal squares"
                  @click="onSelectionMode('rect')"
                />
              </UTooltip>

              <UTooltip text="Reveal a free-form area">
                <UButton
                  icon="i-lucide-lasso"
                  :color="selectionMode === 'freeform' ? 'primary' : 'neutral'"
                  :variant="selectionMode === 'freeform' ? 'solid' : 'subtle'"
                  aria-label="Reveal a free-form area"
                  @click="onSelectionMode('freeform')"
                />
              </UTooltip>
            </UFieldGroup>

            <UButton
              color="neutral"
              variant="subtle"
              icon="i-lucide-undo-2"
              title="Undo reveal"
              :disabled="!fogState.revealedAreas.length"
              @click="onUndo(location.id)"
            ></UButton>

            <UButton
              color="neutral"
              variant="subtle"
              icon="i-lucide-cloud-fog"
              @click="onAddFog(location.id)"
              title="Cover with fog of war"
            >
              Cover
            </UButton>

            <UButton
              color="neutral"
              variant="subtle"
              icon="i-lucide-cloud-sun"
              @click="onClearFog(location.id)"
              title="Clear fog of war"
            >
              Clear
            </UButton>

            <UButton
              :color="placingMarker ? 'primary' : 'neutral'"
              :variant="placingMarker ? 'solid' : 'subtle'"
              icon="i-lucide-map-pin-plus"
              title="Place a marker on the map"
              :aria-pressed="placingMarker"
              @click="onTogglePlacing"
            >
              Marker
            </UButton>

            <UButton
              class="ml-auto"
              :color="isActive(location.id) ? 'primary' : 'neutral'"
              :variant="isActive(location.id) ? 'solid' : 'subtle'"
              :icon="isActive(location.id) ? 'i-lucide-eye' : 'i-lucide-eye-off'"
              :title="isActive(location.id) ? 'Hide from the display' : 'Show on the display'"
              :aria-pressed="isActive(location.id)"
              @click="onToggleDisplay(location.id)"
            >
              {{ isActive(location.id) ? 'Shown' : 'Hidden' }}
            </UButton>
          </div>

          <span class="text-xs text-neutral-500">
            {{ selectionHint }} &middot; scroll to zoom

            <template v-if="view.scale > 1">
              &middot; hold space to drag
            </template>
          </span>
        </div>

        <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div
            ref="stageEl"
            tabindex="-1"
            class="flex max-h-[60vh] items-center justify-center overflow-hidden rounded-lg bg-black/80 p-2 outline-none"
          >
            <LocationMap
              :image="imageSource"
              :revealed-areas="fogState.revealedAreas"
              :fog-enabled="fogState.fogEnabled"
              :view="view"
              :selection-mode="selectionMode"
              :markers="markers"
              :selected-marker-id="selectedMarkerId"
              :placing-marker="placingMarker"
              mode="dm-preview"
              interactive
              @reveal="onReveal"
              @update:view="onViewChange"
              @place-marker="onPlaceMarker"
              @select-marker="selectedMarkerId = $event"
              @move-marker="onMoveMarker"
            />
          </div>

          <LocationMarkerPanel
            ref="markerPanel"
            v-model:selected-marker-id="selectedMarkerId"
            :location-id="location.id"
          />
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center gap-2">
        <template v-if="confirmingDelete">
          <span class="text-sm text-muted">
            Delete this location permanently?
          </span>

          <UButton
            class="ml-auto"
            color="neutral"
            variant="ghost"
            @click="confirmingDelete = false"
          >
            Cancel
          </UButton>

          <UButton
            color="error"
            @click="onDelete"
          >
            Delete
          </UButton>
        </template>

        <UButton
          v-else
          color="error"
          variant="subtle"
          icon="i-lucide-trash-2"
          @click="confirmingDelete = true"
        >
          Delete location
        </UButton>
      </div>
    </template>
  </UModal>
</template>
