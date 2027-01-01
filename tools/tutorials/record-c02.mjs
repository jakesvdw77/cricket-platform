// C02 Your club profile (docs/tutorials/plans/C02-your-club-profile.md), desktop only, on the local demo club.
//   TUTORIAL_DIR=.../C02-your-club-profile DESKTOP=1 LANDING=/manage node login-capture.mjs   (sign in first)
//   TUTORIAL_DIR=.../C02-your-club-profile DEMO_DB=cricketlegend_tutorial_c01 node record-c02.mjs        (all, or e.g. 3,4,5)
// It adds a contact and a sponsor on camera, and first removes them (and empties the profile) in DEMO_DB, which must be a
// throwaway copy of the demo database: everything in the demo club's profile, contacts and sponsors is cleared.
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
const reset = {
  profile: () => pg(`UPDATE club_profile SET logo_url=NULL, banner_url=NULL, email=NULL, phone=NULL, website=NULL, address_number=NULL, address_street=NULL, address_city=NULL, address_province_state=NULL, address_country=NULL, address_postal_code=NULL WHERE club_id=${CLUB}`),
  contacts: () => pg(`DELETE FROM club_contact WHERE club_id=${CLUB}`),
  sponsors: () => pg(`DELETE FROM sponsor WHERE club_id=${CLUB}`),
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

// A made-up logo and banner, drawn here so no picture of a real club is ever used.
async function pictures(browser) {
  const page = await browser.newPage()
  const draw = async (file, width, height, html) => {
    await page.setViewportSize({ width, height })
    await page.setContent(`<body style="margin:0;width:${width}px;height:${height}px;display:flex;align-items:center;justify-content:center;font-family:Arial;font-weight:800;color:#f3eddc">${html}</body>`)
    await page.screenshot({ path: path.join(here, file) })
  }
  await draw('demo-logo.png', 400, 400, '<div style="position:absolute;inset:0;background:#123826"></div><div style="position:relative;width:300px;height:300px;border-radius:50%;border:16px solid #e3b341;display:flex;align-items:center;justify-content:center;font-size:96px">DCC</div>')
  await draw('demo-banner.png', 1600, 400, '<div style="position:absolute;inset:0;background:linear-gradient(100deg,#0e2a1d,#1d5a3b 60%,#e3b341)"></div><div style="position:relative;font-size:92px;letter-spacing:.08em">DEMO CRICKET CLUB</div>')
  await page.close()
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
const profileReady = (page) => page.getByRole('button', { name: 'Manage Contacts' })
const choose = async (page, button) => {
  const target = main(page).getByRole('button', { name: button }).or(main(page).getByRole('link', { name: button })).first()
  await target.click()
}
const upload = async (page, button, file) => {
  const chooser = page.waitForEvent('filechooser')
  await main(page).getByRole('button', { name: button }).click()
  await (await chooser).setFiles(path.join(here, file))
}

// Each group is one continuous take; its scenes are cut from it. at(f) waits for the fraction f of the scene's narration.
const groups = [
  { card: 'card-title-c02.html', ids: [1] },
  { ids: [2], before: () => { reset.profile(); reset.contacts(); reset.sponsors() }, run: async (page, scene) => {
    await page.goto(`${SITE}/manage`)
    await page.getByText('Upcoming matches').first().waitFor({ timeout: 20000 })
    await sleep(700)
    await scene(2, async (at) => {
      await at(0.05)
      await page.getByRole('link', { name: 'Club profile', exact: true }).click()
      await profileReady(page).waitFor()
      await at(0.22)
      await page.getByRole('button', { name: 'Collapse menu' }).click()
      await at(0.45)
      await point(main(page).getByText('Players', { exact: true }), 1500)
      await at(0.66)
      await point(main(page).getByText('Our Fields', { exact: true }), 1200)
      await point(main(page).getByText(/^club structure$/i), 1500)
    })
  } },
  { ids: [3, 4], before: reset.profile, run: async (page, scene) => {
    await open(page, '/manage/club-profile', profileReady)
    await scene(3, async (at) => {
      await at(0.05)
      await choose(page, 'Edit Details')
      await field(page, 'Email').waitFor()
      await sleep(600)
      await type(field(page, 'Email'), 'info@example.com')
      await type(field(page, 'Phone'), '012 000 0000')
      await type(field(page, 'Website'), 'https://example.com')
      await main(page).getByRole('tab', { name: /Address/i }).click()
      for (const [name, value] of [['Number', '12'], ['Street', 'Pavilion Road'], ['City', 'Pretoria'], ['Province', 'Gauteng'], ['Country', 'South Africa'], ['Postal code', '0001']]) await type(field(page, name), value)
    })
    await scene(4, async (at) => {
      await main(page).getByRole('tab', { name: /Branding/i }).click()
      await sleep(800)
      await upload(page, /Upload Logo/i, 'demo-logo.png')
      await sleep(1200)
      await upload(page, /Upload Banner/i, 'demo-banner.png')
      await at(0.55)
      await main(page).getByRole('tab', { name: /Social Media/i }).click()
      await at(0.85)
      await main(page).getByRole('button', { name: 'Save Changes' }).click()
      await sleep(2200)
    })
  } },
  { ids: [5], before: reset.contacts, run: async (page, scene) => {
    await open(page, '/manage/club-profile', profileReady)
    await scene(5, async (at) => {
      await at(0.06)
      await choose(page, 'Manage Contacts')
      await at(0.16)
      await choose(page, 'Add Contact')
      await field(page, 'First name').waitFor()
      await at(0.25)
      await type(field(page, 'First name'), 'Pat')
      await type(field(page, 'Last name'), 'Morgan')
      await type(field(page, 'Email'), 'pat.morgan@example.com')
      await type(field(page, 'Phone'), '082 000 0000')
      await field(page, 'Club role').or(main(page).getByRole('combobox', { name: /Club role/ })).first().pressSequentially('Chairman', { delay: 60 })
      await page.keyboard.press('Tab')
      await at(0.65)
      await main(page).getByRole('checkbox', { name: /primary/i }).or(main(page).getByText('Is primary contact')).first().click()
      await at(0.78)
      await point(main(page).getByRole('button', { name: /Upload Photo/i }), 900)
      await at(0.9)
      await main(page).getByRole('button', { name: 'Create contact' }).click()
      await sleep(700)
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
      await sleep(1700)
    })
  } },
  { ids: [6], before: reset.sponsors, run: async (page, scene) => {
    await open(page, '/manage/club-profile', profileReady)
    await scene(6, async (at) => {
      await at(0.1)
      await choose(page, 'Manage Sponsors')
      await at(0.18)
      await choose(page, 'Add Sponsor')
      await field(page, 'Name').waitFor()
      await at(0.3)
      await type(field(page, 'Name'), 'Oakfield Hardware')
      await type(field(page, 'Website'), 'https://example.com')
      await type(field(page, 'Email'), 'hello@example.com')
      await type(field(page, 'Phone'), '012 000 0001')
      await at(0.62)
      await point(main(page).getByRole('tab', { name: /Branding/i }), 900)
      await point(main(page).getByRole('tab', { name: /Social Media/i }), 900)
      await at(0.88)
      await main(page).getByRole('button', { name: 'Create sponsor' }).click()
      await sleep(2200)
    })
  } },
  { ids: [7, 8], run: async (page, scene) => {
    await open(page, '/manage/club-profile', profileReady)
    const hub = page.getByTestId('hub-settings-card')
    await scene(7, async (at) => {
      await at(0.08)
      await hub.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'start' }))
      await at(0.4)
      await point(hub.getByRole('button', { name: 'Show Club Details' }), 1500)
      await at(0.68)
      await point(hub.getByRole('button', { name: 'Show Contact Directory' }), 1200)
      await point(hub.getByRole('button', { name: 'Show Phone Numbers' }), 900)
      await point(hub.getByRole('button', { name: 'Show Email Addresses' }), 900)
    })
    await scene(8, async (at) => {
      await at(0.15)
      await point(page.getByLabel(/hours after the match/i).first(), 3500)
    })
  } },
  { card: 'card-closing-c02.html', ids: [9] },
]

fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
const browser = await chromium.launch({ headless: true })
await pictures(browser)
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
if (failed.length) {
  console.log(`Do not assemble yet: scene(s) ${failed.join(', ')} failed.`)
  process.exit(1)
}
