// Tutorial 02 (a club manager assigns a team manager and a scorer): ONE continuous desktop take (1280 x 720) cut into scenes afterwards,
// because scenes 4 to 7 are a single flow inside one dialog. Scene i runs for its narration plus a pause (durations.json), actions are
// scheduled with at(ms) from the scene start, and clips/sceneN.webm is the whole take with a per-scene start offset (assemble.py trims).
// Before each take: rerun the demo seed (the assignments below are real rows), then `DESKTOP=1 LANDING=/manage node login-capture.mjs`.
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', '02-club-manager')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const PAD = 1200
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const tapMarker = () => {
  const dot = document.createElement('div')
  dot.style.cssText = 'position:fixed;z-index:2147483647;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:3px solid #e3b341;background:rgba(227,179,65,.25);pointer-events:none;opacity:0;transition:opacity .15s,transform .25s;transform:scale(.6)'
  const add = () => document.documentElement.appendChild(dot)
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add)
  addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' }, true)
  addEventListener('mousedown', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; dot.style.opacity = '1'; dot.style.transform = 'scale(1)' }, true)
  addEventListener('mouseup', () => { setTimeout(() => { dot.style.opacity = '0'; dot.style.transform = 'scale(.6)' }, 350) }, true)
}
// A pulsing gold outline so the viewer's eye goes where the narration is.
const spotlight = async (locator) => {
  await locator.evaluate((el) => {
    if (!document.getElementById('tutglow')) {
      const style = document.createElement('style'); style.id = 'tutglow'
      style.textContent = '@keyframes tutglow{0%,100%{box-shadow:0 0 0 2px #e3b341,0 0 0 0 rgba(227,179,65,.55)}50%{box-shadow:0 0 0 3px #e3b341,0 0 22px 6px rgba(227,179,65,.55)}}'
      document.head.appendChild(style)
    }
    el.style.animation = 'tutglow 1.4s ease-in-out infinite'; el.style.borderRadius = '8px'
  }, null, { timeout: 4000 }).catch(() => {})
}

const browser = await chromium.launch({ headless: true })
fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
// Title and closing cards are recorded in their own page (a card page must not sit in front of the app in the main take).
async function recordCard(i, file) {
  const cdir = path.join(here, `raw-card-${i}`); fs.rmSync(cdir, { recursive: true, force: true })
  const cctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: cdir, size: { width: 1280, height: 720 } } })
  const cpage = await cctx.newPage()
  await cpage.goto(pathToFileURL(path.join(tools, 'cards', file)).href)
  await sleep(500)
  await sleep(Math.round(durations[i] * 1000) + PAD)
  const v = cpage.video(); await cctx.close()
  fs.copyFileSync(await v.path(), path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: 0.5 }))
  console.log(`card scene ${i} recorded`)
}
await recordCard(1, 'card-title-02.html')
const dir = path.join(here, 'raw-take'); fs.rmSync(dir, { recursive: true, force: true })
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 }, storageState: path.join(here, 'state.json'),
  recordVideo: { dir, size: { width: 1280, height: 720 } },
})
await context.addInitScript(tapMarker)
const page = await context.newPage()
const started = Date.now()
const starts = {}
const T = (i) => Math.round(durations[i] * 1000) + PAD
async function scene(i, run) {
  let t0 = Date.now(); starts[i] = (t0 - started) / 1000
  const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w) }
  // mark(): the scene really starts now (used after a full page load, so no blank frames are shown).
  const mark = () => { t0 = Date.now(); starts[i] = (t0 - started) / 1000 }
  try { await run(at, T(i), mark) } catch (e) { console.log(`scene ${i} action failed: ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('record-02')) ?? '').trim()}`) }
  const rest = t0 + T(i) - Date.now()
  if (rest > 0) await sleep(rest)
  console.log(`scene ${i}: ${(Date.now() - t0)} ms (target ${T(i)})`)
}
const dlg = () => page.getByRole('dialog')
const northsideAssign = () => page.getByRole('button', { name: /Assign on the day manager for .*Northside/ })


await scene(2, async (at, t, mark) => {
  await page.goto(`${SITE}/manage/fixtures/matches`)
  await page.getByRole('row').filter({ hasText: 'Northside' }).first().waitFor({ timeout: 20000 })
  await sleep(500)
  mark()
  await at(2500)
  await spotlight(page.getByRole('columnheader', { name: /team manager/i }).first())
})

await scene(3, async (at, t) => {
  await at(600)
  await page.getByRole('button', { name: 'Cards' }).click()
  await page.getByRole('button', { name: /Assign scorer for .*Northside/ }).waitFor()
  await at(2200)
  await northsideAssign().hover()
  await at(5200)
  // the narration moves on to the other places you can assign from: show the team page
  await page.getByRole('link', { name: 'Teams', exact: true }).click()
  await page.waitForURL(/\/manage\/teams(\?|$)/)
  await page.locator('a[href*="/teams/"]').filter({ hasText: 'First XI' }).first().click()
  await page.getByRole('button', { name: /Manage Team/ }).waitFor()
  await at(t - 2600)
  await page.getByRole('button', { name: /Manage Team/ }).click()
})

await scene(4, async (at) => {
  await at(900)
  await page.getByRole('menuitem', { name: /Assign Team Manager/ }).click()
  await dlg().waitFor()
  await at(3000)
  await dlg().getByRole('button', { name: 'This Match Only' }).click()
  await at(6000)
  await dlg().getByLabel('Match', { exact: true }).click()
  await page.getByRole('option', { name: /Northside/ }).click()
})

await scene(5, async (at) => {
  await at(800)
  const picker = dlg().getByLabel(/Find A Club Manager/)
  await picker.click()
  await at(4200)
  await picker.pressSequentially('demo', { delay: 140 })
  await at(7300)
  await page.getByRole('option', { name: /Demo Manager/ }).first().click()
  await at(9200)
  await spotlight(dlg().getByLabel('Email'))
})

await scene(6, async (at) => {
  await spotlight(dlg().getByText('Notes For The Team Manager'))
  await at(2200)
  await dlg().getByRole('button', { name: 'Add Bullet' }).click()
  await at(3600)
  const note = dlg().getByRole('combobox', { name: 'Note 1' })
  await note.click()
  await at(6800)
  await page.getByRole('option', { name: /ground by 08:15/ }).first().click()
})

await scene(7, async (at) => {
  await at(500)
  await spotlight(dlg().getByText(/Access ends/))
  await at(5200)
  await dlg().getByRole('button', { name: /Assign On The Day Manager/ }).click()
  await dlg().getByRole('status').waitFor({ timeout: 20000 }).catch(() => {})
  await at(8800)
  await dlg().getByRole('button', { name: /Close/ }).first().click().catch(() => {})
  await page.getByRole('link', { name: 'Matches', exact: true }).click()
  await page.getByRole('button', { name: 'Cards' }).click().catch(() => {})
  // show the Northside card with its new Team Manager line
  const north = page.getByRole('button', { name: /Assign scorer for .*Northside/ })
  await north.waitFor({ timeout: 20000 })
  await north.scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollBy(0, -140))
  await spotlight(page.getByRole('button', { name: /Assign scorer for .*Northside/ }).locator('xpath=ancestor::*[contains(@class,"MuiCard-root")][1]'))
})

await scene(8, async (at) => {
  await at(900)
  await page.getByRole('button', { name: /Assign scorer for .*Northside/ }).click()
  await dlg().waitFor()
  await at(3500)
  await spotlight(dlg().getByText(/contact/i).first())
  await at(7500)
  const picker = dlg().getByLabel(/Find A Club Manager/)
  await picker.click()
  await picker.pressSequentially('casey', { delay: 140 })
  await at(11200)
  await page.getByRole('option', { name: /Casey Fielding/ }).first().click()
  await at(12800)
  await dlg().getByRole('button', { name: /^Assign Scorer$/ }).click()
})

await scene(9, async (at) => {
  await at(600)
  await spotlight(dlg().getByTestId('already-assigned').or(dlg().getByText('Already Assigned')).first())
  await at(3500)
  await dlg().getByRole('button', { name: /Actions for Casey Fielding/ }).click()
  await at(6000)
  await page.getByRole('menuitem', { name: /Remove/ }).click()
  await at(9500)
  await page.getByRole('dialog').last().getByRole('button', { name: 'Cancel' }).click().catch(() => {})
})

await scene(10, async (at) => {
  await page.keyboard.press('Escape').catch(() => {})
  await dlg().getByRole('button', { name: /Done|Close|Cancel/ }).first().click({ timeout: 3000 }).catch(() => {})
  await page.getByRole('link', { name: 'Club profile', exact: true }).click()
  const hub = page.getByTestId('hub-settings-card')
  await hub.waitFor({ timeout: 20000 })
  await hub.scrollIntoViewIfNeeded()
  await at(1500)
  await spotlight(hub)
})


const video = page.video()
await context.close()
const file = await video.path()
fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
await recordCard(11, 'card-closing-02.html')
for (const i of Object.keys(starts)) {
  fs.copyFileSync(file, path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: starts[i] }))
}
await browser.close()
console.log('take saved:', Object.keys(starts).length, 'scenes')
