// P01b "Parent Guide 1 (no invitation): New to the club": ONE continuous phone take (390 x 844) of the REAL journey on the demo club, cut into scenes afterwards.
// Scene i runs for its narration plus a pause (durations.json); at(ms) schedules actions from the scene start; clips/sceneN.webm is the whole take
// with a per-scene start offset (assemble.py trims). Cards (1 and 8) are recorded in their own page.
// Before a take: Casey's session (login-capture.mjs, DESKTOP=1 LANDING=/manage TUTORIAL_DIR=<02-club-manager>), a clean demo state (no
// Jordan Hollis, no Hollis invitations, no Keycloak user for the demo address), then the invitation is sent by invite-parent.mjs
// (DEMO_PARENT_EMAIL=jordan.hollis@example.test). Mail is read from the local catcher (Mailpit). Consent is shown only when the platform has it on:
// it is not part of this video while off (docs/tutorials/plans/P01a-invited-as-a-parent.md, rule 3a would blur its body).
// Run: TUTORIAL_DIR=~/Development/cricketlegend-tutorials/P01b-new-to-the-club DEMO_PARENT_EMAIL=... node record-p01b.mjs
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'P01b-new-to-the-club')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const MAIL = 'http://localhost:8025/api/v1'
const EMAIL = 'taylor.brooks@example.test'
const PW = `Cl-${Math.random().toString(36).slice(2, 10)}!7Q` // generated per take, typed into the local demo app only, never printed
const PAD = 1200
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const mail = async (subject) => {
  for (let i = 0; i < 40; i++) {
    const d = await (await fetch(`${MAIL}/messages`)).json()
    const m = d.messages.find((x) => x.To[0].Address === EMAIL && x.Subject.includes(subject))
    if (m) return await (await fetch(`${MAIL}/message/${m.ID}`)).json()
    await sleep(1000)
  }
  throw new Error(`no email with subject containing "${subject}"`)
}
// The real email, shown in a simple inbox frame (like the team manager guide's email card, but from the real message).
const inbox = (m) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>
html,body{margin:0;height:100%;background:#f4f6f5;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#14231c}
.bar{background:#fff;border-bottom:1px solid #dee6e1;padding:14px 16px}.bar small{color:#52655c;font-size:13px}
.bar div{font-size:18px;font-weight:700;margin-top:4px;line-height:1.25}.bar span{display:inline-block;margin-top:6px;font-size:13px;color:#52655c}
iframe{border:0;width:520px;height:calc((100% - 96px) / .75);display:block;transform:scale(.75);transform-origin:0 0}</style>
<div class="bar"><small>Inbox</small><div>${m.Subject.replace(/</g, '&lt;')}</div><span>Cricket Legend &lt;support@cricketlegend.co.za&gt;</span></div>
<iframe srcdoc="${m.HTML.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"></iframe>`
const hrefOf = (m, re) => (m.HTML.match(re) ?? [])[1]?.replace(/&amp;/g, '&')

// Rule 3a: dates of birth are blurred wherever they show.
const blurDob = () => {
  const run = () => {
    document.querySelectorAll('input[type=date]').forEach((e) => { e.style.filter = 'blur(7px)' })
    document.querySelectorAll('div,p,span').forEach((e) => { if (e.children.length === 0 && /^\d{1,2} \w{3} 20\d\d( \(age \d+\))?$/.test((e.textContent || '').trim())) e.style.filter = 'blur(7px)' })
  }
  setInterval(run, 250)
}
const sql = (q) => execFileSync('docker', ['exec', 'database_db_1', 'psql', '-U', 'cricket', '-d', 'cricketlegend_platform_164', '-v', 'ON_ERROR_STOP=1', '-q', '-c', q])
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
await recordCard(1, 'card-title-p01b.html')
await recordCard(9, 'card-closing-p01b.html')

const dir = path.join(here, 'raw-take'); fs.rmSync(dir, { recursive: true, force: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, recordVideo: { dir, size: { width: 390, height: 844 } } })
await context.addInitScript(tapMarker)
await context.addInitScript(blurDob)
await context.addInitScript(() => { const paint = () => { if (document.documentElement) document.documentElement.style.background = '#0b2d1d' }; paint(); new MutationObserver(paint).observe(document, { childList: true }) })
const page = await context.newPage()
const started = Date.now()
const starts = {}
const T = (i) => Math.round(durations[i] * 1000) + PAD
async function scene(i, run) {
  let t0 = Date.now(); starts[i] = (t0 - started) / 1000
  const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w) }
  const mark = () => { t0 = Date.now(); starts[i] = (t0 - started) / 1000 }
  try { await run(at, T(i), mark) } catch (e) { console.log(`scene ${i} action failed: ${e.message.split('\n').slice(0, 3).join(' | ')}`); process.exitCode = 1 }
  const rest = t0 + T(i) - Date.now()
  if (rest > 0) await sleep(rest)
  console.log(`scene ${i}: ${Date.now() - t0} ms (target ${T(i)})`)
}
const go = async (url) => { await sleep(1000); await page.goto(url) }
const tap = async (locator) => { await spotlight(locator); await sleep(350); await locator.click() }
const inboxFrameButton = () => page.frameLocator('iframe').locator('a').first()

// 2. Sign-in page: Create an account is circled and tapped.
await page.goto(`${SITE}/account`); await page.waitForURL(/realms/); await page.getByRole('link', { name: 'Create an account' }).waitFor(); await sleep(500)
await scene(2, async (at, t, mark) => {
  mark()
  const google = page.locator('a,button').filter({ hasText: 'Google' }).first()
  await at(2600); await spotlight(google)
  await at(t - 5200); await google.evaluate((el) => { el.style.animation = '' }); await spotlight(page.getByRole('link', { name: 'Create an account' }))
  await at(t - 1500); await page.getByRole('link', { name: 'Create an account' }).click()
})
// 3. The registration form.
await scene(3, async (at, t, mark) => {
  await page.locator('input[name=email]').waitFor(); await sleep(400)
  mark()
  await at(400); await page.locator('input[name=email]').pressSequentially(EMAIL, { delay: 50 })
  await at(2500); await page.locator('input[name=password]').pressSequentially(PW, { delay: 35 })
  await page.locator('input[name=password-confirm]').pressSequentially(PW, { delay: 35 })
  await at(4300); await page.locator('input[name=firstName]').pressSequentially('Taylor', { delay: 60 })
  await page.locator('input[name=lastName]').pressSequentially('Brooks', { delay: 60 })
  await at(t - 800); await page.getByRole('button', { name: 'Create an account' }).click()
})
// 4. The verification email and its link.
let verify = null
await scene(4, async (at, t, mark) => {
  await page.getByText('Verify your email').first().waitFor(); await sleep(400)
  mark()
  verify = await mail('Verify your email address')
  await at(1800); await page.setContent(inbox(verify)); await sleep(300)
  await at(t - 2600); await spotlight(inboxFrameButton())
  await at(t - 900); await page.goto(hrefOf(verify, /href="([^"]*action-token[^"]*)"/))
})
// 5. Welcome: I am a parent.
await scene(5, async (at, t, mark) => {
  await page.waitForURL(/\/welcome/, { timeout: 30000 })
  const parent = page.getByText(/I am a parent, guardian or cricket agent/i).first()
  await parent.waitFor(); await sleep(900)
  mark()
  await at(1800); await spotlight(parent)
  await at(t - 3800); await parent.click()
  await page.getByLabel('First name').waitFor()
})
// 6. The request form for Quinn.
await scene(6, async (at, t, mark) => {
  await sleep(300); mark()
  await at(300); await page.getByLabel('First name').pressSequentially('Quinn', { delay: 55 }); await page.getByLabel('Surname').pressSequentially('Brooks', { delay: 55 })
  await at(2600); await page.getByLabel(/date of birth/i).fill('2016-08-19'); await page.getByLabel(/contact number/i).fill('082 555 0177')
  await at(4200); await page.getByLabel('Club', { exact: true }).first().click(); await page.getByRole('option', { name: /Demo Cricket Club/ }).click()
  await page.getByLabel('Section', { exact: true }).first().click(); await page.getByRole('option', { name: /First XI/ }).first().click()
  await at(t - 1800); await spotlight(page.getByText('The club checks every request before anyone is linked.').first())
  await at(t - 700); await tap(page.getByRole('button', { name: 'SEND REQUEST' }))
})
// 7. Thank you, then My Requests.
await scene(7, async (at, t, mark) => {
  await page.getByText(/THANKS, THE CLUB WILL/i).first().waitFor(); await sleep(500)
  mark()
  await at(2500); await tap(page.getByRole('button', { name: 'See my requests' }))
  await at(t - 1500)
})
// The club approves the request (what the club manager does with Approve); the local demo database only.
sql("INSERT INTO person_link(account_person_id,subject_person_id,club_id,status,is_main,make_main,granted_via,granted_by_person_id,decided_at,level) VALUES ((SELECT id FROM person WHERE email='taylor.brooks@example.test'),md5('demo-p01b-quinn')::uuid,md5('demo-club')::uuid,'ACTIVE',true,false,'CLUB_APPROVAL',md5('demo-clubmanager')::uuid,now(),'CONTACT')")
sql("UPDATE link_request SET status='APPROVED' WHERE status='PENDING' AND typed_first_name='Quinn'")
// 8. The Player Hub with Quinn.
await scene(8, async (at, t, mark) => {
  await go(`${SITE}/account`); await page.getByText(/Quinn/).first().waitFor({ timeout: 15000 }); await sleep(600)
  mark()
  await at(1500); await spotlight(page.getByText(/Quinn/).first())
})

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
