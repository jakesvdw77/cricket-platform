// P01a "Parent Guide, 1 of 15: Getting in": ONE continuous phone take (390 x 844) of the REAL journey on the demo club, cut into scenes afterwards.
// Scene i runs for its narration plus a pause (durations.json); at(ms) schedules actions from the scene start; clips/sceneN.webm is the whole take
// with a per-scene start offset (assemble.py trims). Cards (1 and 8) are recorded in their own page.
// Before a take: Casey's session (login-capture.mjs, DESKTOP=1 LANDING=/manage TUTORIAL_DIR=<02-club-manager>), a clean demo state (no
// Jordan Hollis, no Hollis invitations, no Keycloak user for the demo address), then the invitation is sent by invite-parent.mjs
// (DEMO_PARENT_EMAIL=jordan.hollis@example.test). Mail is read from the local catcher (Mailpit). Consent is shown only when the platform has it on:
// it is not part of this video while off (docs/tutorials/plans/P01a-invited-as-a-parent.md, rule 3a would blur its body).
// Run: TUTORIAL_DIR=~/Development/cricketlegend-tutorials/P01a-parent-getting-in DEMO_PARENT_EMAIL=... node record-p01a.mjs
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'P01a-parent-getting-in')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const MAIL = 'http://localhost:8025/api/v1'
const EMAIL = process.env.DEMO_PARENT_EMAIL
if (!EMAIL) throw new Error('Set DEMO_PARENT_EMAIL (the address the invitation was sent to).')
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
await recordCard(1, 'card-title-p01a.html')

const invite = await mail('invited you to manage')
const dir = path.join(here, 'raw-take'); fs.rmSync(dir, { recursive: true, force: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, recordVideo: { dir, size: { width: 390, height: 844 } } })
await context.addInitScript(tapMarker)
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
const inboxFrameButton = () => page.frameLocator('iframe').locator('a').first()
let welcome = null

// 2. The invitation email; the button pulses; the narration ends with "Choose Open Player Hub".
await scene(2, async (at) => {
  await page.setContent(inbox(invite)); await sleep(700)
  starts[2] = (Date.now() - started) / 1000
  await at(T(2) - 3400)
  await spotlight(inboxFrameButton())
})
// 3. The button opens the sign-in page; Create an account is circled and tapped.
await scene(3, async (at, t, mark) => {
  await page.goto(hrefOf(invite, /href="([^"]+\/account)"/)); await page.waitForURL(/realms/)
  await page.getByRole('link', { name: 'Create an account' }).waitFor(); await sleep(500)
  mark()
  await at(600); await spotlight(page.getByRole('link', { name: 'Create an account' }))
  await at(4200)
  await page.getByRole('link', { name: 'Create an account' }).evaluate((el) => { el.style.animation = '' })
  await spotlight(page.locator('a,button').filter({ hasText: 'Google' }).first())
  await at(t - 1500)
  await page.locator('a,button').filter({ hasText: 'Google' }).first().evaluate((el) => { el.style.animation = '' })
  await page.getByRole('link', { name: 'Create an account' }).click()
})
// 4. The registration form: same email, name, password.
await scene(4, async (at, t, mark) => {
  await page.locator('input[name=email]').waitFor(); await sleep(400)
  mark()
  await at(500); await page.locator('input[name=email]').pressSequentially(EMAIL, { delay: 55 })
  await at(3600); await page.locator('input[name=firstName]').pressSequentially('Jordan', { delay: 70 })
  await page.locator('input[name=lastName]').pressSequentially('Hollis', { delay: 70 })
  await at(5400); await page.locator('input[name=password]').pressSequentially(PW, { delay: 40 })
  await page.locator('input[name=password-confirm]').pressSequentially(PW, { delay: 40 })
  await at(t - 1500); await page.getByRole('button', { name: 'Create an account' }).click()
})
// 5. Check your email page, then the real verification email; its button is tapped at the end.
let verify = null
await scene(5, async (at, t, mark) => {
  await page.getByText('Verify your email').first().waitFor(); await sleep(400)
  mark()
  verify = await mail('Verify your email address')
  await at(2800); await page.setContent(inbox(verify)); await sleep(300)
  await at(t - 2600); await spotlight(inboxFrameButton())
  await at(t - 900); await page.goto(hrefOf(verify, /href="([^"]*action-token[^"]*)"/))
})
// 6. Signed in: the Player Hub with the invitation card.
await scene(6, async (at, t, mark) => {
  await page.waitForURL(/\/account(\/|$)/, { timeout: 30000 })
  const card = page.getByText(/invited you to manage Riley Hollis/)
  await card.waitFor({ timeout: 20000 }); await sleep(900)
  mark()
  welcome = await mail('Welcome to Cricket Legend')
  await at(2500); await spotlight(page.getByRole('button', { name: 'Accept' }).locator('xpath=ancestor::*[contains(@class,"MuiCard-root") or contains(@class,"MuiPaper-root")][1]'))
})
// 7. The welcome email; its guides button pulses.
await scene(7, async (at, t) => {
  await page.setContent(inbox(welcome)); await sleep(700)
  starts[7] = (Date.now() - started) / 1000
  await at(2600)
  await page.frameLocator('iframe').locator('a[href*="/guides?for="]').first().evaluate((el, css) => {
    const d = el.ownerDocument; if (!d.getElementById('tutglow')) { const s = d.createElement('style'); s.id = 'tutglow'; s.textContent = css; d.head.appendChild(s) }
    el.style.animation = 'tutglow 1.4s ease-in-out infinite'
  }, GLOW).catch(() => {})
})

const video = page.video()
await context.close()
const file = await video.path()
await recordCard(8, 'card-closing-p01a.html')
for (const i of Object.keys(starts)) {
  fs.copyFileSync(file, path.join(here, 'clips', `scene${i}.webm`))
  fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: starts[i] }))
}
await browser.close()
console.log('take saved:', Object.keys(starts).length, 'scenes')
