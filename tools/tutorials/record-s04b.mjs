// S04b "Team Stats: Bowling, Fielding and Squad": a phone take (390 x 844) of the REAL Player Stats pages as Jamie Cole (adult player) on the demo club.
// Scene i runs for its narration plus a pause (durations.json); steps run at fractions of the scene so they follow the real audio lengths. Same layout as record-s01s.mjs.
// Before a take: the demo data and season generator applied (demo-seed*.sql, gen-stats-season.py), the local scratch backend and Vite running, and Jamie's session saved to state.json (login-capture.mjs).

// Run: node record-s04b.mjs   (TUTORIAL_DIR defaults to ~/Development/cricketlegend-tutorials/S04b-team-stats-bowling-fielding-squad)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
const tools = path.dirname(fileURLToPath(import.meta.url))
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', 'S04b-team-stats-bowling-fielding-squad')
const durations = JSON.parse(fs.readFileSync(path.join(here, 'durations.json'), 'utf8'))
const SITE = 'http://demo.localhost:5173'
const STATE = process.env.JAMIE_STATE ?? path.join(here, 'state.json') // saved by login-capture.mjs
const PAD = 1200
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// Demo database changes the product would make for the club (the club manager approving a request); the local demo database only.
const sql = (q) => execFileSync('docker', ['exec', 'database_db_1', 'psql', '-U', 'cricket', '-d', 'cricketlegend_platform_164', '-v', 'ON_ERROR_STOP=1', '-q', '-c', q])

// Rule 3a: dates of birth are blurred wherever they show.
const blurDob = () => {
  const run = () => {
    document.querySelectorAll('input[type=date]').forEach((e) => { e.style.filter = 'blur(7px)' })
    document.querySelectorAll('div,p,span').forEach((e) => { if (e.children.length === 0 && /^\d{1,2} \w{3} (19|20)\d\d( \(age \d+\))?$/.test((e.textContent || '').trim())) e.style.filter = 'blur(7px)' })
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




// Jamie's Hub address holds a key that changes when his link is re-created, so it is read from where /account lands.
let HUB = `${SITE}/account/players/unknown`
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
await recordCard(1, 'card-title-s04b.html')
await recordCard(10, 'card-closing-s04b.html')

// One take per login. Scene i runs for its narration plus a pause; at(ms) schedules actions from the scene start.
async function take(name, stateFile, run) {
  const dir = path.join(here, `raw-${name}`); fs.rmSync(dir, { recursive: true, force: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, storageState: stateFile, recordVideo: { dir, size: { width: 390, height: 844 } } })
  await context.addInitScript(tapMarker)
  await context.addInitScript(blurDob)
  await context.addInitScript(() => { const paint = () => { if (document.documentElement) document.documentElement.style.background = '#0b2d1d' }; paint(); new MutationObserver(paint).observe(document, { childList: true }) })
  const page = await context.newPage()
  const started = Date.now()
  const starts = {}
  const T = (i) => Math.round(durations[i] * 1000) + PAD
  async function scene(i, play) {
    let t0 = Date.now(); starts[i] = (t0 - started) / 1000
    const at = async (ms) => { const w = t0 + ms - Date.now(); if (w > 0) await sleep(w) }
    const mark = () => { t0 = Date.now(); starts[i] = (t0 - started) / 1000 }
    try { await play(at, T(i), mark) } catch (e) { console.log(`scene ${i} action failed: ${e.message.split('\n')[0]}`); process.exitCode = 1 }
    const rest = t0 + T(i) - Date.now()
    if (rest > 0) await sleep(rest)
    console.log(`scene ${i}: ${Date.now() - t0} ms (target ${T(i)})`)
  }
  const tap = async (locator) => { await spotlight(locator); await sleep(350); await locator.click() }
  const go = async (route, ready) => { await page.goto(`${HUB}/${route}`); await ready.first().waitFor(); await sleep(700) }
  try { await run({ page, scene, tap, go }) } finally {
    const video = page.video()
    await context.close()
    const file = await video.path()
    for (const i of Object.keys(starts)) {
      fs.copyFileSync(file, path.join(here, 'clips', `scene${i}.webm`))
      fs.writeFileSync(path.join(here, 'clips', `scene${i}.json`), JSON.stringify({ start: starts[i] }))
    }
    console.log(`${name} take saved:`, Object.keys(starts).length, 'scenes')
  }
}

await take('jamie', STATE, async ({ page, scene, tap, go }) => {
  await page.goto(`${SITE}/account`); await page.waitForURL(/\/account\/players\//); HUB = page.url().replace(/(\/account\/players\/[^/]+)\/.*/, '$1')
  const tabLike = (name) => page.getByRole('tab', { name, exact: true }).or(page.getByRole('link', { name, exact: true })).or(page.getByRole('button', { name, exact: true })).first()
  const card = (id) => page.getByTestId(`card-team.${id}`)
  const flipBtn = (id) => page.getByTestId(`card-team.${id}-flip-card-flip`)
  const show = async (id) => { await card(id).evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' })); await sleep(900); await spotlight(card(id)) }
  // The flip button covers the whole card, and on some cards (Overs Bowled) match links sit on top of its middle, so the click goes to its bottom-right corner, where the FLIP label is (the top-left of a tall card can sit behind the sticky page header).
  const flip = async (id) => { await spotlight(card(id)); await sleep(350); const box = await flipBtn(id).boundingBox(); await flipBtn(id).click({ force: true, position: { x: box.width - 14, y: box.height - 10 } }) }
  // Timings are fractions of the scene (narration plus pause), so they follow the real audio lengths in durations.json.
  // A scene is a list of steps: [fraction, action]. Each runs at its fraction of the scene.
  const run = (steps) => async (at, t, mark) => { mark(); for (const [f, act] of steps) { await at(Math.round(f * (t - PAD))); await act() } }

  await go('stats/teams', page.getByText('Team Stats').first())
  // 2. Bowling: Team Bowling, flipped.
  await tap(tabLike('Bowling')).catch(() => {})
  await scene(2, run([[0.04, () => show('bowling-card')], [0.75, () => flip('bowling-card')], [0.94, () => flip('bowling-card')]]))
  // 3. Runs Conceded By Match, flipped.
  await scene(3, run([[0.04, () => show('conceded-by-match')], [0.65, () => flip('conceded-by-match')], [0.94, () => flip('conceded-by-match')]]))
  // 4. How Your Team Takes Wickets (flipped), Where The Wickets Come From (flipped).
  await scene(4, run([[0.04, () => show('wicket-types')], [0.3, () => flip('wicket-types')], [0.45, () => flip('wicket-types')], [0.52, () => show('wickets-from')], [0.8, () => flip('wickets-from')], [0.95, () => flip('wickets-from')]]))
  // 5. Extras Given (flipped), Wickets At Each Venue (flipped).
  await scene(5, run([[0.04, () => show('extras-given')], [0.45, () => flip('extras-given')], [0.58, () => flip('extras-given')], [0.64, () => show('bowling-venues')], [0.85, () => flip('bowling-venues')], [0.97, () => flip('bowling-venues')]]))
  // 6. Fielding: Fielding Dismissals (flipped), Catches By Fielder (flipped).
  await tap(tabLike('Fielding')).catch(() => {})
  await scene(6, run([[0.04, () => show('fielding')], [0.25, () => flip('fielding')], [0.38, () => flip('fielding')], [0.45, () => show('catches-by-fielder')], [0.65, () => flip('catches-by-fielder')], [0.95, () => flip('catches-by-fielder')]]))
  // 7. Squad: Squad Depth, flipped.
  await tap(tabLike('Squad')).catch(() => {})
  await scene(7, run([[0.04, () => show('squad')], [0.7, () => flip('squad')], [0.94, () => flip('squad')]]))
  // 8. Close Games And Margins, flipped.
  await scene(8, run([[0.04, () => show('close-games')], [0.6, () => flip('close-games')], [0.94, () => flip('close-games')]]))
  // 9. Toss And Head To Head, flipped.
  await scene(9, run([[0.04, () => show('toss-head-to-head')], [0.4, () => flip('toss-head-to-head')], [0.94, () => flip('toss-head-to-head')]]))
})
await browser.close()
