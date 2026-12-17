import { ImageSegmenter } from '@mediapipe/tasks-vision'
import { cameraSquare } from '@shared/webcam.js'
import { BACKGROUND_BLURS, drawCover, isBlur, needsSegmentation, paintBuiltIn } from '@shared/cameraBackground.js'

// Camera background effects (CAM-09). A small on-device model finds the person
// in each camera frame; everything else is replaced by a blur, a built-in
// background or the user's picture. Runs entirely on this computer: the model
// and its runtime are local files and nothing is sent anywhere.

const ASSETS = 'phcapture-asset://segmentation'
const MASK_SIDE = 256 // the model's input size
const MAX_SIDE = 720 // the processed camera square, enough for the largest overlay
const SEGMENT_INTERVAL_MS = 33 // at most about 30 masks a second
const MASK_SMOOTHING = 0.35 // share of the previous mask kept, against flicker

let segmenterPromise = null

export class EffectsUnavailableError extends Error {}

// The model runtime draws camera frames through WebGL, even on the CPU path.
// Computers without working graphics acceleration cannot use the effect.
function hasWebGL() {
  const probe = document.createElement('canvas')
  return Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'))
}

// One segmenter per page, created on first use.
export function loadSegmenter() {
  if (!segmenterPromise && !hasWebGL()) {
    return Promise.reject(new EffectsUnavailableError('The background effect needs graphics acceleration, which is not available on this computer.'))
  }
  segmenterPromise ??= ImageSegmenter.createFromOptions(
    { wasmLoaderPath: `${ASSETS}/vision_wasm_internal.js`, wasmBinaryPath: `${ASSETS}/vision_wasm_internal.wasm` },
    {
      baseOptions: { modelAssetPath: `${ASSETS}/selfie_segmenter.tflite`, delegate: 'CPU' },
      runningMode: 'VIDEO',
      outputConfidenceMasks: true,
      outputCategoryMask: false
    }
  ).catch((error) => {
    segmenterPromise = null
    throw error
  })
  return segmenterPromise
}

function canvas(width, height) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}

// Creates a processor for one camera. process(video) returns a square canvas
// with the effect applied, or null while the model is still loading (callers
// then draw the plain camera).
export function createCameraEffects({ background, image = null, onError = () => {} }) {
  let current = background
  let picture = image
  let segmenter = null
  let failed = false
  let lastSegment = -Infinity
  let lastTimestamp = 0
  let side = 0
  let backgroundCache = null
  let backgroundKey = ''
  let previous = null

  const small = canvas(MASK_SIDE, MASK_SIDE)
  const smallCtx = small.getContext('2d', { willReadFrequently: true })
  const mask = canvas(MASK_SIDE, MASK_SIDE)
  const maskCtx = mask.getContext('2d')
  const maskData = maskCtx.createImageData(MASK_SIDE, MASK_SIDE)
  let person = null
  let output = null

  const ready = needsSegmentation(background)
    ? loadSegmenter().then(
        (loaded) => {
          segmenter = loaded
        },
        (error) => {
          // Reported through ready; onError is for failures while running.
          failed = true
          throw error
        }
      )
    : Promise.resolve()

  function ensureSize(frameSide) {
    const next = Math.min(MAX_SIDE, frameSide)
    if (next === side) return
    side = next
    person = canvas(side, side)
    output = canvas(side, side)
    backgroundKey = ''
  }

  // Built-in backgrounds and pictures are painted once per size and reused.
  function staticBackground() {
    const key = `${current}:${side}:${picture ? 1 : 0}`
    if (key !== backgroundKey) {
      backgroundCache = canvas(side, side)
      const ctx = backgroundCache.getContext('2d')
      if (current === 'custom' && picture) drawCover(ctx, picture, side, side)
      else if (!paintBuiltIn(ctx, current, side, side)) paintBuiltIn(ctx, 'midnight', side, side)
      backgroundKey = key
    }
    return backgroundCache
  }

  function updateMask(video, crop) {
    const now = performance.now()
    if (now - lastSegment < SEGMENT_INTERVAL_MS) return
    lastSegment = now
    // Timestamps must always increase, even if two calls land in the same millisecond.
    lastTimestamp = Math.max(lastTimestamp + 1, Math.round(now))
    smallCtx.drawImage(video, crop.x, crop.y, crop.side, crop.side, 0, 0, MASK_SIDE, MASK_SIDE)
    const result = segmenter.segmentForVideo(small, lastTimestamp)
    try {
      const confidence = result.confidenceMasks?.[0]?.getAsFloat32Array()
      if (!confidence) return
      previous ??= new Float32Array(confidence.length)
      const data = maskData.data
      for (let i = 0; i < confidence.length; i += 1) {
        const value = confidence[i] * (1 - MASK_SMOOTHING) + previous[i] * MASK_SMOOTHING
        previous[i] = value
        data[i * 4 + 3] = Math.round(value * 255)
      }
      maskCtx.putImageData(maskData, 0, 0)
    } finally {
      result.confidenceMasks?.forEach((m) => m.close())
      result.close?.()
    }
  }

  function process(video) {
    if (!needsSegmentation(current) || failed || !segmenter || !video?.videoWidth) return null
    const crop = cameraSquare(video.videoWidth, video.videoHeight)
    ensureSize(crop.side)
    try {
      updateMask(video, crop)
    } catch (error) {
      failed = true
      onError(error)
      return null
    }

    // The person: the camera with the mask as its alpha, edges slightly softened.
    const p = person.getContext('2d')
    p.globalCompositeOperation = 'source-over'
    p.clearRect(0, 0, side, side)
    p.drawImage(video, crop.x, crop.y, crop.side, crop.side, 0, 0, side, side)
    p.globalCompositeOperation = 'destination-in'
    p.filter = `blur(${Math.max(1, Math.round(side / 240))}px)`
    p.drawImage(mask, 0, 0, side, side)
    p.filter = 'none'
    p.globalCompositeOperation = 'source-over'

    const o = output.getContext('2d')
    o.clearRect(0, 0, side, side)
    if (isBlur(current)) {
      const radius = Math.round(side * BACKGROUND_BLURS[current])
      o.filter = `blur(${radius}px)`
      // Drawn a little larger so the blur does not darken the edges.
      o.drawImage(video, crop.x, crop.y, crop.side, crop.side, -radius, -radius, side + radius * 2, side + radius * 2)
      o.filter = 'none'
    } else {
      o.drawImage(staticBackground(), 0, 0)
    }
    o.drawImage(person, 0, 0)
    return output
  }

  return {
    ready,
    process,
    get failed() {
      return failed
    }
  }
}

// Decodes the user's background picture from the bytes the main process sends.
export async function decodePicture(file) {
  if (!file?.bytes) return null
  return createImageBitmap(new Blob([file.bytes], { type: file.mime }))
}
