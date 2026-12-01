export interface Point {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

// Every revealed hole in the fog is a closed polygon in unit (0..1) coordinates. A square selection is
// just a four-point one, so squares and free-form areas share one shape, one store field and one renderer —
// only the drawing gesture differs.
export type RevealArea = Point[]

export type FogSelectionMode = 'rect' | 'freeform'

export interface LocationFogState {
  fogEnabled: boolean
  revealedAreas: RevealArea[]
}

export interface LocationView {
  scale: number
  offsetX: number
  offsetY: number
}

// A pin on a location's map, positioned in the same unit (0..1) coordinates as the fog. `note` is rich-text HTML
// for the DM only; players see the pin and its title, and only once `visible` is switched on.
export type MarkerColor = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'black'

export interface LocationMarker extends Point {
  id: string
  color: MarkerColor
  title: string
  note: string
  visible: boolean
}
