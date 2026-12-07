// Opens a visible browser at the demo club. YOU sign in as the demo team manager (the script never sees the password).
// When you land on the Team Manager pages the signed-in session is saved to state.json and the window closes.
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import os from 'node:os'
import path from 'node:path'
const browser = await chromium.launch({ headless: false })
// DESKTOP=1 for a manager screen (1280 x 720); default is a phone. LANDING is the path to wait for after sign-in.
const desktop = process.env.DESKTOP === '1'
const context = await browser.newContext(desktop ? { viewport: { width: 1280, height: 720 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await context.newPage()
await page.goto('http://demo.localhost:5173/login')
console.log('Sign in in the browser window as the demo team manager ...')
// Poll the address instead of waitForURL: a redirect during sign-in can abort a pending navigation wait (net::ERR_ABORTED).
const landing = new RegExp(process.env.LANDING ?? '/account(/|$)')
for (const end = Date.now() + 5 * 60 * 1000; !landing.test(page.url()); ) {
  if (Date.now() > end) throw new Error('Timed out waiting for ' + landing)
  await page.waitForTimeout(500)
}
await page.waitForTimeout(2000)
console.log('Landed on', page.url())
await context.storageState({ path: path.join(process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', '01-team-manager'), 'state.json') })
console.log('Session saved to state.json')
await browser.close()
