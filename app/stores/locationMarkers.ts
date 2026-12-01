import type { LocationMarker, MarkerColor, Point } from '~/types/locationDisplay'

const LOCATION_MARKERS_KEY = 'dm-presenter:location-markers'

const NO_MARKERS: LocationMarker[] = []

type MarkerPatch = Partial<Omit<LocationMarker, 'id'>>

export const useLocationMarkersStore = defineStore('locationMarkers', () => {
  const markers = ref<Record<string, LocationMarker[]>>({})

  function getMarkers(locationId: string): LocationMarker[] {
    return markers.value[locationId] ?? NO_MARKERS
  }

  // New markers start hidden, so placing one never leaks it to the players' screen.
  function addMarker(locationId: string, point: Point, color: MarkerColor = DEFAULT_MARKER_COLOR): string {
    const id = crypto.randomUUID()

    markers.value = {
      ...markers.value,
      [locationId]: [...getMarkers(locationId), { id, x: point.x, y: point.y, color, title: '', note: '', visible: false }]
    }

    return id
  }

  function updateMarker(locationId: string, markerId: string, patch: MarkerPatch): void {
    markers.value = {
      ...markers.value,
      [locationId]: getMarkers(locationId).map(entry => entry.id === markerId ? { ...entry, ...patch } : entry)
    }
  }

  function removeMarker(locationId: string, markerId: string): void {
    markers.value = {
      ...markers.value,
      [locationId]: getMarkers(locationId).filter(entry => entry.id !== markerId)
    }
  }

  function removeLocationMarkers(locationId: string): void {
    const { [locationId]: _removed, ...rest } = markers.value

    markers.value = rest
  }

  return { markers, getMarkers, addMarker, updateMarker, removeMarker, removeLocationMarkers }
}, {
  persist: {
    key: LOCATION_MARKERS_KEY,
    serializer: {
      serialize: state => JSON.stringify(state.markers),
      deserialize: (raw) => {
        const parsed: unknown = JSON.parse(raw)

        return { markers: isRecord(parsed) ? normalizeMarkerRecord(parsed) : {} }
      }
    }
  }
})

function normalizeMarkerRecord(stored: Record<string, unknown>): Record<string, LocationMarker[]> {
  const markers: Record<string, LocationMarker[]> = {}

  for (const [locationId, value] of Object.entries(stored)) {
    if (Array.isArray(value)) {
      markers[locationId] = value.filter(isStoredMarker).map(entry => ({
        id: entry.id,
        x: entry.x,
        y: entry.y,
        color: isMarkerColor(entry.color) ? entry.color : DEFAULT_MARKER_COLOR,
        title: typeof entry.title === 'string' ? entry.title : '',
        note: typeof entry.note === 'string' ? entry.note : '',
        visible: entry.visible === true
      }))
    }
  }

  return markers
}

function isStoredMarker(value: unknown): value is Pick<LocationMarker, 'id' | 'x' | 'y'> & Record<string, unknown> {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.x === 'number'
    && typeof value.y === 'number'
}
