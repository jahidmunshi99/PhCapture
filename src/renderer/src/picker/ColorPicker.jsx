import { useEffect, useRef, useState } from 'react'
import { pointToPixel, rgbToHex } from '@shared/color.js'

const LOUPE_PIXELS = 13 // odd, so one pixel is in the middle
const LOUPE_ZOOM = 11
const LOUPE_SIZE = LOUPE_PIXELS * LOUPE_ZOOM
const LOUPE_HEIGHT = LOUPE_SIZE + 36
const GAP = 20

const viewSize = () => ({ width: window.innerWidth, height: window.innerHeight })

// Full-screen frozen picture of one display with a magnifier at the pointer.
export function ColorPicker({ api }) {
  const [source, setSource] = useState(null) // canvas holding the frozen display
  const [pixel, setPixel] = useState(null) // image pixel under the pointer
  const rootRef = useRef(null)
  const screenRef = useRef(null)
  const loupeRef = useRef(null)

  useEffect(() => {
    let active = true
    rootRef.current?.focus()
    api.getContext().then(async (result) => {
      if (!active) return
      if (!result.ok) {
        api.cancel()
        return
      }
      const { preview, cursor } = result.data
      const bitmap = await createImageBitmap(new Blob([preview], { type: 'image/png' }))
      if (!active) return
      const canvas = screenRef.current
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      canvas.getContext('2d', { willReadFrequently: true }).drawImage(bitmap, 0, 0)
      setSource(canvas)
      if (cursor) setPixel((current) => current ?? pointToPixel(cursor, viewSize(), canvas))
    })
    return () => {
      active = false
    }
  }, [api])

  useEffect(() => {
    if (!source || !pixel || !loupeRef.current) return
    const ctx = loupeRef.current.getContext('2d')
    const half = Math.floor(LOUPE_PIXELS / 2)
    ctx.imageSmoothingEnabled = false
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE)
    ctx.drawImage(source, pixel.x - half, pixel.y - half, LOUPE_PIXELS, LOUPE_PIXELS, 0, 0, LOUPE_SIZE, LOUPE_SIZE)
    // Dark and light outlines, so the middle pixel is visible on any color.
    const start = half * LOUPE_ZOOM
    ctx.strokeStyle = '#000'
    ctx.strokeRect(start - 1.5, start - 1.5, LOUPE_ZOOM + 3, LOUPE_ZOOM + 3)
    ctx.strokeStyle = '#fff'
    ctx.strokeRect(start - 0.5, start - 0.5, LOUPE_ZOOM + 1, LOUPE_ZOOM + 1)
  }, [source, pixel])

  const pixelAt = (event) => pointToPixel({ x: event.clientX, y: event.clientY }, viewSize(), source)

  const onKeyDown = (event) => {
    if (event.key === 'Escape') api.cancel()
    else if (event.key === 'Enter' && pixel) api.pickColor(pixel)
    else if (event.key.startsWith('Arrow') && source && pixel) {
      const step = event.shiftKey ? 10 : 1
      const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
      setPixel({
        x: Math.min(source.width - 1, Math.max(0, pixel.x + dx)),
        y: Math.min(source.height - 1, Math.max(0, pixel.y + dy))
      })
      event.preventDefault()
    }
  }

  let hex = null
  let place = null
  if (source && pixel) {
    const [r, g, b] = source.getContext('2d').getImageData(pixel.x, pixel.y, 1, 1).data
    hex = rgbToHex(r, g, b)
    const view = viewSize()
    const x = ((pixel.x + 0.5) * view.width) / source.width
    const y = ((pixel.y + 0.5) * view.height) / source.height
    place = {
      left: x + GAP + LOUPE_SIZE > view.width ? x - GAP - LOUPE_SIZE : x + GAP,
      top: y + GAP + LOUPE_HEIGHT > view.height ? y - GAP - LOUPE_HEIGHT : y + GAP
    }
  }

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="application"
      aria-label="Pick a color. Click or press Enter to copy its code, arrow keys move by one pixel, Escape cancels."
      onKeyDown={onKeyDown}
      onPointerMove={(event) => source && setPixel(pixelAt(event))}
      onPointerLeave={() => setPixel(null)}
      onPointerDown={(event) => event.button === 0 && source && api.pickColor(pixelAt(event))}
      className="fixed inset-0 cursor-crosshair bg-black outline-none select-none"
    >
      <canvas ref={screenRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      {hex && (
        <div className="pointer-events-none absolute overflow-hidden rounded-xl border-2 border-white bg-[#1C2940] shadow-lg" style={{ ...place, width: LOUPE_SIZE + 4 }}>
          <canvas ref={loupeRef} width={LOUPE_SIZE} height={LOUPE_SIZE} aria-hidden="true" className="block" />
          <div role="status" className="flex h-8 items-center justify-center gap-2 font-mono text-[13px] font-semibold text-[#F1F5F9]">
            <span aria-hidden="true" className="h-4 w-4 rounded border border-white/50" style={{ backgroundColor: hex }} />
            {hex}
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-xl bg-[#1C2940]/95 px-4 py-2.5 text-[13px] text-[#F1F5F9] shadow-lg">
        Click to copy the color code · Arrow keys move one pixel · Esc cancels
      </div>
    </div>
  )
}
