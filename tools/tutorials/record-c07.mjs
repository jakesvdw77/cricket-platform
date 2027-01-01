// C07 Leagues and playing conditions (docs/tutorials/plans/C07-*.md), desktop only, on the local demo club. Same use as
// record-c02.mjs, but always run it whole. The "Demo T20 Cup" league it creates is removed from DEMO_DB before and after.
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
const NEW = `SELECT id FROM league WHERE name='Demo T20 Cup'`
const removeLeague = () => pg(['league_affiliation', 'league_contact', 'league_playing_conditions', 'league_season', 'league_social_link', 'league_team']
  .map((table) => `DELETE FROM ${table} WHERE league_id IN (${NEW});`).join(' ') + ` DELETE FROM league WHERE name='Demo T20 Cup';`)
const DEMO_LEAGUE = 'f80dd8cd-9ce1-f01d-928d-b520e81dca7d'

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
const newLeague = (page) => main(page).getByRole('button', { name: 'Create New League' }).or(main(page).getByRole('link', { name: 'Create New League' })).first()
const show = (locator) => locator.first().evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
const leagueTab = (page, name) => main(page).getByRole('tab', { name })

// Each group is one continuous take; its scenes are cut from it. at(f) waits for the fraction f of the scene's narration.
const groups = [
  { card: 'card-title-c07.html', ids: [1] },
  { ids: [2, 3, 4, 5], before: removeLeague, run: async (page, scene) => {
    await page.goto(`${SITE}/manage`)
    await page.getByText('Upcoming matches').first().waitFor({ timeout: 20000 })
    await collapse(page)
    await sleep(700)
    await scene(2, async (at) => {
      await at(0.35)
      await page.getByRole('link', { name: 'Leagues', exact: true }).click()
      await newLeague(page).waitFor()
      await at(0.72)
      await point(main(page).getByRole('button', { name: 'Season', exact: true }), 2000)
    })
    await scene(3, async (at) => {
      await at(0.03)
      await newLeague(page).click()
      await field(page, 'Name').waitFor()
      await at(0.18)
      await type(field(page, 'Name'), 'Demo T20 Cup')
      await main(page).getByRole('combobox', { name: /Format/ }).click()
      await page.getByRole('option', { name: 'T20', exact: true }).click()
      await at(0.55)
      await point(main(page).getByLabel(/Playing XI size/), 1200)
      await at(0.74)
      await show(main(page).getByRole('button', { name: /Upload Logo/i }))
      await at(0.9)
      await main(page).getByRole('button', { name: 'Create League' }).click()
      await sleep(1500)
    })
    await scene(4, async (at) => {
      if (!(await leagueTab(page, /teams/i).count())) {
        await page.getByRole('link', { name: 'Leagues', exact: true }).click()
        await main(page).getByRole('link', { name: 'Demo T20 Cup' }).first().click()
      }
      await leagueTab(page, /teams/i).click()
      await at(0.15)
      await main(page).getByRole('button', { name: 'Add Team' }).first().click()
      await at(0.25)
      await page.getByRole('button', { name: /Our Team/ }).click()
      await sleep(900)
      const dialog = page.getByRole('dialog')
      const first = dialog.getByRole('checkbox', { name: /First XI/ }).or(dialog.getByRole('button', { name: /First XI/ })).or(dialog.getByRole('option', { name: /First XI/ }))
      if (!(await first.count())) await dialog.getByRole('combobox').first().click()
      await first.or(page.getByRole('option', { name: /First XI/ })).first().click()
      await sleep(500)
      const save = dialog.getByRole('button', { name: /^(Done|Add|Save)$/i })
      if (await save.count()) await save.first().click()
      await dialog.waitFor({ state: 'hidden' })
      await at(0.5)
      await main(page).getByRole('button', { name: 'Add Team' }).first().click()
      await page.getByRole('button', { name: /Opponent Team/ }).click()
      await type(page.getByRole('textbox', { name: /^Team name/ }), 'Westside CC')
      await type(page.getByRole('textbox', { name: /^Abbreviation/ }), 'WCC')
      await at(0.72)
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await sleep(900)
      await at(0.82)
      await main(page).getByRole('button', { name: 'Add Team' }).first().click()
      await point(page.getByRole('button', { name: /Copy Teams/ }), 1600)
      await page.getByRole('button', { name: /^cancel$/i }).click()
    })
    await scene(5, async (at) => {
      await leagueTab(page, /playing conditions/i).click()
      await main(page).getByRole('button', { name: /Manage Playing Conditions|Add Playing Conditions|Set/ }).first().click()
      const edit = page.getByRole('menuitem', { name: /Edit Playing Conditions|Add Playing Conditions/ })
      await sleep(500)
      if (await edit.count()) await edit.first().click()
      await main(page).getByLabel(/^Max overs per innings/).waitFor()
      await at(0.15)
      for (const [label, value] of [[/^Max overs per innings/, '20'], [/^Powerplay overs/, '6'], [/^Max overs per bowler/, '4']]) {
        const input = main(page).getByLabel(label)
        await input.fill('')
        await type(input, value)
      }
      await at(0.5)
      await show(main(page).getByLabel(/^Points for win/))
      await point(main(page).getByLabel(/^Points for win/), 900)
      await at(0.7)
      await show(main(page).getByLabel(/^Additional notes/))
      await type(main(page).getByLabel(/^Additional notes/), 'Matches start at 09:00.')
      await at(0.92)
      await main(page).getByRole('button', { name: 'Save playing conditions' }).click()
      await sleep(1600)
    })
  } },
  { ids: [6, 7], run: async (page, scene) => {
    await open(page, `/manage/fixtures/leagues/${DEMO_LEAGUE}/schedule`, (p) => main(p).getByRole('button', { name: 'Manage Schedule' }))
    await scene(6, async (at) => {
      await at(0.35)
      await main(page).getByRole('button', { name: 'Manage Schedule' }).click()
      await at(0.6)
      await point(page.getByRole('menuitem', { name: /Add Playoff Games/ }), 2000)
      await page.keyboard.press('Escape')
    })
    await scene(7, async (at) => {
      await at(0.25)
      await point(main(page).getByRole('button', { name: 'Share', exact: true }), 900)
      await main(page).getByRole('button', { name: 'Share', exact: true }).click()
      await at(0.95)
      await sleep(900)
      await page.keyboard.press('Escape')
    })
  } },
  { card: 'card-closing-c07.html', ids: [8] },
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
removeLeague()
if (failed.length) {
  console.log(`Do not assemble yet: scene(s) ${failed.join(', ')} failed.`)
  process.exit(1)
}
