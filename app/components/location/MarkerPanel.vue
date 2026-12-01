<script setup lang="ts">
import type { LocationMarker } from '~/types/locationDisplay'

// The DM's side of a location's markers: the list with a quick show/hide per marker, and the editor for the
// selected one. Placing and dragging happen on the map; which marker is selected is shared with it via v-model.
const props = defineProps<{ locationId: string }>()

const selectedMarkerId = defineModel<string | null>('selectedMarkerId', { default: null })

const { getMarkers, updateMarker, removeMarker } = useLocationMarkersStore()

const markers = computed(() => getMarkers(props.locationId))
const selectedMarker = computed(() => markers.value.find(marker => marker.id === selectedMarkerId.value) ?? null)
const titleInput = useTemplateRef('titleInput')

function patchMarker(id: string, patch: Partial<Omit<LocationMarker, 'id'>>): void {
  updateMarker(props.locationId, id, patch)
}

function onRemove(id: string): void {
  removeMarker(props.locationId, id)

  if (selectedMarkerId.value === id) {
    selectedMarkerId.value = null
  }
}

// Called by the modal right after a marker is placed, so its title is ready to type. Waits a tick because the
// editor for a freshly selected marker isn't rendered yet.
async function focusTitle(): Promise<void> {
  await nextTick()
  titleInput.value?.inputRef?.focus()
}

defineExpose({ focusTitle })
</script>

<template>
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
          @click="onRemove(selectedMarker.id)"
        >
          Remove
        </UButton>
      </div>
    </div>
  </div>
</template>
