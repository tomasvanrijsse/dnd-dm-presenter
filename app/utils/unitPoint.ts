import type { Point } from '~/types/locationDisplay'

// Where a pointer sits inside an element, in unit (0..1) coordinates, clamped to its edges. Measured against the
// element's on-screen box, so it already accounts for any zoom transform on an ancestor.
export function unitPointIn(element: Element, event: MouseEvent): Point {
  const bounds = element.getBoundingClientRect()

  return {
    x: Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)),
    y: Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height))
  }
}
