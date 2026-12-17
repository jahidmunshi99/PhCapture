// MediaRecorder formats in order of preference. VP9 keeps text sharp at a
// moderate bitrate; VP8 is the fallback. The MP4 step re-encodes to H.264.
const WITH_AUDIO = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
const VIDEO_ONLY = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']

export function pickRecorderMimeType(hasAudio, isSupported) {
  return (hasAudio ? WITH_AUDIO : VIDEO_ONLY).find((type) => isSupported(type)) ?? ''
}

// Constraints that switch off voice processing. It is meant for calls and
// would damage music and video sound (feasibility report §2.3).
export const RAW_AUDIO = Object.freeze({ echoCancellation: false, noiseSuppression: false, autoGainControl: false })
