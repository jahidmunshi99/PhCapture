// Builds the app icons in build/ from assets/brand/phcapture-icon.svg.
// Run after changing the logo: node scripts/brand-icons.mjs
// - build/icon.png      1024 px, full tile (Linux, and the source for other uses)
// - build/icon-mac.png  1024 px, tile inset to Apple's icon grid (824 px with margin)
// - build/icon.ico      Windows icon, PNG entries 16 to 256 px
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const root = new URL('..', import.meta.url)
const svg = await readFile(new URL('assets/brand/phcapture-icon.svg', root), 'utf8')

// CHROMIUM_PATH: use an already installed Chromium instead of Playwright's own.
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const page = await browser.newPage()

async function render(size, inset = 0) {
  const tile = size - inset * 2
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<html style="background:transparent"><body style="margin:0;background:transparent">
      <div style="position:absolute;left:${inset}px;top:${inset}px;width:${tile}px;height:${tile}px;${
        inset ? `filter:drop-shadow(0 ${Math.round(size * 0.01)}px ${Math.round(size * 0.012)}px rgba(0,0,0,.3))` : ''
      }">${svg.replace('width="1024" height="1024"', 'width="100%" height="100%"')}</div></body></html>`
  )
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
}

function ico(images) {
  // ICO container with PNG-compressed entries (supported since Windows Vista).
  const header = Buffer.alloc(6 + images.length * 16)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach(({ size, png }, i) => {
    const e = 6 + i * 16
    header.writeUInt8(size >= 256 ? 0 : size, e)
    header.writeUInt8(size >= 256 ? 0 : size, e + 1)
    header.writeUInt16LE(1, e + 4)
    header.writeUInt16LE(32, e + 6)
    header.writeUInt32LE(png.length, e + 8)
    header.writeUInt32LE(offset, e + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...images.map((image) => image.png)])
}

await writeFile(new URL('build/icon.png', root), await render(1024))
await writeFile(new URL('build/icon-mac.png', root), await render(1024, 100))
const sizes = [16, 24, 32, 48, 64, 128, 256]
const entries = []
for (const size of sizes) entries.push({ size, png: await render(size) })
await writeFile(new URL('build/icon.ico', root), ico(entries))
await browser.close()
console.log('Wrote build/icon.png, build/icon-mac.png, build/icon.ico')
