// C04 Teams and sections (docs/tutorials/plans/C04-teams-and-sections.md), desktop only, on the local demo club. Same use as
// record-c02.mjs, but always run it whole: TUTORIAL_DIR=... DEMO_DB=cricketlegend_tutorial_c01 node record-c04.mjs
// So that the video starts with no sections, the demo club's sections and teams are moved to a holding club in DEMO_DB (a
// throwaway copy) and moved back at the end; what the video creates is removed.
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
const HOLD = "md5('tutorial-parking')::uuid"
const prepare = `CREATE TABLE IF NOT EXISTS tutorial_parked(kind text, id uuid);
  INSERT INTO club(id, name, slug) VALUES (${HOLD}, 'Tutorial parking', 'tutorial-parking') ON CONFLICT DO NOTHING;`
// Only when something is parked: then everything still in the demo club was made by a take.
const restore = () => pg(`${prepare}
  DO $$ BEGIN IF EXISTS (SELECT 1 FROM tutorial_parked) THEN
    DELETE FROM team WHERE club_id=${CLUB};
    DELETE FROM section_contact WHERE section_id IN (SELECT id FROM section WHERE club_id=${CLUB});
    DELETE FROM section WHERE club_id=${CLUB};
    UPDATE section SET club_id=${CLUB} WHERE id IN (SELECT id FROM tutorial_parked WHERE kind='section');
    UPDATE team SET club_id=${CLUB} WHERE id IN (SELECT id FROM tutorial_parked WHERE kind='team');
    DELETE FROM tutorial_parked;
  END IF; END $$;`)
const park = () => {
  restore()
  pg(`BEGIN;
    INSERT INTO tutorial_parked SELECT 'section', id FROM section WHERE club_id=${CLUB};
    INSERT INTO tutorial_parked SELECT 'team', id FROM team WHERE club_id=${CLUB};
    UPDATE section SET club_id=${HOLD} WHERE club_id=${CLUB};
    UPDATE team SET club_id=${HOLD} WHERE club_id=${CLUB};
  COMMIT;`)
}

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
const profileReady = (page) => page.getByRole('button', { name: /Manage Structure|View Full Screen/ }).first()
const show = (locator) => locator.first().evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
const node = (page, name) => page.getByRole('button', { name, exact: true }).first()
const remove = async (page, name) => {
  await node(page, name).click()
  await sleep(500)
  await page.getByRole('button', { name: `Remove ${name}` }).click()
  await node(page, name).waitFor({ state: 'detached' })
  await sleep(500)
}
const sectionField = (page, name) => page.getByRole('textbox', { name: new RegExp(`^${name}`) }).or(page.getByRole('spinbutton', { name: new RegExp(`^${name}`) })).first()

// Each group is one continuous take; its scenes are cut from it. at(f) waits for the fraction f of the scene's narration.
const groups = [
  { card: 'card-title-c04.html', ids: [1] },
  { ids: [2, 3, 4, 5, 6, 7], before: park, run: async (page, scene) => {
    await open(page, '/manage/club-profile', profileReady)
    await scene(2, async (at) => {
      await at(0.1)
      await show(page.getByRole('button', { name: 'Manage Structure' }))
    })
    await scene(3, async (at) => {
      await at(0.08)
      await page.getByRole('button', { name: 'Manage Structure' }).click()
      await page.getByRole('button', { name: 'Use this template' }).first().waitFor()
      await at(0.4)
      for (const title of ['Traditional club', 'Simple club', 'Adults only', 'School']) await point(page.getByText(title, { exact: true }), 700)
      await at(0.82)
      await page.getByRole('button', { name: 'Use this template' }).first().click()
      await node(page, 'Vets').waitFor({ timeout: 20000 })
      await sleep(1500)
    })
    await scene(4, async (at) => {
      await at(0.25)
      await point(node(page, 'Vets'), 900)
      await at(0.4)
      await remove(page, 'Over 40')
      await at(0.52)
      await remove(page, 'Over 50')
      await at(0.64)
      await remove(page, 'Vets')
    })
    await scene(5, async (at) => {
      await at(0.08)
      await node(page, 'U11').click()
      await sectionField(page, 'Maximum age').waitFor()
      await at(0.35)
      await type(sectionField(page, 'Maximum age'), '10')
      await page.keyboard.press('Tab')
      await at(0.5)
      await page.getByRole('combobox', { name: /Gender/ }).click()
      await page.getByRole('option', { name: 'Male', exact: true }).click()
      await at(0.75)
      await point(page.getByRole('button', { name: 'Link existing' }), 900)
    })
    await scene(6, async (at) => {
      await at(0.08)
      await page.getByRole('button', { name: 'Add a child section under Boys' }).click()
      await node(page, 'New section').waitFor()
      await sleep(600)
      await node(page, 'New section').click()
      await at(0.55)
      await sectionField(page, 'Name').fill('')
      await type(sectionField(page, 'Name'), 'U9')
      await page.keyboard.press('Tab')
      await sleep(800)
    })
    await scene(7, async (at) => {
      await page.getByRole('button', { name: 'Close', exact: true }).last().click()
      await profileReady(page).waitFor()
      const full = page.getByRole('button', { name: 'View Full Screen' })
      await show(full)
      await at(0.28)
      await full.click()
      await at(0.52)
      await page.getByRole('button', { name: 'Zoom in' }).click()
      await sleep(600)
      await page.getByRole('button', { name: 'Zoom out' }).click()
      await at(0.72)
      await page.getByRole('button', { name: 'Fit to screen' }).click()
      await at(0.9)
      await page.getByRole('button', { name: 'Close', exact: true }).last().click()
    })
  } },
  { ids: [8, 9], run: async (page, scene) => {
    await page.goto(`${SITE}/manage`)
    await page.getByText('Upcoming matches').first().waitFor({ timeout: 20000 })
    await collapse(page)
    await sleep(700)
    await scene(8, async (at) => {
      await page.getByRole('link', { name: 'Teams', exact: true }).click()
      await at(0.12)
      await main(page).getByRole('button', { name: 'Add New Team' }).or(main(page).getByRole('link', { name: 'Add New Team' })).first().click()
      await at(0.25)
      await field(page, 'Section').or(main(page).getByRole('combobox', { name: /^Section/ })).first().click()
      await sleep(900)
      await page.getByRole('presentation').getByText('1st XI', { exact: true }).first().click()
      await at(0.4)
      await type(field(page, 'Name'), 'First XI')
      await type(field(page, 'Abbreviation'), 'FX')
      await at(0.6)
      await main(page).getByRole('combobox', { name: /Ground/ }).click()
      await page.getByRole('option', { name: /Oakfield Park/ }).click()
      await at(0.74)
      await point(main(page).getByRole('button', { name: /Upload Logo/i }), 700)
      await point(main(page).getByRole('button', { name: 'Add link' }), 700)
      await at(0.93)
      await main(page).getByRole('button', { name: 'Add Team' }).click()
      await sleep(1800)
    })
    await scene(9, async (at) => {
      if (!/\/teams\/[0-9a-f-]{36}/.test(page.url())) await main(page).getByText('First XI').first().click()
      await page.getByRole('button', { name: 'Manage Team' }).waitFor()
      await at(0.45)
      await point(main(page).getByText(/^squad$/i), 900)
      await point(main(page).getByText(/^captain$/i), 700)
      await point(main(page).getByText(/^contacts$/i), 700)
      await point(main(page).getByText(/^sponsors$/i), 700)
    })
  } },
  { card: 'card-closing-c04.html', ids: [10] },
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
restore()
if (failed.length) {
  console.log(`Do not assemble yet: scene(s) ${failed.join(', ')} failed.`)
  process.exit(1)
}
