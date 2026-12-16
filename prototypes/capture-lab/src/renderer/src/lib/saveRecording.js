import { blobToBytes } from './recorder.js'

export async function saveRecording(testId, blob) {
  const result = await window.lab.saveFile(testId, 'webm', await blobToBytes(blob))
  if (!result.ok) throw new Error(result.error.message)
  return result.data
}
