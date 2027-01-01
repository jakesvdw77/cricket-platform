// C06 Seasons (docs/tutorials/plans/C06-seasons.md), desktop only, on the local demo club. Same use as record-c02.mjs.
// The 2027/28 season it creates is removed from DEMO_DB before and after.
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR
const db = process.env.DEMO_DB
if (!here || !db || !/tutorial/.test(db)) throw new Error('Set TUTORIAL_DIR, and DEMO_DB to a throwaway database with "tutorial" in its name')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const statePath = path.join(here, 'state.json')
const SITE = 'http://demo.localhost:5173'
const PAD = 1200
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const viewport = { width: 1280, height: 720 }

const CLUB = "md5('demo-club')::uuid"
const pg = (sql) => {
  const user = execFileSync('docker', ['exec', 'database_db_1', 'printenv', 'POSTGRES_USER']).toString().trim()
  execFileSync('docker', ['exec', 'database_db_1', 'psql', '-q', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', db, '-c', sql])
}
const removeSeason = () => pg(`DELETE FROM season WHERE label='2027/28' AND club_id=${CLUB}`)

const tapMarker = () => {
  const dot = document.createElement('div')
  dot.style.cssText = 'position:fixed;z-index:2147483647;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:3px solid #e3b341;background:rgba(227,179,65,.25);pointer-events:none;opacity:0;transition:opacity .15s,transform .25s;transform:scale(.6)'
  const add = () => document.documentElement.appendChild(dot)
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add)
  addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' }, true)
  addEventListener('mousedown', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; dot.style.opacity = '1'; dot.style.transform = 'scale(1)' }, true)
  addEventListener('mouseup', () => { setTimeout(() => { dot.style.opacity = '0'; dot.style.transform = 'scale(.6)' }, 350) }, true)
}
const point = async (locator, ms) => {
  const el = locator.first()
  await el.scrollIntoViewIfNeeded({ timeout: 4000 })
  await el.evaluate((node) => { node.style.outline = '3px solid #e3b341'; node.style.outlineOffset = '3px' })
  await sleep(ms)
  await el.evaluate((node) => { node.style.outline = ''; node.style.outlineOffset = '' }).catch(() => {})
}

const main = (page) => page.getByRole('main')
const field = (page, name) => main(page).getByRole('textbox', { name: new RegExp(`^${name}`) })
const type = (locator, text) => locator.pressSequentially(text, { delay: 35 })
const collapse = async (page) => {
  const button = page.getByRole('button', { name: 'Collapse menu' })
  if (await button.count()) await button.click()
}
const open = async (page, url, ready) => {
  await page.goto(`${SITE}${url}`)
  await ready(page).waitFor({ timeout: 20000 })
  await collapse(page)
  await page.mouse.move(640, 700)
  await sleep(700)
}
const createReady = (page) => main(page).getByRole('button', { name: 'Create New Season' }).or(main(page).getByRole('link', { name: 'Create New Season' })).first()

// Each group is one continuous take; its scenes are cut from it. at(f) waits for the fraction f of the scene's narration.
const groups = [
  { card: 'card-title-c06.html', ids: [1] },
  { ids: [2, 3, 4, 5], before: removeSeason, run: async (page, scene) => {
    await page.goto(`${SITE}/manage`)
    await page.getByText('Upcoming matches').first().waitFor({ timeout: 20000 })
    await collapse(page)
    await sleep(700)
    await scene(2, async (at) => {
      await at(0.35)
      await point(page.getByRole('link', { name: 'Seasons', exact: true }), 2500)
    })
    await scene(3, async (at) => {
      await at(0.05)
      await page.getByRole('link', { name: 'Seasons', exact: true }).click()
      await createReady(page).waitFor()
      await at(0.4)
      await point(main(page).getByText('Current', { exact: true }).last(), 1000)
      await at(0.65)
      await point(main(page).getByText('Progress', { exact: true }), 900)
      await point(main(page).getByText('Matches', { exact: true }), 900)
    })
    await scene(4, async (at) => {
      await at(0.08)
      await createReady(page).click()
      await field(page, 'Label').waitFor()
      await at(0.28)
      await type(field(page, 'Label'), '2027/28')
      await at(0.45)
      await main(page).getByLabel(/^Start Date/).first().fill('2027-09-01')
      await sleep(700)
      await main(page).getByLabel(/^End Date/).first().fill('2028-04-30')
      await at(0.85)
      await main(page).getByRole('button', { name: 'Create Season' }).click()
      await sleep(1600)
    })
    await scene(5, async (at) => {
      if (!/\/fixtures\/seasons(\?|$)/.test(page.url())) {
        await page.getByRole('link', { name: 'Seasons', exact: true }).click()
        await createReady(page).waitFor()
      }
      await at(0.15)
      await point(main(page).getByText('Upcoming', { exact: true }).last(), 2500)
    })
  } },
  { ids: [6, 7], run: async (page, scene) => {
    await open(page, '/manage/fixtures/seasons', createReady)
    await scene(6, async (at) => {
      await main(page).getByRole('link', { name: '2026/27' }).first().click()
      await main(page).getByRole('button', { name: 'Manage Season' }).waitFor()
      await at(0.25)
      await point(main(page).getByText(/^in this season$/i), 1500)
      await at(0.55)
      await main(page).getByRole('button', { name: 'Manage Season' }).click()
      await sleep(1200)
      await page.getByRole('menuitem', { name: /Edit Season/ }).click()
      await at(0.82)
      await point(main(page).getByRole('button', { name: 'Deactivate' }), 1500)
    })
    await scene(7, async (at) => {
      await page.getByRole('link', { name: 'Leagues', exact: true }).click()
      const picker = main(page).getByRole('button', { name: /20\d\d\/\d\d|Season/ }).or(main(page).getByRole('combobox', { name: /Season/ })).first()
      await picker.waitFor()
      await at(0.4)
      await picker.click()
      await at(0.7)
      await page.getByRole('menuitem', { name: /2027\/28/ }).or(page.getByRole('option', { name: /2027\/28/ })).first().click()
      await sleep(1500)
    })
  } },
  { card: 'card-closing-c06.html', ids: [8] },
]

fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
const browser = await chromium.launch({ headless: true })
const failed = []
for (const group of groups) {
  if (only && !group.ids.some((id) => only.includes(id))) continue
  group.before?.()
  const dir = path.join(here, 'raw', String(group.ids[0]))
  fs.rmSync(dir, { recursive: true, force: true })
  const context = await browser.newContext({ viewport, storageState: group.card ? undefined : statePath, recordVideo: { dir, size: viewport } })
  await context.addInitScript(tapMarker)
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.setDefaultNavigationTimeout(30000)
  const started = Date.now()
  const clips = {}
  const scene = async (id, run) => {
    const t0 = Date.now()
    const target = Math.round(durations[id] * 1000) + PAD
    const at = async (fraction) => { const wait = t0 + fraction * target - Date.now(); if (wait > 0) await sleep(wait) }
    await run(at)
    const length = Math.max(target, Date.now() - t0)
    if (t0 + length > Date.now()) await sleep(t0 + length - Date.now())
    clips[id] = { start: (t0 - started) / 1000, length: length / 1000 }
    console.log(`scene ${id}: ${(length / 1000).toFixed(1)} s (narration and tail ${(target / 1000).toFixed(1)} s)`)
  }
  try {
    if (group.card) {
      await page.goto(pathToFileURL(path.join(tools, 'cards', group.card)).href)
      await sleep(500)
      await scene(group.ids[0], async () => {})
    } else {
      await group.run(page, scene)
    }
    await sleep(1000)
  } catch (error) {
    failed.push(...group.ids.filter((id) => !clips[id]))
    console.log(`FAILED in scene(s) ${group.ids.join(', ')}: ${error.message.split('\n')[0]}`)
    await page.screenshot({ path: path.join(here, `failed-${group.ids[0]}.png`) }).catch(() => {})
  }
  const video = page.video()
  await context.close()
  const file = await video.path()
  for (const [id, clip] of Object.entries(clips)) {
    fs.copyFileSync(file, path.join(here, 'clips', `scene${id}.webm`))
    fs.writeFileSync(path.join(here, 'clips', `scene${id}.json`), JSON.stringify(clip))
  }
}
await browser.close()
removeSeason()
if (failed.length) {
  console.log(`Do not assemble yet: scene(s) ${failed.join(', ')} failed.`)
  process.exit(1)
}
