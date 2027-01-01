// C01 Find your way around (docs/tutorials/plans/C01-find-your-way-around.md), recorded once per screen size (spec 173 rule 4b):
//   desktop: TUTORIAL_DIR=.../C01-find-your-way-around       SIZE=desktop node record-c01.mjs
//   phone:   TUTORIAL_DIR=.../C01-find-your-way-around-phone SIZE=phone   node record-c01.mjs
// TUTORIAL_DIR holds the audio (durations.json) and state.json. Sign in first, into the same folder:
//   DESKTOP=1 LANDING=/manage node login-capture.mjs   (leave DESKTOP out for the phone)
// Record from a built app rather than the dev server, which shows seconds of blank screen while it loads:
//   VITE_KEYCLOAK_URL=http://auth.localhost:8180 npx vite build --outDir /tmp/c01-app && npx vite preview --outDir /tmp/c01-app --port 5173
// Each scene is its own clip, so one can be redone alone: node record-c01.mjs 4,5
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR
const size = process.env.SIZE
if (!here || !['desktop', 'phone'].includes(size)) throw new Error('Set TUTORIAL_DIR, and SIZE=desktop or SIZE=phone')
const phone = size === 'phone'
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const statePath = path.join(here, 'state.json')
const SITE = process.env.SITE ?? 'http://demo.localhost:5173'
const PAD = 1200
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 720 }

const tapMarker = () => {
  const dot = document.createElement('div')
  dot.style.cssText = 'position:fixed;z-index:2147483647;width:32px;height:32px;margin:-16px 0 0 -16px;border-radius:50%;border:3px solid #e3b341;background:rgba(227,179,65,.25);pointer-events:none;opacity:0;transition:opacity .15s,transform .25s;transform:scale(.6)'
  const add = () => document.documentElement.appendChild(dot)
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add)
  addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' }, true)
  addEventListener('mousedown', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; dot.style.opacity = '1'; dot.style.transform = 'scale(1)' }, true)
  addEventListener('mouseup', () => { setTimeout(() => { dot.style.opacity = '0'; dot.style.transform = 'scale(.6)' }, 350) }, true)
}

// No real email address on camera (docs/standards/tutorials.md rule 3): the demo login's address is swapped for a made-up one.
const hideRealEmail = () => {
  const swap = () => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (/@(?!example\.)[\w.-]+\.\w+/.test(node.nodeValue)) node.nodeValue = 'casey.fielding@example.com'
    }
  }
  addEventListener('DOMContentLoaded', () => { new MutationObserver(swap).observe(document.body, { childList: true, subtree: true, characterData: true }); swap() })
}

// A gold outline around what the narration is naming, for a moment.
const point = async (locator, ms) => {
  const el = locator.first()
  await el.scrollIntoViewIfNeeded({ timeout: 4000 })
  await el.evaluate((node) => { node.style.outline = '3px solid #e3b341'; node.style.outlineOffset = '3px'; node.style.borderRadius = '8px' })
  await sleep(ms)
  await el.evaluate((node) => { node.style.outline = ''; node.style.outlineOffset = '' }).catch(() => {})
}

const overview = async (page) => {
  await page.goto(`${SITE}/manage`)
  await page.getByText('Upcoming matches').first().waitFor({ timeout: 20000 })
  await sleep(600)
}
const menuGroup = (root, name) => root.getByText(name, { exact: true })

// at(f) waits until the fraction f of the scene has passed, so the actions follow the narration whatever its length.
const scenes = {
  1: { card: 'card-title-c01.html' },
  2: { anon: true, run: async (page, { at, mark, context }) => {
    await page.goto(`${SITE}/login`)
    await page.waitForLoadState('networkidle').catch(() => {})
    await sleep(600)
    mark()
    await at(0.4)
    // The password is never typed on camera: the saved session is added and the Overview opens.
    await context.addCookies(JSON.parse(fs.readFileSync(statePath, 'utf8')).cookies)
    await page.goto(`${SITE}/manage`)
    await page.getByText('Upcoming matches').first().waitFor({ timeout: 20000 })
  } },
  3: { run: async (page, { at, mark }) => {
    await overview(page)
    mark()
    await at(0.1)
    // Wide screens have an Actions button; a phone has a round + button (labelled Quick actions).
    await page.getByRole('button', { name: phone ? 'Quick actions' : /Actions/ }).click()
    await at(0.33)
    await page.keyboard.press('Escape')
    await sleep(300)
    await page.evaluate(() => document.activeElement?.blur())
    for (const [from, label] of [[0.38, /Match(es)? This Week|^Matches$/], [0.44, /Teams? Not Announced|^Unannounced$/], [0.5, /Poll Answers? Awaited|^Answers$/], [0.56, /Active Players?|^Players$/]]) {
      await at(from)
      await point(page.getByRole('main').getByText(label), 900)
    }
    for (const [from, title] of [[0.72, 'Upcoming matches'], [0.79, 'Needs an answer'], [0.86, 'Recent results'], [0.92, 'Waiting for approval']]) {
      await at(from)
      await point(page.getByRole('main').getByText(title, { exact: true }), 900)
    }
  } },
  4: { run: async (page, { at, mark }) => {
    await overview(page)
    mark()
    let root = page.getByRole('navigation', { name: 'Manager', exact: true })
    if (phone) {
      await at(0.05)
      await point(page.getByRole('navigation', { name: 'Manager tabs' }), 2500)
      await at(0.25)
      await page.getByRole('navigation', { name: 'Manager tabs' }).getByRole('button', { name: /Menu/ }).click()
      root = page.locator('.MuiDrawer-root, [role="dialog"]').last()
      await menuGroup(root, 'Schedule').waitFor()
      await sleep(300)
      await page.evaluate(() => document.activeElement?.blur()) // no focus ring on Overview that looks like a highlight
    }
    for (const [from, name] of [[0.3, 'Schedule'], [0.48, 'People'], [0.6, 'Club'], [0.74, 'Help']]) {
      await at(from)
      await point(menuGroup(root, name), 1500)
    }
  } },
  5: { run: async (page, { at, mark }) => {
    await overview(page)
    mark()
    await at(0.08)
    const bell = page.getByRole('button', { name: 'Notifications' }).or(page.getByRole('link', { name: 'Notifications' }))
    await point(bell, 2500)
    await at(0.38)
    await page.getByRole('button', { name: 'Account menu' }).click()
  } },
  6: { run: async (page, { at, mark }) => {
    await overview(page)
    mark()
    await at(0.15)
    if (phone) await page.getByRole('navigation', { name: 'Manager tabs' }).getByRole('button', { name: /Menu/ }).click()
    if (phone) { await sleep(300); await page.evaluate(() => document.activeElement?.blur()) }
    await at(0.35)
    await page.getByRole('link', { name: 'Tutorials', exact: true }).first().click()
    await page.getByTestId('tutorials-for-you').waitFor()
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.mouse.move(viewport.width / 2, viewport.height - 20)
    await at(0.65)
    await point(page.getByText('For You', { exact: true }), 2000)
  } },
  7: { card: 'card-closing-c01.html' },
}

fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
const browser = await chromium.launch({ headless: true })
const failed = []
for (const [key, scene] of Object.entries(scenes)) {
  const id = Number(key)
  if (only && !only.includes(id)) continue
  const target = Math.round(durations[id] * 1000) + PAD
  const dir = path.join(here, 'raw', key)
  fs.rmSync(dir, { recursive: true, force: true })
  const context = await browser.newContext({
    viewport,
    ...(phone ? { deviceScaleFactor: 2, isMobile: true, hasTouch: false } : {}),
    storageState: scene.anon || scene.card ? undefined : statePath,
    recordVideo: { dir, size: viewport },
  })
  await context.addInitScript(tapMarker)
  await context.addInitScript(hideRealEmail)
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const started = Date.now()
  let markAt = scene.card ? 500 : null
  try {
    if (scene.card) {
      await page.goto(pathToFileURL(path.join(tools, 'cards', scene.card)).href)
    } else {
      const mark = () => { markAt = Date.now() - started }
      const at = async (fraction) => { const wait = started + (markAt ?? 0) + fraction * target - Date.now(); if (wait > 0) await sleep(wait) }
      await scene.run(page, { at, mark, context })
    }
  } catch (error) {
    failed.push(id)
    console.log(`scene ${id} FAILED: ${error.message.split('\n')[0]}`)
  }
  const left = (markAt ?? 0) + target + 2000 - (Date.now() - started)
  if (left > 0) await sleep(left)
  fs.writeFileSync(path.join(here, 'clips', `scene${id}.json`), JSON.stringify({ start: (markAt ?? 0) / 1000 }))
  const video = page.video()
  await context.close()
  fs.copyFileSync(await video.path(), path.join(here, 'clips', `scene${id}.webm`))
  console.log(`scene ${id}: ${Date.now() - started} ms recorded (narration and tail ${target} ms)`)
}
await browser.close()
if (failed.length) {
  console.log(`Do not assemble yet: scene(s) ${failed.join(', ')} failed.`)
  process.exit(1)
}
