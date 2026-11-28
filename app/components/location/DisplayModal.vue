<script setup lang="ts">
import type { Location } from '~/types/location'
import type { FogSelectionMode, LocationMarker, LocationView, Point, RevealArea } from '~/types/locationDisplay'

const props = defineProps<{ location: Location | null }>()

const emit = defineEmits<{
  close: []
}>()

const locationDisplayStore = useLocationDisplayStore()
const { selectionMode } = storeToRefs(locationDisplayStore)
const { isActive, showLocation, hideLocation, getFogState, getView, setView, addFog, clearFog, revealArea, undoReveal, setSelectionMode } = locationDisplayStore

const { removeLocation } = useLocationsStore()

const { getMarkers, addMarker, updateMarker, removeMarker } = useLocationMarkersStore()

const markers = computed(() => props.location ? getMarkers(props.location.id) : [])
const placingMarker = ref(false)
const selectedMarkerId = ref<string | null>(null)
const selectedMarker = computed(() => markers.value.find(marker => marker.id === selectedMarkerId.value) ?? null)
const titleInput = useTemplateRef('titleInput')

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
async function onPlaceMarker(point: Point): Promise<void> {
  if (!props.location) {
    return
  }

  placingMarker.value = false
  selectedMarkerId.value = addMarker(props.location.id, point, markers.value.at(-1)?.color)

  await nextTick()
  titleInput.value?.inputRef?.focus()
}

function onMoveMarker(id: string, point: Point): void {
  if (props.location) {
    updateMarker(props.location.id, id, point)
  }
}

function patchMarker(id: string, patch: Partial<Omit<LocationMarker, 'id'>>): void {
  if (props.location) {
    updateMarker(props.location.id, id, patch)
  }
}

function onRemoveMarker(id: string): void {
  if (props.location) {
    removeMarker(props.location.id, id)
  }

  if (selectedMarkerId.value === id) {
    selectedMarkerId.value = null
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
            <LocationFogCanvas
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

          <div class="flex flex-col gap-3">
            <h3 class="text-sm font-semibold text-highlighted">
              Markers
            </h3>

            <p
              v-if="!markers.length"
              class="text-sm text-muted"
            >
              No markers yet. Use the Marker button, then click the map.
            </p>

            <ul
              v-else
              class="flex max-h-48 flex-col gap-1 overflow-y-auto"
            >
              <li
                v-for="(marker, index) in markers"
                :key="marker.id"
                class="flex items-center gap-1 rounded-md"
                :class="marker.id === selectedMarkerId ? 'bg-elevated' : ''"
              >
                <button
                  type="button"
                  class="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-elevated"
                  @click="selectedMarkerId = marker.id"
                >
                  <span
                    class="flex size-5 shrink-0 items-center justify-center rounded-full text-[0.65rem] font-bold text-white"
                    :class="marker.visible ? '' : 'opacity-50'"
                    :style="{ backgroundColor: markerColorHex(marker.color) }"
                  >
                    {{ index + 1 }}
                  </span>
                  <span
                    class="truncate"
                    :class="marker.title ? 'text-highlighted' : 'text-muted'"
                  >
                    {{ marker.title || 'Untitled marker' }}
                  </span>
                </button>

                <UButton
                  size="xs"
                  :color="marker.visible ? 'primary' : 'neutral'"
                  :variant="marker.visible ? 'soft' : 'ghost'"
                  :icon="marker.visible ? 'i-lucide-eye' : 'i-lucide-eye-off'"
                  :title="marker.visible ? 'Hide from players' : 'Show to players'"
                  :aria-label="marker.visible ? 'Hide from players' : 'Show to players'"
                  :aria-pressed="marker.visible"
                  @click="patchMarker(marker.id, { visible: !marker.visible })"
                />
              </li>
            </ul>

            <div
              v-if="selectedMarker"
              :key="selectedMarker.id"
              class="flex flex-col gap-3 border-t border-default pt-3"
            >
              <UFormField label="Title">
                <UInput
                  ref="titleInput"
                  :model-value="selectedMarker.title"
                  placeholder="Shown to players with the pin"
                  class="w-full"
                  @update:model-value="patchMarker(selectedMarker.id, { title: String($event) })"
                />
              </UFormField>

              <UFormField label="Color">
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="(color, key) in MARKER_COLORS"
                    :key="key"
                    type="button"
                    class="size-6 cursor-pointer rounded-full ring-offset-2 ring-offset-default"
                    :class="selectedMarker.color === key ? 'ring-2 ring-inverted' : ''"
                    :style="{ backgroundColor: color.hex }"
                    :title="color.label"
                    :aria-label="color.label"
                    :aria-pressed="selectedMarker.color === key"
                    @click="patchMarker(selectedMarker.id, { color: key })"
                  />
                </div>
              </UFormField>

              <UFormField
                label="Note"
                help="Only visible to you."
              >
                <RichTextEditor
                  :model-value="selectedMarker.note"
                  @update:model-value="patchMarker(selectedMarker.id, { note: $event })"
                />
              </UFormField>

              <div class="flex items-center justify-between gap-2">
                <USwitch
                  :model-value="selectedMarker.visible"
                  label="Show to players"
                  @update:model-value="patchMarker(selectedMarker.id, { visible: $event })"
                />

                <UButton
                  color="error"
                  variant="ghost"
                  size="xs"
                  icon="i-lucide-trash-2"
                  @click="onRemoveMarker(selectedMarker.id)"
                >
                  Remove
                </UButton>
              </div>
            </div>
          </div>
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
