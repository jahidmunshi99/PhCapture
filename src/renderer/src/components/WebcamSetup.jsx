import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { centreFromDrag, drawWebcam, layoutFromSettings, WEBCAM_BORDER_COLORS, WEBCAM_SIZE, webcamRect } from '@shared/webcam.js'
import { SegmentedControl, Toggle } from './ui.jsx'
import { CameraBackgroundPicker } from './CameraBackgroundPicker.jsx'
import { createCameraEffects, decodePicture, EffectsUnavailableError } from '../lib/cameraEffects.js'

const PREVIEW = { width: 480, height: 270 }
const CORNERS = [
  { id: 'top-left', label: 'Top left' },
  { id: 'top-right', label: 'Top right' },
  { id: 'bottom-left', label: 'Bottom left' },
  { id: 'bottom-right', label: 'Bottom right' }
]
const COLOR_NAMES = { '#FFFFFF': 'White', '#33B6EF': 'Blue', '#EF4444': 'Red', '#22C55E': 'Green', '#F59E0B': 'Amber', '#0B1220': 'Black' }

// Cameras with friendly names and a live stream for the preview (CAM-01).
// The camera is opened only while the webcam is on and nothing is recording.
export function useCamera(enabled, deviceId) {
  const [devices, setDevices] = useState([])
  const [video, setVideo] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!enabled) return undefined
    let active = true
    let stream = null
    ;(async () => {
      try {
        const asked = await window.phcapture.recording.askCamera()
        if (asked.ok && !asked.data.granted) throw Object.assign(new Error('denied'), { name: 'NotAllowedError' })
        stream = await navigator.mediaDevices.getUserMedia({
          video: { ...(deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : {}), width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        })
        if (!active) return
        const element = document.createElement('video')
        element.muted = true
        element.playsInline = true
        element.srcObject = stream
        await element.play()
        const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput')
        if (!active) return
        setDevices(list.map((d, i) => ({ id: d.deviceId || 'default', name: d.label || `Camera ${i + 1}` })))
        setVideo(element)
        setError(null)
      } catch (err) {
        if (!active) return
        setError(
          err?.name === 'NotAllowedError'
            ? 'Camera access is off. Allow it in your system privacy settings.'
            : err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError'
              ? 'No camera was found. The recording can go ahead without the webcam.'
              : `The camera could not be opened (${err?.name ?? 'error'}).`
        )
      }
    })()
    return () => {
      active = false
      stream?.getTracks().forEach((t) => t.stop())
      setVideo(null)
    }
  }, [enabled, deviceId])

  return { devices, video, error }
}

// The user's own background picture, as a link for the thumbnail and a decoded image for drawing.
function useCustomPicture(name) {
  const [picture, setPicture] = useState({ url: null, image: null })
  useEffect(() => {
    if (!name) return undefined
    let active = true
    let url = null
    window.phcapture.camera.getBackground().then(async (result) => {
      if (!active || !result.ok || !result.data) return
      url = URL.createObjectURL(new Blob([result.data.bytes], { type: result.data.mime }))
      const image = await decodePicture(result.data).catch(() => null)
      if (active) setPicture({ url, image })
    })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
      setPicture({ url: null, image: null })
    }
  }, [name])
  return picture
}

// Runs the background effect for the preview, with the same code as the recorder.
function usePreviewEffects(enabled, background, image) {
  const [state, setState] = useState({ effects: null, error: null })
  useEffect(() => {
    if (!enabled || background === 'none') return undefined
    let active = true
    const showError = (error) =>
      active &&
      setState({
        effects: null,
        error: `${error instanceof EffectsUnavailableError ? error.message : 'The background effect could not start on this computer.'} The webcam is recorded without it.`
      })
    const effects = createCameraEffects({ background, image, onError: showError })
    effects.ready.then(() => active && setState({ effects, error: null }), showError)
    return () => {
      active = false
      setState({ effects: null, error: null })
    }
  }, [enabled, background, image])
  return state
}

// Webcam section of the recorder setup: camera, live circular preview on a
// stand-in screen, drag or corner presets, size, shape, border and mirror.
export function WebcamSetup({ settings, onUpdate, busy }) {
  const enabled = Boolean(settings.webcamEnabled)
  const camera = useCamera(enabled && !busy, settings.cameraId)
  const canvasRef = useRef(null)
  const dragRef = useRef(null)
  const [dragLayout, setDragLayout] = useState(null)
  const layout = dragLayout ?? layoutFromSettings(settings)
  const layoutRef = useRef(layout)
  const background = settings.webcamBackground ?? 'none'
  const picture = useCustomPicture(enabled ? settings.customBackground : null)
  const preview = usePreviewEffects(enabled && Boolean(camera.video), background, background === 'custom' ? picture.image : null)
  const effectsRef = useRef(null)
  const [pickError, setPickError] = useState(null)
  useEffect(() => {
    layoutRef.current = layout
    effectsRef.current = preview.effects
  })

  async function chooseCustom() {
    const result = await window.phcapture.camera.chooseBackground()
    setPickError(result.ok ? null : result.error.message)
  }

  // Live preview, drawn with the same code as the recording.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!enabled || !canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    let frame = 0
    const draw = () => {
      const gradient = ctx.createLinearGradient(0, 0, PREVIEW.width, PREVIEW.height)
      gradient.addColorStop(0, '#1C2940')
      gradient.addColorStop(1, '#0F172A')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, PREVIEW.width, PREVIEW.height)
      const video = camera.video
      if (video && video.videoWidth > 0) {
        const processed = effectsRef.current?.process(video)
        if (processed) drawWebcam(ctx, processed, processed.width, processed.height, layoutRef.current, PREVIEW.width, PREVIEW.height)
        else drawWebcam(ctx, video, video.videoWidth, video.videoHeight, layoutRef.current, PREVIEW.width, PREVIEW.height)
      } else {
        const { x, y, size } = webcamRect(layoutRef.current, PREVIEW.width, PREVIEW.height)
        ctx.fillStyle = '#26364D'
        ctx.beginPath()
        ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
        ctx.fill()
      }
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [enabled, camera.video])

  function pointerPosition(event) {
    const rect = canvasRef.current.getBoundingClientRect()
    return { x: ((event.clientX - rect.left) / rect.width) * PREVIEW.width, y: ((event.clientY - rect.top) / rect.height) * PREVIEW.height }
  }

  function onPointerDown(event) {
    const p = pointerPosition(event)
    const r = webcamRect(layout, PREVIEW.width, PREVIEW.height)
    if (p.x < r.x || p.x > r.x + r.size || p.y < r.y || p.y > r.y + r.size) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { dx: p.x - r.x, dy: p.y - r.y, size: r.size }
  }
  function onPointerMove(event) {
    if (!dragRef.current) return
    const p = pointerPosition(event)
    const { dx, dy, size } = dragRef.current
    setDragLayout({ ...layout, anchor: 'custom', ...centreFromDrag(p.x - dx, p.y - dy, size, PREVIEW.width, PREVIEW.height) })
  }
  function onPointerUp() {
    if (!dragRef.current) return
    dragRef.current = null
    if (dragLayout) onUpdate({ webcamAnchor: 'custom', webcamX: dragLayout.x, webcamY: dragLayout.y })
    setDragLayout(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Camera size={16} aria-hidden="true" className="text-secondary" />
        <span className="flex-1 text-sm font-medium">Webcam overlay</span>
        <Toggle label="Show webcam in recording" checked={enabled} onChange={(value) => onUpdate({ webcamEnabled: value })} />
      </div>
      {enabled && (
        <div className="ml-7 flex flex-col gap-3">
          {camera.error && <p className="m-0 text-[13px] text-warning">! {camera.error}</p>}
          <select
            aria-label="Camera"
            value={camera.devices.some((d) => d.id === settings.cameraId) ? settings.cameraId : (camera.devices[0]?.id ?? 'default')}
            onChange={(e) => onUpdate({ cameraId: e.target.value })}
            className="h-9 rounded-lg border border-subtle bg-elevated px-3 text-[13px] text-primary"
          >
            {camera.devices.length === 0 && <option value="default">Default camera</option>}
            {camera.devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-3 text-[13px]">
            <span className="flex-1 text-secondary">Show my camera on the screen while recording</span>
            <Toggle
              label="Show my camera on the screen while recording"
              checked={settings.webcamPreview !== false}
              onChange={(value) => onUpdate({ webcamPreview: value })}
            />
          </div>
          <div className="flex flex-wrap items-start gap-5">
            <canvas
              ref={canvasRef}
              width={PREVIEW.width}
              height={PREVIEW.height}
              aria-label="Webcam position preview. Drag the webcam to move it."
              className="w-full max-w-[480px] cursor-grab rounded-[10px] border border-subtle"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            />
            <div className="flex min-w-[220px] flex-1 flex-col gap-3 text-[13px]">
              <div>
                <div className="mb-1.5 text-secondary">Position</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CORNERS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={settings.webcamAnchor === c.id}
                      onClick={() => onUpdate({ webcamAnchor: c.id })}
                      className={`h-8 rounded-md border text-[12px] ${settings.webcamAnchor === c.id ? 'border-accent bg-accent/15 font-medium text-primary' : 'border-subtle text-secondary hover:text-primary'}`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex flex-col gap-1.5 text-secondary">
                Size
                <input
                  type="range"
                  aria-label="Webcam size"
                  min={WEBCAM_SIZE.min * 100}
                  max={WEBCAM_SIZE.max * 100}
                  step={1}
                  value={Math.round(settings.webcamSize * 100)}
                  onChange={(e) => onUpdate({ webcamSize: Number(e.target.value) / 100 })}
                  className="accent-[var(--accent)]"
                />
              </label>
              <SegmentedControl
                label="Webcam shape"
                value={settings.webcamShape}
                onChange={(value) => onUpdate({ webcamShape: value })}
                options={[
                  { value: 'circle', label: 'Circle' },
                  { value: 'rounded', label: 'Rounded' },
                  { value: 'square', label: 'Square' }
                ]}
              />
              <div className="flex items-center gap-3">
                <span className="flex-1 text-secondary">Border</span>
                <Toggle label="Webcam border" checked={settings.webcamBorder} onChange={(value) => onUpdate({ webcamBorder: value })} />
              </div>
              {settings.webcamBorder && (
                <div className="flex gap-1.5" role="group" aria-label="Border colour">
                  {WEBCAM_BORDER_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={COLOR_NAMES[c]}
                      title={COLOR_NAMES[c]}
                      aria-pressed={settings.webcamBorderColor === c}
                      onClick={() => onUpdate({ webcamBorderColor: c })}
                      className={`h-6 w-6 rounded-full border-2 ${settings.webcamBorderColor === c ? 'border-accent' : 'border-subtle'}`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              )}
              <div className="flex items-center gap-3">
                <span className="flex-1 text-secondary">Mirror (also in the recording)</span>
                <Toggle label="Mirror webcam" checked={settings.webcamMirror} onChange={(value) => onUpdate({ webcamMirror: value })} />
              </div>
            </div>
          </div>
          <CameraBackgroundPicker
            value={background}
            picture={picture.url}
            hasCustom={Boolean(settings.customBackground)}
            onChange={(value) => onUpdate({ webcamBackground: value })}
            onChooseCustom={chooseCustom}
            error={pickError ?? preview.error}
          />
        </div>
      )}
    </div>
  )
}
