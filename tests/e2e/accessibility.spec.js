import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'

// Automated accessibility check (Phase 5 accessibility pass): every main page
// in both themes, with the webcam setup open, against WCAG 2.1 A and AA rules.
// Automated rules catch only part of the problems; keyboard and screen-reader
// checks are listed in docs/phase-5/beta.md.

const require = createRequire(import.meta.url)
// axe-core runs inside the page (Electron cannot open the extra page AxeBuilder needs).
const axeSource = require('axe-core').source
const appDir = join(import.meta.dirname, '../..')
let userData

test.beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'phcapture-a11y-'))
})
test.afterEach(async () => {
  await rm(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
})

for (const theme of ['dark', 'light']) {
  test(`main pages pass automated accessibility rules (${theme})`, async () => {
    await writeFile(join(userData, 'settings.json'), JSON.stringify({ version: 8, showToolbar: false, theme, webcamEnabled: true }))
    const args = [appDir]
    if (process.platform === 'linux') args.push('--no-sandbox')
    const app = await electron.launch({ executablePath: require('electron'), args, env: { ...process.env, PHCAPTURE_USER_DATA: userData, ELECTRON_RENDERER_URL: '' } })
    const page = await app.firstWindow()
    await page.getByRole('heading', { name: 'Home' }).waitFor()

    const problems = []
    const check = async (name) => {
      // The saved theme is applied just after launch and colours change with a short
      // transition; axe must read the final colours, not ones from mid-transition.
      await page.locator(`html[data-theme="${theme}"]`).waitFor({ state: 'attached' })
      await page.waitForFunction(() => document.getAnimations().length === 0)
      const result = await page.evaluate(async (source) => {
        if (!window.axe) (0, eval)(source)
        const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })
        return { violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => ({ target: n.target })) })) }
      }, axeSource)
      for (const v of result.violations) problems.push(`${name}: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)
    }
    await check('Home')
    for (const name of ['Capture', 'Recordings', 'Settings']) {
      await page.getByRole('button', { name: new RegExp(`^${name}`) }).first().click()
      await page.getByRole('heading', { name, level: 1 }).waitFor()
      await check(name)
    }
    expect(problems, problems.join('\n')).toEqual([])
    await app.close()
  })
}
