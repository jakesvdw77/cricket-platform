// P02a "Parent Guide, 2 of 5: Your child's profile and home": ONE continuous phone take (390 x 844) of the REAL journey as Jordan on the demo club.
// Scene i runs for its narration plus a pause (durations.json); at(ms) schedules actions from the scene start. Same layout as record-p01a.mjs.
// Before a take: the local scratch backend and Vite running, `demo-reset-p02a-jordan.sql` run, Jordan's session saved to JORDAN_STATE (a
// phone-sized login, see the README), and the sample photo at SAMPLE_PHOTO (docs/samples is gitignored, so it stays local).
// Run: JORDAN_STATE=... SAMPLE_PHOTO=... node record-p02a.mjs   (TUTORIAL_DIR defaults to ~/Development/cricketlegend-tutorials/P02a-your-childs-profile-and-home)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'P02a-your-childs-profile-and-home')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const STATE = process.env.JORDAN_STATE
const PHOTO = process.env.SAMPLE_PHOTO
if (!STATE || !PHOTO) throw new Error('Set JORDAN_STATE (saved session) and SAMPLE_PHOTO (the sample photo).')
const PAD = 1200
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// Demo database changes the product would make for the club (the club manager approving a request); the local demo database only.
const sql = (q) => execFileSync('docker', ['exec', 'database_db_1', 'psql', '-U', 'cricket', '-d', 'cricketlegend_platform_164', '-v', 'ON_ERROR_STOP=1', '-q', '-c', q])

// Rule 3a: dates of birth are blurred wherever they show.
const blurDob = () => {
  const run = () => {
    document.querySelectorAll('input[type=date]').forEach((e) => { e.style.filter = 'blur(7px)' })
    document.querySelectorAll('div,p,span').forEach((e) => { if (e.children.length === 0 && /^\d{1,2} \w{3} 20\d\d( \(age \d+\))?$/.test((e.textContent || '').trim())) e.style.filter = 'blur(7px)' })
  }
  setInterval(run, 250)
}
const tapMarker = () => {
  const dot = document.createElement('div')
  dot.style.cssText = 'position:fixed;z-index:2147483647;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:3px solid #e3b341;background:rgba(227,179,65,.25);pointer-events:none;opacity:0;transition:opacity .15s,transform .25s;transform:scale(.6)'
  const add = () => document.documentElement.appendChild(dot)
  if (document.documentElement) add(); else addEventListener('DOMContentLoaded', add)
  addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px' }, true)
  addEventListener('mousedown', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; dot.style.opacity = '1'; dot.style.transform = 'scale(1)' }, true)
  addEventListener('mouseup', () => { setTimeout(() => { dot.style.opacity = '0'; dot.style.transform = 'scale(.6)' }, 350) }, true)
}
const GLOW = '@keyframes tutglow{0%,100%{box-shadow:0 0 0 2px #e3b341,0 0 0 0 rgba(227,179,65,.55)}50%{box-shadow:0 0 0 3px #e3b341,0 0 22px 6px rgba(227,179,65,.55)}}'
const spotlight = async (locator) => {
  await locator.evaluate((el, css) => {
    const doc = el.ownerDocument
    // One glow at a time: the previous ones are switched off before the next is lit.
    doc.querySelectorAll('[style*="tutglow"]').forEach((e) => { e.style.animation = '' })
    if (!doc.getElementById('tutglow')) { const s = doc.createElement('style'); s.id = 'tutglow'; s.textContent = css; doc.head.appendChild(s) }
    el.style.animation = 'tutglow 1.4s ease-in-out infinite'; el.style.borderRadius = '8px'
  }, GLOW, { timeout: 4000 }).catch(() => {})
}


const browser = await chromium.launch({ headless: true })
fs.mkdirSync(path.join(here, 'clips'), { recursive: true })
async function recordCard(i, file) {
  const cdir = path.join(here, `raw-card-${i}`); fs.rmSync(cdir, { recursive: true, force: true })
  const cctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, recordVideo: { dir: cdir, size: { width: 390, height: 844 } } })
  const cpage = await cctx.newPage()
  await cpage.goto(pathToFileURL(path.join(tools, 'cards', file)).href)
  await sleep(500)
  await sleep(Math.round(durations[i] * 1000) + PAD)
  const v = cpage.video(); await cctx.close()
  fs.copyFileSync(await v.path(), path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: 0.5 }))
  console.log(`card scene ${i} recorded`)
}
await recordCard(1, 'card-title-p02a.html')
await recordCard(12, 'card-closing-p02a.html') // recorded up front, like the title card (recorded after the take it came out 1 second long)

const dir = path.join(here, 'raw-take'); fs.rmSync(dir, { recursive: true, force: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, storageState: STATE, recordVideo: { dir, size: { width: 390, height: 844 } } })
await context.addInitScript(tapMarker)
await context.addInitScript(blurDob)
// No white flash while a page loads: the document is the app's dark green from the first paint.
await context.addInitScript(() => { const paint = () => { if (document.documentElement) document.documentElement.style.background = '#0b2d1d' }; paint(); new MutationObserver(paint).observe(document, { childList: true }) })
const page = await context.newPage()
const started = Date.now()
const starts = {}
const T = (i) => Math.round(durations[i] * 1000) + PAD
async function scene(i, run) {
  let t0 = Date.now(); starts[i] = (t0 - started) / 1000
  const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w) }
  const mark = () => { t0 = Date.now(); starts[i] = (t0 - started) / 1000 }
  try { await run(at, T(i), mark) } catch (e) { console.log(`scene ${i} action failed: ${e.message.split('\n')[0]}`); process.exitCode = 1 }
  const rest = t0 + T(i) - Date.now()
  if (rest > 0) await sleep(rest)
  console.log(`scene ${i}: ${Date.now() - t0} ms (target ${T(i)})`)
}
// A short gap before each page load keeps the load out of the end of the previous scene's clip (the clip and the take drift by a fraction of a second).
const go = async (url) => { await sleep(1000); await page.goto(url) }
const tap = async (locator) => { await spotlight(locator); await sleep(350); await locator.click() }
const base = () => page.url().replace(/(\/account\/players\/[^/]+)\/.*/, '$1')

// 2. The invitation card: the phone is typed, Accept, then the confirmation.
await page.goto(`${SITE}/account`); await page.getByRole('button', { name: 'Accept' }).first().waitFor(); await sleep(800)
await scene(2, async (at, t, mark) => {
  mark()
  await at(1800); await page.getByLabel(/your phone/i).first().pressSequentially('082 555 0142', { delay: 90 })
  await at(t - 4200); await tap(page.getByRole('button', { name: 'Accept' }).first())
  await at(t - 1800); await tap(page.getByRole('button', { name: 'Yes, accept' }))
})
// 3. Riley's home appears.
await scene(3, async (at, t, mark) => {
  await page.waitForURL(/\/home/, { timeout: 20000 }); await page.getByText('RILEY HOLLIS', { exact: false }).first().waitFor(); await sleep(600)
  mark()
  await at(1200); await spotlight(page.getByText('Riley Hollis').first())
})
// 4. The Home cards, one at a time.
await scene(4, async (at) => {
  const card = (re) => page.getByText(re).first()
  await at(1500); await spotlight(card(/NEXT MATCH/i))
  await at(5500); await spotlight(card(/^SELECTED$/i))
  await at(10000); await spotlight(card(/^POLLS$/i))
  await at(13000); await spotlight(card(/^NOTIFICATIONS$/i))
})
// 5. The menu opens; the pills are circled.
await scene(5, async (at, t) => {
  await at(1000); await tap(page.getByRole('button', { name: 'Menu', exact: true }))
  await at(4500); await spotlight(page.getByRole('button', { name: /^Polls, 1 new/ }))
  await at(8000); await spotlight(page.getByRole('button', { name: /^Notifications, 1 new/ }))
})
// 6. Profile, Details: photo, then the second contact.
await scene(6, async (at, t) => {
  await at(500); await tap(page.getByRole('button', { name: /^Profile, opens/ }))
  await page.waitForURL(/\/profile/); await at(2800)
  await tap(page.getByRole('button', { name: /edit photo/i }))
  await at(4600); await page.locator('input[type=file]').setInputFiles(PHOTO)
  await at(6400); await tap(page.getByRole('button', { name: 'SAVE CHANGES' }))
  await at(8300); await page.waitForURL(/\/profile$/, { timeout: 8000 }).catch(() => {})
  await tap(page.getByRole('button', { name: 'Edit', exact: true }))
  await at(10200); await page.getByLabel('Second contact name').fill('Sam Hollis')
  await page.getByLabel('Second contact phone').fill('082 555 0188')
  await at(t - 1800); await tap(page.getByRole('button', { name: 'SAVE CHANGES' }))
})
// 7. Cricket Skills.
await scene(7, async (at, t, mark) => {
  await go(`${base()}/profile/cricket/edit`); await page.getByLabel('Batting position').waitFor(); await sleep(500)
  mark()
  const pick = async (label, option) => { await page.getByLabel(label, { exact: true }).first().click(); await page.getByRole('option', { name: option }).first().click() }
  await at(1800); await pick('Batting position', 'Top Order')
  await at(3600); await pick('Bowling arm', /Right/)
  await at(5000); await pick('Bowling type', /^Medium$/)
  await at(t - 1500); await tap(page.getByRole('button', { name: 'SAVE CHANGES' }))
})
// 8. A junior: the date of birth belongs to the club (the pencil on the photo).
await scene(8, async (at, t, mark) => {
  await go(`${base()}/profile`); await sleep(1500)
  mark()
  await at(1800); await spotlight(page.getByRole('button', { name: /edit photo/i }))
})
// 9. Someone else already looks after a child: the real Find Players screen (Avery's profile carries Jordan's email, see the reset script).
await scene(9, async (at, t, mark) => {
  await go(`${SITE}/welcome?as=parent`); await page.getByText('Ask the main contact').first().waitFor({ timeout: 15000 }); await sleep(600)
  mark()
  await at(3000); await spotlight(page.getByText(/Main contact: /))
  await at(9000); await spotlight(page.getByRole('button', { name: 'Ask the club to help' }))
})
// Avery's email is cleared so that Find Players offers the request form for a child the club has not matched (Morgan).
sql("UPDATE player_profile SET email=NULL WHERE id=md5('demo-p02a-avery-profile')::uuid")
// 10. Link another child by the phone route: avatar, Account, Link More Players, parent, Morgan's details.
await scene(10, async (at, t, mark) => {
  await go(`${base()}/profile`); await page.getByRole('button', { name: 'Account menu' }).waitFor(); await sleep(900)
  mark()
  await at(800); await tap(page.getByRole('button', { name: 'Account menu' }))
  await at(2200); await tap(page.getByRole('menuitem', { name: 'Account' }).or(page.getByText('Account', { exact: true })).first())
  await at(3800); await tap(page.getByText(/Link More Players/i).first())
  await at(5400); await tap(page.getByText(/I am a parent, guardian or cricket agent/i).first())
  await at(7200)
  await page.getByLabel('First name').pressSequentially('Morgan', { delay: 50 }); await page.getByLabel('Surname').pressSequentially('Hollis', { delay: 50 })
  await page.getByLabel(/date of birth/i).fill('2017-03-04'); await page.getByLabel(/contact number/i).fill('082 555 0142')
  await page.getByLabel('Club', { exact: true }).first().click(); await page.getByRole('option', { name: /Demo Cricket Club/ }).click()
  await page.getByLabel('Section', { exact: true }).first().click(); await page.getByRole('option', { name: /First XI/ }).first().click()
  await at(t - 1300); await tap(page.getByRole('button', { name: 'SEND REQUEST' }))
})
// The club approves the request (what the club manager does with Approve); the local demo database only.
sql("INSERT INTO person_link(account_person_id,subject_person_id,club_id,status,is_main,make_main,granted_via,granted_by_person_id,decided_at,level) VALUES ((SELECT id FROM person WHERE email='jordan.hollis@example.test'),md5('demo-p02a-morgan')::uuid,md5('demo-club')::uuid,'ACTIVE',true,false,'CLUB_APPROVAL',md5('demo-clubmanager')::uuid,now(),'CONTACT')")
sql("UPDATE link_request SET status='APPROVED' WHERE status='PENDING' AND typed_first_name='Morgan'")
// 11. Both children on the Hub.
await scene(11, async (at, t, mark) => {
  await go(`${SITE}/account`); await page.getByText(/Morgan/).first().waitFor({ timeout: 15000 }); await sleep(600)
  mark()
  await at(1500); await spotlight(page.getByText(/Morgan/).first())
})

// The last scene is followed by a tail: closing the recording cuts the end of the take, which showed as a white frame and a clipped last sentence.
await sleep(3000)
const video = page.video()
await context.close()
const file = await video.path()
for (const i of Object.keys(starts)) {
  fs.copyFileSync(file, path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: starts[i] }))
}
await browser.close()
console.log('take saved:', Object.keys(starts).length, 'scenes')
