// Demo data step: the demo club manager (Casey Fielding) invites the demo parent as MAIN agent of the made-up junior Riley Hollis,
// through the real manager screens, so the backend sends the real invitation email (nothing is written to the database by hand).
// Needs: demo seed run, scratch backend (9082) and Vite (5173) up, and Casey's saved session (state.json from
//   `DESKTOP=1 LANDING=/manage TUTORIAL_DIR=~/Development/cricketlegend-tutorials/02-club-manager node ../login-capture.mjs`).
// Run:  cd tools/tutorials && source ~/.nvm/nvm.sh && nvm use 22.12.0 && node demo/invite-parent.mjs
// The invitation form takes an email address only (no first or last name field), so none is entered.
import { chromium } from '../../../ui/node_modules/playwright/index.mjs'
import os from 'node:os'
import path from 'node:path'
const SITE = 'http://demo.localhost:5173'
const PARENT = process.env.DEMO_PARENT_EMAIL
if (!PARENT) throw new Error('Set DEMO_PARENT_EMAIL to the demo parent address (an address you control, or any address when mail goes to a local catcher).')
const here = process.env.TUTORIAL_DIR ?? path.join(os.homedir(), 'Development', 'cricketlegend-tutorials', '02-club-manager')
const shot = (n) => path.join(process.env.SHOT_DIR ?? os.tmpdir(), `invite-parent-${n}.png`)

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: path.join(here, 'state.json') })
const page = await context.newPage()
try {
  await page.goto(`${SITE}/manage/players`)
  await page.waitForTimeout(3000)
  if (/\/login|auth\./.test(page.url()) || /realms/.test(page.url())) throw new Error('Session expired (redirected to login): rerun login-capture.mjs')
  await page.getByText('Riley Hollis').first().waitFor({ timeout: 20000 })
  await page.screenshot({ path: shot(1) })
  await page.getByText('Riley Hollis').first().click()
  await page.waitForURL(/\/manage\/players\/[0-9a-f-]{36}/, { timeout: 15000 })
  const field = page.getByLabel('Invite an email as main contact')
  await field.waitFor({ timeout: 20000 })
  await field.scrollIntoViewIfNeeded()
  await field.fill(PARENT)
  await page.screenshot({ path: shot(2) })
  await page.getByRole('button', { name: 'Invite as main contact' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.waitFor()
  await dialog.getByRole('button', { name: 'Send invitation' }).click()
  await page.getByText('Pending').first().waitFor({ timeout: 20000 })
  await page.screenshot({ path: shot(3) })
  console.log(`Invitation sent to ${PARENT} for Riley Hollis`)
} catch (e) {
  console.log('FAILED:', e.message.split('\n')[0]); await page.screenshot({ path: shot('fail') }).catch(() => {}); process.exitCode = 1
} finally { await browser.close() }
