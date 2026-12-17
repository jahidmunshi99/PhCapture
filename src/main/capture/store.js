import { randomUUID } from 'node:crypto'

// Keeps the most recent captures in memory so the editor and the region
// overlay can load them by id. Nothing is written to disk until the user saves.
const MAX_CAPTURES = 6
const captures = new Map()

export function addCapture(image, meta = {}) {
  const id = randomUUID()
  captures.set(id, { image, createdAt: Date.now(), ...meta })
  while (captures.size > MAX_CAPTURES) captures.delete(captures.keys().next().value)
  return id
}

export function getCapture(id) {
  return typeof id === 'string' ? (captures.get(id) ?? null) : null
}

export function removeCapture(id) {
  captures.delete(id)
}
