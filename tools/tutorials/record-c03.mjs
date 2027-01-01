// C03 Fields (docs/tutorials/plans/C03-fields.md), desktop only, on the local demo club. Same use as record-c02.mjs:
//   TUTORIAL_DIR=.../C03-fields DEMO_DB=cricketlegend_tutorial_c01 node record-c03.mjs      (all, or e.g. 5,6,7)
// DEMO_DB must be a throwaway copy: every field except Oakfield Park is renamed to a made-up one, and the field the video
// creates is removed before each take.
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
const NAMES = ['Willow Park', 'Hillcrest Ground', 'Riverbend Oval', 'Kingfisher Field', 'Acacia Sports Ground', 'Stonebridge Oval', 'Jacaranda Park', 'Blue Crane Field', 'Protea Green']
const NEW_FIELD = 'Meadowbank Oval'
const resetFields = () => pg(`
  DELETE FROM club_playing_area WHERE playing_area_id IN (SELECT id FROM playing_area WHERE name='${NEW_FIELD}');
  DELETE FROM playing_area WHERE name='${NEW_FIELD}';
  WITH o AS (SELECT id, row_number() OVER (ORDER BY id) AS n FROM playing_area WHERE name <> 'Oakfield Park')
  UPDATE playing_area p SET name=(ARRAY[${NAMES.map((n) => `'${n}'`).join(',')}])[o.n], owner_name=(ARRAY[${NAMES.map((n) => `'${n}'`).join(',')}])[o.n],
    owner_type='CLUB', category='CLUB', address_number=NULL, address_street=o.n || ' Boundary Road', address_city='Pretoria', address_province_state='Gauteng', address_country='ZA',
    map_url=NULL, location_notes=NULL, contact_name=NULL, contact_phone=NULL, photo_url=NULL FROM o WHERE p.id=o.id;
  DELETE FROM club_playing_area WHERE club_id=${CLUB} AND playing_area_id IN (SELECT id FROM playing_area WHERE name <> 'Oakfield Park');
`)

// A drawn stand-in for a map's right-click menu, so Google's own map is never recorded.
const showIllustration = () => {
  const el = document.createElement('div')
  el.id = 'illustration'
  el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(10,30,20,.6);display:flex;align-items:center;justify-content:center;font-family:Arial'
  el.innerHTML = `<div style="position:relative;width:720px;height:420px;background:#dfe8d5;border-radius:16px;overflow:hidden">
    <div style="position:absolute;left:150px;top:60px;width:420px;height:300px;border-radius:50%;background:#7fae6a;border:6px solid #fff"></div>
    <div style="position:absolute;left:346px;top:150px;width:28px;height:120px;background:#d9c58f"></div>
    <div style="position:absolute;left:362px;top:208px;background:#fff;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.35);font-size:18px;color:#222;width:300px;padding:6px 0">
      <div style="padding:10px 18px;background:#fdf0c8;font-weight:700;outline:3px solid #e3b341">-26.204103, 28.047304</div>
      <div style="padding:10px 18px">Directions from here</div><div style="padding:10px 18px">Directions to here</div></div>
    <div style="position:absolute;left:20px;top:18px;font-size:22px;font-weight:800;color:#0e2a1d">Right-click the pitch</div>
    <div style="position:absolute;right:16px;bottom:10px;font-size:13px;color:#445">Illustration</div></div>`
  document.body.appendChild(el)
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
const fieldsReady = (page) => page.getByRole('button', { name: 'Create New Field' })
const show = (locator) => locator.first().evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }))

// Each group is one continuous take; its scenes are cut from it. at(f) waits for the fraction f of the scene's narration.
const groups = [
  { card: 'card-title-c03.html', ids: [1] },
  { ids: [2, 3, 4], before: resetFields, run: async (page, scene) => {
    await page.goto(`${SITE}/manage`)
    await page.getByText('Upcoming matches').first().waitFor({ timeout: 20000 })
    await sleep(700)
    await scene(2, async (at) => {
      await at(0.05)
      await page.getByRole('link', { name: 'Fields', exact: true }).click()
      await fieldsReady(page).waitFor()
      await sleep(700)
      await collapse(page)
      await at(0.6)
      await point(main(page).getByText(/^our fields$/i), 1300)
      await point(main(page).getByText(/^in the directory$/i), 1500)
    })
    await scene(3, async (at) => {
      await at(0.25)
      await main(page).getByRole('button', { name: 'Our Fields Only' }).click()
      await at(0.5)
      await type(main(page).getByPlaceholder('Search by field name or city'), 'Willow')
    })
    await scene(4, async (at) => {
      await at(0.1)
      await main(page).getByRole('button', { name: 'Actions for Willow Park' }).click()
      await at(0.55)
      await page.getByRole('menuitem', { name: /Add To Our Fields/ }).click()
      await sleep(1200)
    })
  } },
  { ids: [5, 6, 7], run: async (page, scene) => {
    await open(page, '/manage/fixtures/fields', fieldsReady)
    await scene(5, async (at) => {
      await at(0.08)
      await fieldsReady(page).click()
      await field(page, 'Name').waitFor()
      await at(0.22)
      await type(field(page, 'Name'), NEW_FIELD)
      await type(field(page, 'Owner(?! type)'), 'Demo Cricket Club')
      await at(0.5)
      await show(field(page, 'Street'))
      await type(field(page, 'Street'), '5 Boundary Road')
      await type(field(page, 'City'), 'Pretoria')
      await main(page).getByRole('combobox', { name: /Province/ }).click()
      await page.getByRole('option', { name: 'Gauteng' }).click()
      await show(field(page, 'Location notes'))
      await type(field(page, 'Location notes'), 'Park behind the clubhouse')
      await type(field(page, 'Contact person'), 'Pat Morgan')
      await type(field(page, 'Contact number'), '082 000 0000')
      await point(main(page).getByRole('button', { name: /Upload Photo/i }), 900)
    })
    await scene(6, async (at) => {
      await show(field(page, 'Latitude'))
      await at(0.14)
      await page.evaluate(showIllustration)
      await at(0.46)
      await page.evaluate(() => document.getElementById('illustration').remove())
      await field(page, 'Latitude').click()
      await sleep(500)
      await page.evaluate(() => {
        const data = new DataTransfer()
        data.setData('text', '-26.204103, 28.047304')
        document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
      })
      await at(0.66)
      await point(main(page).getByRole('button', { name: 'Find On Map' }), 1500)
      await at(0.82)
      await main(page).getByRole('button', { name: 'Entrance Or Parking' }).click()
      await sleep(400)
      await show(field(page, 'Access note'))
    })
    await scene(7, async (at) => {
      const ours = main(page).getByText(/This is one of our fields/)
      await show(ours)
      await at(0.2)
      await ours.click()
      await at(0.7)
      await main(page).getByRole('button', { name: 'Create Field' }).click()
      await sleep(1800)
    })
  } },
  { ids: [8, 9], run: async (page, scene) => {
    await open(page, '/manage/fixtures/fields', fieldsReady)
    await scene(8, async (at) => {
      await at(0.02)
      await main(page).getByText('Oakfield Park').first().click()
      await page.getByRole('button', { name: 'Manage Field' }).waitFor()
      await at(0.2)
      await point(main(page).getByText('Main oval, park at the pavilion gate.'), 1300)
      await at(0.45)
      await page.getByRole('button', { name: 'Manage Field' }).click()
      await at(0.9)
      await page.keyboard.press('Escape')
    })
    await scene(9, async (at) => {
      await at(0.1)
      await point(main(page).getByText('Verified', { exact: true }), 2500)
    })
  } },
  { card: 'card-closing-c03.html', ids: [10] },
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
if (failed.length) {
  console.log(`Do not assemble yet: scene(s) ${failed.join(', ')} failed.`)
  process.exit(1)
}
