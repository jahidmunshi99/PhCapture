import { layoutFromSettings } from '@shared/webcam.js'

// The start request for a recording, from the saved choices in settings.
export function recordingRequest(settings, source, support) {
  return {
    source,
    preset: settings.recordingPreset,
    startDelay: settings.recordStartDelay ?? 0,
    microphone: settings.recordMicrophone ? { deviceId: settings.microphoneId } : null,
    systemAudio: Boolean(settings.recordSystemAudio && support?.systemAudio?.available),
    webcam: settings.webcamEnabled
      ? {
          deviceId: settings.cameraId,
          layout: layoutFromSettings(settings),
          background: settings.webcamBackground ?? 'none',
          preview: settings.webcamPreview !== false
        }
      : null,
    annotations: Boolean(settings.recordAnnotations)
  }
}
