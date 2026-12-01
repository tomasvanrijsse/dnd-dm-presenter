import type { MarkerColor } from '~/types/locationDisplay'

// A fixed palette rather than a free colour picker: every swatch is checked to carry the white pin number and
// to stand out against both a map and the black fog.
export const MARKER_COLORS: Record<MarkerColor, { label: string, hex: string }> = {
  red: { label: 'Red', hex: '#dc2626' },
  orange: { label: 'Orange', hex: '#ea580c' },
  yellow: { label: 'Yellow', hex: '#ca8a04' },
  green: { label: 'Green', hex: '#16a34a' },
  blue: { label: 'Blue', hex: '#2563eb' },
  purple: { label: 'Purple', hex: '#9333ea' },
  black: { label: 'Black', hex: '#262626' }
}

export const DEFAULT_MARKER_COLOR: MarkerColor = 'red'

export function isMarkerColor(value: unknown): value is MarkerColor {
  return typeof value === 'string' && Object.hasOwn(MARKER_COLORS, value)
}

export function markerColorHex(color: MarkerColor): string {
  return MARKER_COLORS[color].hex
}
