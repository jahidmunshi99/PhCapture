import { app, protocol } from 'electron'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// A read-only scheme for the few local files the camera background effect
// needs (the segmentation runtime and model). Pages load them with fetch and a
// script tag, which Chromium does not allow for file:// URLs. Only the files
// listed here can be read; nothing else on disk is reachable.
export const ASSET_SCHEME = 'phcapture-asset'

const FILES = {
  'segmentation/vision_wasm_internal.js': { type: 'text/javascript', from: 'wasm' },
  'segmentation/vision_wasm_internal.wasm': { type: 'application/wasm', from: 'wasm' },
  'segmentation/selfie_segmenter.tflite': { type: 'application/octet-stream', from: 'model' }
}

// Installed builds keep the files in resources/segmentation (see electron-builder.yml).
// Development builds read them from the source tree.
function locate(name, from) {
  const file = name.split('/').pop()
  if (app.isPackaged) return join(process.resourcesPath, 'segmentation', file)
  const root = app.getAppPath()
  return from === 'wasm' ? join(root, 'node_modules/@mediapipe/tasks-vision/wasm', file) : join(root, 'assets/segmentation', file)
}

// Must run before the app is ready.
export function registerAssetScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: ASSET_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
  ])
}

export function assetForUrl(url) {
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== `${ASSET_SCHEME}:`) return null
  const key = `${parsed.hostname}${parsed.pathname}`
  return Object.hasOwn(FILES, key) ? { key, ...FILES[key] } : null
}

export function handleAssetScheme(targetSession) {
  targetSession.protocol.handle(ASSET_SCHEME, async (request) => {
    const asset = request.method === 'GET' ? assetForUrl(request.url) : null
    if (!asset) return new Response('Not found', { status: 404 })
    try {
      const body = await readFile(locate(asset.key, asset.from))
      return new Response(body, {
        headers: { 'Content-Type': asset.type, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache' }
      })
    } catch (error) {
      console.warn(`[assets] ${asset.key} is missing:`, error.message)
      return new Response('Not found', { status: 404 })
    }
  })
}
