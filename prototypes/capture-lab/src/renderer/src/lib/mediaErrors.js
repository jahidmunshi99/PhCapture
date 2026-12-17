// Turns getUserMedia/getDisplayMedia errors into plain-language explanations.

export function describeMediaError(error, { device = 'device', platform } = {}) {
  const name = error?.name ?? 'Error'
  const mac = platform === 'darwin'
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return mac
        ? `Permission for the ${device} was refused. Open System Settings › Privacy & Security, allow PhCapture Capture Lab, then quit and reopen the app.`
        : `Permission for the ${device} was refused. Check Windows Settings › Privacy & security for the ${device}.`
    case 'NotFoundError':
    case 'OverconstrainedError':
      return `No usable ${device} was found. Check that it is connected and not disabled.`
    case 'NotReadableError':
    case 'AbortError':
      return `The ${device} is busy or failed to start. Close other apps that may be using it and try again.`
    default:
      return `${name}: ${error?.message || 'The capture could not start.'}`
  }
}

export async function listDevices(kind) {
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices
    .filter((device) => device.kind === kind)
    .map((device, index) => ({
      value: device.deviceId,
      label: device.label || `${kind === 'audioinput' ? 'Microphone' : 'Camera'} ${index + 1}`
    }))
}
