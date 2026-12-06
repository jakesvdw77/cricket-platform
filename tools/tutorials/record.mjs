// Records each scene of tutorial 01 as a phone-sized clip (clips/sceneN.webm), timed to the audio lengths in durations.json.
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
// Working folder of one tutorial (audio, durations.json, state.json, clips); outside git. See tools/tutorials/README.md.
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', '01-team-manager')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null
const PAD = 1200 // ms of tail after the narration ends
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// A visible tap marker (gold ring) so viewers see where a finger would press.
const tapMarker = () => {
  const dot = document.createElement('div')
  dot.style.cssText = 'position:fixed;z-index:2147483647;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:3px solid #e3b341;background:rgba(227,179,65,.25);pointer-events:none;opacity:0;transition:opacity .15s,transform .25s;transform:scale(.6)'
  const add = () => document.documentElement.appendChild(dot)
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add)
  addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' }, true)
  addEventListener('mousedown', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; dot.style.opacity = '1'; dot.style.transform = 'scale(1)' }, true)
  addEventListener('mouseup', () => { setTimeout(() => { dot.style.opacity = '0'; dot.style.transform = 'scale(.6)' }, 350) }, true)
}

// A pulsing gold outline around a card so the viewer's eye goes to it; optionally steps a highlight down its rows.
const spotlight = async (page, testId) => {
  await page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`)
    if (!el) return
    const style = document.createElement('style')
    style.textContent = '@keyframes tutglow{0%,100%{box-shadow:0 0 0 2px #e3b341,0 0 0 0 rgba(227,179,65,.55)}50%{box-shadow:0 0 0 3px #e3b341,0 0 22px 6px rgba(227,179,65,.55)}}'
    document.head.appendChild(style)
    el.style.animation = 'tutglow 1.4s ease-in-out infinite'
    el.style.borderRadius = '8px'
  }, testId)
}
const stepRows = async (page, rowTestId, gap) => {
  const rows = page.getByTestId(rowTestId)
  const n = await rows.count()
  for (let i = 0; i < n; i++) {
    await rows.nth(i).evaluate((el) => { el.style.background = 'rgba(227,179,65,.18)' })
    await sleep(gap)
    await rows.nth(i).evaluate((el) => { el.style.background = '' })
  }
}

const scenes = {
  1: { card: 'card-title.html' },
  2: { card: 'card-email.html' },
  3: { anon: true, run: async (page, t, mark) => {
    await page.goto(`${SITE}/login`)
    await page.waitForLoadState('networkidle').catch(() => {})
    await sleep(800)
    mark()
    await sleep(Math.max(0, t - 5200))
    await page.mouse.wheel(0, 260)
  } },
  4: { run: async (page, t, mark) => {
    await page.goto(`${SITE}/account/team-manager`)
    await page.getByTestId('team-manager-match-card').first().waitFor()
    await sleep(600)
    mark()
    await sleep(t)
  } },
  5: { run: async (page, t, mark) => {
    await page.goto(`${SITE}/account/team-manager`)
    const card = page.getByTestId('team-manager-match-card').first()
    await card.waitFor()
    await sleep(600)
    mark()
    await sleep(1200)
    await card.click()
    await page.getByTestId('team-manager-match').waitFor()
    await sleep(1500)
    await page.mouse.move(195, 500)
    const end = Date.now() + t - 1200 - 4200 + 1200
    while (Date.now() < end) {
      const box = await page.getByTestId('lineup-card').boundingBox()
      if (box && box.y + box.height < 800) break
      await page.mouse.wheel(0, 22); await sleep(150)
    }
  } },
  6: { run: async (page, t, mark) => {
    await page.goto(`${SITE}/account/team-manager`)
    await page.getByTestId('team-manager-match-card').first().click()
    await page.getByTestId('bowling-plan-card').waitFor()
    await page.getByTestId('bowling-plan-card').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await page.evaluate(() => window.scrollBy(0, -120))
    await sleep(700)
    mark()
    await spotlight(page, 'bowling-plan-card')
    await sleep(1200)
    await stepRows(page, 'bowling-plan-row', Math.max(300, Math.round((t - 2800) / 6)))
    await sleep(500)
  } },
  7: { run: async (page, t, mark) => {
    await page.goto(`${SITE}/account/team-manager`)
    await page.getByTestId('team-manager-match-card').first().click()
    await page.getByTestId('team-manager-notes').waitFor()
    await page.getByTestId('team-manager-notes').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await sleep(700)
    mark()
    await spotlight(page, 'team-manager-notes')
    await sleep(t)
  } },
  8: { run: async (page, t, mark) => {
    await page.goto(`${SITE}/account/team-manager`)
    await page.getByTestId('team-manager-match-card').first().click()
    await page.getByTestId('team-manager-match').waitFor()
    const call = page.getByTestId('call-button').first()
    await call.scrollIntoViewIfNeeded()
    await sleep(600)
    mark()
    await sleep(1500)
    await call.click()
    await sleep(Math.max(1500, t - 4200))
    await page.getByRole('button', { name: 'Close' }).click()
  } },
  9: { run: async (page, t, mark) => {
    await page.goto(`${SITE}/account/team-manager`)
    await page.getByTestId('team-manager-match-card').first().click()
    await page.getByTestId('team-manager-match').waitFor()
    await sleep(600)
    mark()
    await sleep(1200)
    await page.getByRole('button', { name: 'Show Team' }).click()
    await page.getByTestId('show-team').waitFor()
    await sleep(Math.max(1500, t - 4500))
    await page.getByTestId('show-team-back').click()
  } },
  10: { run: async (page, t, mark) => {
    await page.goto(`${SITE}/account/team-manager`)
    await page.getByTestId('team-manager-match-card').first().click()
    await page.getByTestId('team-manager-match').waitFor()
    await sleep(800)
    mark()
    await sleep(1200)
    await page.getByRole('button', { name: 'Print Team Sheet' }).click()
    await page.getByTestId('team-manager-sheet-ready').waitFor()
    await sleep(Math.max(1500, t - 2400))
  } },
  11: { run: async (page, t, mark) => {
    await page.goto(`${SITE}/account/team-manager`)
    await page.getByTestId('team-manager-match-card').first().click()
    await page.getByTestId('team-manager-match').waitFor()
    await page.getByRole('button', { name: 'Print Team Sheet' }).click()
    await page.getByTestId('team-manager-sheet-ready').waitFor()
    await sleep(900)
    mark()
    const fill = page.getByRole('checkbox', { name: 'Fill Batting Order' })
    await sleep(Math.round(t * 0.30))
    await fill.click()
    await sleep(Math.round(t * 0.45))
    await fill.click()
    await sleep(500)
  } },
  12: { card: 'card-closing.html' },
}

fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
const browser = await chromium.launch({ headless: true })
for (const [id, scene] of Object.entries(scenes)) {
  if (only && !only.includes(Number(id))) continue
  const target = Math.round(durations[id] * 1000) + PAD
  const dir = path.join(here, 'raw', String(id))
  fs.rmSync(dir, { recursive: true, force: true })
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: false,
    storageState: scene.anon || scene.card ? undefined : path.join(here, 'state.json'),
    recordVideo: { dir, size: { width: 390, height: 844 } },
  })
  await context.addInitScript(tapMarker)
  const page = await context.newPage()
  const started = Date.now()
  if (scene.card) {
    await page.goto(pathToFileURL(path.join(tools, 'cards', scene.card)).href)
    await sleep(500)
    fs.writeFileSync(path.join(here, 'clips', `scene${id}.json`), JSON.stringify({ start: 0.5 }))
    await sleep(target)
  } else {
    let markAt = null
    await scene.run(page, target, () => { markAt = Date.now() - started })
    // Keep recording until the narration plus tail fits after the mark (the clip is trimmed afterwards, so a longer hold is harmless).
    const left = (markAt ?? 0) + target + 2500 - (Date.now() - started)
    if (left > 0) await sleep(left)
    fs.writeFileSync(path.join(here, 'clips', `scene${id}.json`), JSON.stringify({ start: (markAt ?? 0) / 1000 }))
  }
  const video = page.video()
  await context.close()
  const file = await video.path()
  fs.copyFileSync(file, path.join(here, 'clips', `scene${id}.webm`))
  console.log(`scene ${id}: target ${target} ms, took ${Date.now() - started} ms`)
}
await browser.close()
