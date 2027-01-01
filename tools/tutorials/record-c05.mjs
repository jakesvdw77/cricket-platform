// C05 Add your players (docs/tutorials/plans/C05-add-your-players.md), desktop only, on the local demo club. Same use as
// record-c02.mjs, but always run it whole: TUTORIAL_DIR=... DEMO_DB=cricketlegend_tutorial_c01 node record-c05.mjs
// The two made-up players it adds are removed from DEMO_DB before and after.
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
const MADE = "SELECT id FROM person WHERE (first_name, last_name) IN (('Owen','Carter'), ('Noah','Bennett'))"
const PROFILES = `SELECT id FROM player_profile WHERE person_id IN (${MADE})`
const removePlayers = () => pg(`
  DELETE FROM team_squad_member WHERE player_profile_id IN (${PROFILES});
  DELETE FROM player_section WHERE player_profile_id IN (${PROFILES});
  DELETE FROM player_profile WHERE person_id IN (${MADE});
  DELETE FROM club_membership WHERE person_id IN (${MADE});
  DELETE FROM person WHERE id IN (${MADE});`)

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
const addReady = (page) => main(page).getByRole('button', { name: 'Add New Player' }).or(main(page).getByRole('link', { name: 'Add New Player' })).first()
const tab = (page, name) => main(page).getByRole('tab', { name: new RegExp(name, 'i') }).click()
const pick = async (page, label, option) => {
  await main(page).getByRole('combobox', { name: new RegExp(`^${label}`) }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}
// The section picker is a tree in a popover; parents are opened until the wanted section shows.
const pickSection = async (page, name, parents) => {
  await main(page).getByRole('textbox', { name: /^Section/ }).click()
  const tree = page.getByRole('presentation')
  const wanted = tree.getByText(name, { exact: true }).first()
  for (const parent of parents) {
    if (await wanted.isVisible().catch(() => false)) break
    await tree.getByRole('button', { name: new RegExp(`(Expand|Show).*${parent}`, 'i') }).first().click({ timeout: 2000 }).catch(() => {})
  }
  await sleep(600)
  await wanted.click()
}
const show = (locator) => locator.first().evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))
const dob = (page) => main(page).getByLabel(/^Date of birth/)

// Each group is one continuous take; its scenes are cut from it. at(f) waits for the fraction f of the scene's narration.
const groups = [
  { card: 'card-title-c05.html', ids: [1] },
  { ids: [2, 3, 4, 5], before: removePlayers, run: async (page, scene) => {
    await page.goto(`${SITE}/manage`)
    await page.getByText('Upcoming matches').first().waitFor({ timeout: 20000 })
    await collapse(page)
    await sleep(700)
    await scene(2, async (at) => {
      await at(0.05)
      await page.getByRole('link', { name: 'Players', exact: true }).click()
      await addReady(page).waitFor()
      await at(0.45)
      await point(main(page).getByText('Alex Morgan', { exact: true }), 1500)
      await at(0.85)
      await addReady(page).click()
      await field(page, 'First name').waitFor()
    })
    await scene(3, async (at) => {
      await at(0.05)
      await pickSection(page, 'Men', ['Open Sides'])
      await at(0.4)
      await type(field(page, 'First name'), 'Owen')
      await type(field(page, 'Last name'), 'Carter')
      await dob(page).fill('1998-05-14')
      await pick(page, 'Gender', 'Male')
      await at(0.75)
      await type(field(page, 'Club membership number'), 'DCC-031')
      await type(main(page).getByLabel(/^Jersey number/), '31')
    })
    await scene(4, async (at) => {
      await tab(page, 'Contact Info')
      await type(field(page, 'Phone'), '082 000 0031')
      await type(field(page, 'Email'), 'owen.carter@example.com')
      await type(field(page, 'Alternative contact name'), 'Jamie Carter')
      await type(field(page, 'Alternative contact phone'), '082 000 0032')
    })
    await scene(5, async (at) => {
      await tab(page, 'Cricket Info')
      await at(0.15)
      await pick(page, 'Batting stance', /Right/)
      await pick(page, 'Bowling arm', /Right/)
      await at(0.5)
      await point(main(page).getByText('Wicketkeeper', { exact: true }), 900)
      await at(0.8)
      await main(page).getByRole('button', { name: 'Add Player' }).click()
      await sleep(1800)
    })
  } },
  { ids: [6], run: async (page, scene) => {
    await open(page, '/manage/players/new', (p) => main(p).getByRole('textbox', { name: /^First name/ }))
    await scene(6, async (at) => {
      await at(0.2)
      await pickSection(page, 'U11', ['Juniors', 'Boys'])
      await type(field(page, 'First name'), 'Noah')
      await type(field(page, 'Last name'), 'Bennett')
      await dob(page).fill('2017-02-09')
      await at(0.65)
      await tab(page, 'Contact Info')
      await type(field(page, 'Alternative contact name'), 'Sam Bennett')
      await type(field(page, 'Alternative contact phone'), '082 000 0033')
      await main(page).getByRole('button', { name: 'Add Player' }).click()
      await sleep(1800)
    })
  } },
  { ids: [7, 8], run: async (page, scene) => {
    await open(page, '/manage/teams', (p) => main(p).getByText('First XI').first())
    await scene(7, async (at) => {
      await main(page).getByText('First XI').first().click()
      await page.getByRole('button', { name: 'Manage Team' }).waitFor()
      await at(0.22)
      await main(page).getByRole('button', { name: 'Add Player' }).click()
      const add = main(page).getByRole('button', { name: 'Add Player' })
      await add.waitFor()
      await sleep(900)
      await add.click()
      const dialog = page.getByRole('dialog')
      await at(0.55)
      await dialog.getByRole('checkbox', { name: /Owen Carter/ }).check()
      await at(0.8)
      await dialog.getByRole('button', { name: 'Add Player' }).click()
      await dialog.waitFor({ state: 'hidden' })
    })
    await scene(8, async (at) => {
      // The card or row that holds this player's name and its own buttons.
      const card = main(page).getByText('Owen Carter', { exact: true }).locator('xpath=ancestor::*[.//button[normalize-space()="Make Captain"]][1]')
      await show(card)
      await at(0.15)
      const number = card.locator('input').first()
      await number.click()
      await number.press('ControlOrMeta+a')
      await number.pressSequentially('30', { delay: 160 })
      await page.keyboard.press('Tab')
      await at(0.65)
      await card.getByRole('button', { name: 'Make Captain' }).click()
      await sleep(1500)
    })
  } },
  { card: 'card-closing-c05.html', ids: [9] },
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
removePlayers()
if (failed.length) {
  console.log(`Do not assemble yet: scene(s) ${failed.join(', ')} failed.`)
  process.exit(1)
}
