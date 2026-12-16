// Records a MediaStream for a fixed time with MediaRecorder.

const VIDEO_TYPES = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
const AUDIO_TYPES = ['audio/webm;codecs=opus', 'audio/webm']

export function pickMimeType(kind, isSupported = (type) => MediaRecorder.isTypeSupported(type)) {
  const candidates = kind === 'audio' ? AUDIO_TYPES : VIDEO_TYPES
  return candidates.find((type) => isSupported(type)) ?? ''
}

export function recordFor(stream, durationMs, { kind = 'video', onTick } = {}) {
  return new Promise((resolve, reject) => {
    const mimeType = pickMimeType(kind)
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    const chunks = []
    const started = performance.now()
    let timer = 0

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data)
    }
    recorder.onerror = (event) => {
      clearInterval(timer)
      reject(event.error ?? new Error('Recorder error'))
    }
    recorder.onstop = () => {
      clearInterval(timer)
      resolve({
        blob: new Blob(chunks, { type: recorder.mimeType || mimeType }),
        mimeType: recorder.mimeType || mimeType,
        elapsedMs: Math.round(performance.now() - started)
      })
    }

    recorder.start(1000)
    timer = setInterval(() => {
      const elapsed = performance.now() - started
      onTick?.(Math.min(elapsed, durationMs))
      if (elapsed >= durationMs && recorder.state === 'recording') recorder.stop()
    }, 200)
  })
}

export async function blobToBytes(blob) {
  return new Uint8Array(await blob.arrayBuffer())
}

export function stopStream(stream) {
  stream?.getTracks().forEach((track) => track.stop())
}
