// P01p "Joining as a player" and P02p "Find yourself": ONE continuous phone take (390 x 844) of the REAL journey as Jamie Cole on the demo club, cut into two videos.
// P01p scenes 2 to 5: the club's address, Create an account, the verification email, I Am A Player. P02p scenes 2 to 6: the request form, the section, thank you,
// the club approves (the demo database), the player's own Hub. Scene i runs for its narration plus a pause (durations.json of each folder); at(ms) schedules actions
// from the scene start; clips/sceneN.webm is the whole take with a per-scene start offset (assemble.py trims). Cards (P01p 1 and 6, P02p 1) are their own pages.
// Before a take: the local scratch backend, Vite, Keycloak and Mailpit running, demo seeds applied (demo-sections.sql, demo-seed-stats-season.sql ...), then
// `demo/demo-reset-player-jamie.sh` (removes Jamie's login and account, keeps the player record). At the end the saved session goes to P00p-welcome-players/state.json.
// Run: node record-p01p-p02p.mjs   (folders default to ~/Development/cricketlegend-tutorials/P01p-joining-as-a-player and P02p-find-yourself)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(os.homedir(), 'Development', 'cricketlegend-tutorials')
const V = { p01p: path.join(root, 'P01p-joining-as-a-player'), p02p: path.join(root, 'P02p-find-yourself') }
const durations = Object.fromEntries(Object.entries(V).map(([k, d]) => [k, JSON.parse(fs.readFileSync(path.join(d, 'durations.json'), 'utf8'))]))
const SITE = 'http://demo.localhost:5173'
const MAIL = 'http://localhost:8025/api/v1'
const EMAIL = 'jakesvdw77+player-demo@gmail.com'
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
    document.querySelectorAll('div,p,span').forEach((e) => { if (e.children.length === 0 && /^\d{1,2} \w{3} (19|20)\d\d( \(age \d+\))?$/.test((e.textContent || '').trim())) e.style.filter = 'blur(7px)' })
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
for (const d of Object.values(V)) fs.mkdirSync(path.join(d, 'clips'), { recursive: true })
async function recordCard(v, i, file) {
  const cdir = path.join(V[v], `raw-card-${i}`); fs.rmSync(cdir, { recursive: true, force: true })
  const cctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, recordVideo: { dir: cdir, size: { width: 390, height: 844 } } })
  const cpage = await cctx.newPage()
  await cpage.goto(pathToFileURL(path.join(tools, 'cards', file)).href)
  await sleep(500)
  await sleep(Math.round(durations[v][i] * 1000) + PAD)
  const vid = cpage.video(); await cctx.close()
  fs.copyFileSync(await vid.path(), path.join(V[v], 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(V[v], 'clips', `scene${i}.json`), JSON.stringify({ start: 0.5 }))
  console.log(`card ${v} scene ${i} recorded`)
}
await recordCard('p01p', 1, 'card-title-p01p.html')
await recordCard('p01p', 6, 'card-closing-p01p.html')
await recordCard('p02p', 1, 'card-title-p02p.html')

const dir = path.join(root, 'P01p-joining-as-a-player', 'raw-take'); fs.rmSync(dir, { recursive: true, force: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, recordVideo: { dir, size: { width: 390, height: 844 } } })
await context.addInitScript(tapMarker)
await context.addInitScript(blurDob)
await context.addInitScript(() => { const paint = () => { if (document.documentElement) document.documentElement.style.background = '#0b2d1d' }; paint(); new MutationObserver(paint).observe(document, { childList: true }) })
const page = await context.newPage()
const started = Date.now()
const starts = { p01p: {}, p02p: {} }
async function scene(v, i, run) {
  const T = Math.round(durations[v][i] * 1000) + PAD
  let t0 = Date.now(); starts[v][i] = (t0 - started) / 1000
  const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w) }
  const mark = () => { t0 = Date.now(); starts[v][i] = (t0 - started) / 1000 }
  try { await run(at, T, mark) } catch (e) { console.log(`scene ${v}/${i} action failed: ${e.message.split('\n').slice(0, 3).join(' | ')}`); process.exitCode = 1 }
  const rest = t0 + T - Date.now()
  if (rest > 0) await sleep(rest)
  console.log(`scene ${v}/${i}: ${Date.now() - t0} ms (target ${T})`)
}
const tap = async (locator) => { await spotlight(locator); await sleep(350); await locator.click() }
const inboxFrameButton = () => page.frameLocator('iframe').locator('a').first()

// P01p 2. The club's address, signed out: the sign-in page; Create an account is circled and tapped.
await page.goto(`${SITE}/account`); await page.waitForURL(/realms/); await page.getByRole('link', { name: 'Create an account' }).waitFor(); await sleep(500)
await scene('p01p', 2, async (at, t, mark) => {
  mark()
  const google = page.locator('a,button').filter({ hasText: 'Google' }).first()
  await at(5200); await spotlight(google)
  await at(9000); await google.evaluate((el) => { el.style.animation = '' }); await spotlight(page.getByRole('link', { name: 'Create an account' }))
  await at(t - 1500); await page.getByRole('link', { name: 'Create an account' }).click()
})
// P01p 3. The registration form.
await scene('p01p', 3, async (at, t, mark) => {
  await page.locator('input[name=email]').waitFor(); await sleep(400)
  mark()
  await at(300); await page.locator('input[name=email]').pressSequentially(EMAIL, { delay: 40 })
  await at(2800); await page.locator('input[name=password]').pressSequentially(PW, { delay: 30 })
  await page.locator('input[name=password-confirm]').pressSequentially(PW, { delay: 30 })
  await at(4800); await page.locator('input[name=firstName]').pressSequentially('Jamie', { delay: 60 })
  await page.locator('input[name=lastName]').pressSequentially('Cole', { delay: 60 })
  await at(t - 800); await page.getByRole('button', { name: 'Create an account' }).click()
})
// P01p 4. The verification email and its link.
let verify = null
await scene('p01p', 4, async (at, t, mark) => {
  await page.getByText('Verify your email').first().waitFor(); await sleep(400)
  mark()
  verify = await mail('Verify your email address')
  await at(1800); await page.setContent(inbox(verify)); await sleep(300)
  await at(t - 2600); await spotlight(inboxFrameButton())
  await at(t - 900); await page.goto(hrefOf(verify, /href="([^"]*action-token[^"]*)"/))
})
// P01p 5. Find Yourself Or Your Child: I Am A Player, and the Check Again note for staff.
await scene('p01p', 5, async (at, t, mark) => {
  await page.waitForURL(/\/welcome/, { timeout: 30000 })
  const player = page.getByText(/I am a player/i).first()
  await player.waitFor(); await sleep(900)
  mark()
  await at(1800); await spotlight(player)
  await at(5200); await spotlight(page.getByRole('button', { name: /Check Again/i }))
  await at(t - 1200); await player.evaluate((el) => { el.style.animation = '' }); await tap(player)
  await page.getByLabel('First name').waitFor()
})
// P02p 2. The request form: name and club already filled in; the date of birth and a contact number.
await scene('p02p', 2, async (at, t, mark) => {
  await sleep(300); mark()
  await at(500); await spotlight(page.getByLabel('First name'))
  await at(4200); await spotlight(page.getByLabel('Club', { exact: true }).first())
  await at(8200); await page.getByLabel(/date of birth/i).fill('1992-05-23')
  await at(11000); await page.getByLabel(/contact number/i).fill('082 555 0110')
})
// P02p 3. The section list (lowest level, Not sure), then Send Request.
await scene('p02p', 3, async (at, t, mark) => {
  mark()
  await at(1500); await page.getByLabel('Section', { exact: true }).first().click()
  await at(7800); await spotlight(page.getByRole('option', { name: 'Not sure' }))
  await at(10200); await page.getByRole('option', { name: /Open Sides › Men/ }).click()
  await at(t - 900); await tap(page.getByRole('button', { name: 'SEND REQUEST' }))
})
// P02p 4. Thank you, then My Requests.
await scene('p02p', 4, async (at, t, mark) => {
  await page.getByText(/THANKS, THE CLUB WILL/i).first().waitFor(); await sleep(500)
  mark()
  await at(2500); await tap(page.getByRole('button', { name: 'See my requests' }))
})
// The club approves the request (what the club manager does with Approve); the local demo database only.
sql(`INSERT INTO person_link(account_person_id,subject_person_id,club_id,status,is_main,make_main,granted_via,granted_by_person_id,decided_at,level)
  SELECT lr.account_person_id, pp.person_id, lr.club_id, 'ACTIVE', true, false, 'CLUB_APPROVAL', md5('demo-clubmanager')::uuid, now(), 'CONTACT'
  FROM link_request lr JOIN person a ON a.id=lr.account_person_id, player_profile pp JOIN person p ON p.id=pp.person_id
  WHERE a.email='${EMAIL}' AND lr.status='PENDING' AND p.first_name='Jamie' AND p.last_name='Cole' AND pp.club_id=md5('demo-club')::uuid`)
sql(`UPDATE link_request SET status='APPROVED', decided_by_person_id=md5('demo-clubmanager')::uuid, decided_at=now(),
  resolved_subject_person_id=(SELECT pp.person_id FROM player_profile pp JOIN person p ON p.id=pp.person_id WHERE p.first_name='Jamie' AND p.last_name='Cole' AND pp.club_id=md5('demo-club')::uuid)
  WHERE status='PENDING' AND account_person_id=(SELECT id FROM person WHERE email='${EMAIL}')`)
// P02p 5. Back in: the app opens on the player's own Hub.
await scene('p02p', 5, async (at, t, mark) => {
  await sleep(1000); await page.goto(`${SITE}/account`); await page.getByText('JAMIE COLE', { exact: false }).first().waitFor({ timeout: 20000 }); await sleep(600)
  mark()
  await at(1500); await spotlight(page.getByText('JAMIE COLE', { exact: false }).first())
})
// P02p 6. Her own record: the polls and the next match.
await scene('p02p', 6, async (at, t, mark) => {
  mark()
  await at(900); await spotlight(page.getByText(/^POLLS$/i).first())
  await at(3200); await spotlight(page.getByText(/^NEXT MATCH$/i).first())
})

await sleep(3000)
fs.mkdirSync(path.join(root, 'P00p-welcome-players'), { recursive: true })
await context.storageState({ path: path.join(root, 'P00p-welcome-players', 'state.json') }) // Jamie's session, for the welcome video's Hub scenes
const video = page.video()
await context.close()
const file = await video.path()
for (const [v, map] of Object.entries(starts)) for (const [i, s] of Object.entries(map)) {
  fs.copyFileSync(file, path.join(V[v], 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(V[v], 'clips', `scene${i}.json`), JSON.stringify({ start: s }))
}
await browser.close()
console.log('take saved')
