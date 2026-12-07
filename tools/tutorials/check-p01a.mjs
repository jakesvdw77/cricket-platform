// Check mode for P01a (journey J1: an existing player, no agent linked, the parent invited by the club). It walks the REAL journey
// on the local demo club with a throwaway parent address and ASSERTS each step (docs/standards/tutorials.md rule 3a: nothing is blurred here).
// Needs: scratch backend (9082), Vite (5173), local Keycloak with its mail going to Mailpit (8025), the demo seed run, Casey's saved session
// (login-capture.mjs, DESKTOP=1 LANDING=/manage TUTORIAL_DIR=<02-club-manager>), and Riley Hollis with no agent linked.
// Run:  cd tools/tutorials && source ~/.nvm/nvm.sh && nvm use 22.12.0 && node check-p01a.mjs   (screenshots go to $SHOT_DIR or the temp folder)
import { chromium } from '../../ui/node_modules/playwright/index.mjs'
import { execFileSync } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
const SITE = 'http://demo.localhost:5173'
const MAIL = 'http://localhost:8025/api/v1'
const SHOTS = process.env.SHOT_DIR ?? os.tmpdir()
const EMAIL = `p01a.${Date.now()}@example.test` // throwaway; mail never leaves the local catcher
const PW = `Chk-${Math.random().toString(36).slice(2, 10)}!9A` // generated per run, never printed or stored
let failed = 0
const check = (ok, what) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`); if (!ok) failed++ }
const mail = async (subject) => {
  for (let i = 0; i < 30; i++) {
    const d = await (await fetch(`${MAIL}/messages`)).json()
    const m = d.messages.find((x) => x.To[0].Address === EMAIL && x.Subject.includes(subject))
    if (m) return await (await fetch(`${MAIL}/message/${m.ID}`)).json()
    await new Promise((r) => setTimeout(r, 1000))
  }
  return null
}
// 1. Casey (club manager) invites the parent as main contact of Riley Hollis, through the real manager screens.
execFileSync('node', [path.join(path.dirname(new URL(import.meta.url).pathname), 'demo', 'invite-parent.mjs')], { env: { ...process.env, DEMO_PARENT_EMAIL: EMAIL }, stdio: 'inherit' })
const invite = await mail('invited you to manage Riley Hollis')
check(Boolean(invite), 'the invitation email arrives')
check(/parent, guardian or cricket agent/.test(invite?.HTML ?? '') && /you become the main contact/.test(invite?.HTML ?? ''), 'the invitation says who it is for and what accepting means')
check(/This invitation expires on/.test(invite?.HTML ?? ''), 'the invitation shows its expiry')
check((invite?.HTML ?? '').includes(EMAIL) && /must be the address this email was sent to/.test(invite?.HTML ?? ''), 'the invitation names the address to register with')
check(/Watch the short guide/.test(invite?.HTML ?? '') && /\/guides\?for=parent/.test(invite?.HTML ?? ''), 'the invitation links the parent guide for newcomers')
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const p = await ctx.newPage()
const shot = (n) => p.screenshot({ path: path.join(SHOTS, `p01a-${n}.png`) })
// 2. The button, then Create an account.
await p.goto((invite.HTML.match(/href="([^"]+\/account)"/) ?? [])[1]); await p.waitForURL(/realms/)
check(await p.getByRole('link', { name: 'Create an account' }).isVisible(), 'the sign-in page offers Create an account')
await shot('1-sign-in'); await p.getByRole('link', { name: 'Create an account' }).click()
await p.fill('input[name=email]', EMAIL); await p.fill('input[name=password]', PW); await p.fill('input[name=password-confirm]', PW)
await p.fill('input[name=firstName]', 'Jordan'); await p.fill('input[name=lastName]', 'Hollis'); await shot('2-register')
await p.getByRole('button', { name: 'Create an account' }).click()
check(await p.getByText('Verify your email').first().isVisible(), 'the verify your email page shows')
await shot('3-verify-page')
// 3. The verification email and its link.
const verify = await mail('Verify your email address')
check(Boolean(verify), 'the verification email arrives')
await p.goto(((verify?.HTML ?? '').match(/href="([^"]*action-token[^"]*)"/) ?? [])[1]?.replace(/&amp;/g, '&'))
// 4. Consent (only when the platform has it switched on; spec 168): read and assert the REAL text, tick both, accept.
await p.waitForTimeout(2500)
if (/\/consent/.test(p.url())) {
  const body = (await p.getByTestId('consent-body').innerText().catch(() => '')) || ''
  check(body.length > 200, 'the consent wording loads (real text asserted, not shown on video)')
  await shot('4-consent')
  await p.getByRole('checkbox').nth(0).check(); await p.getByRole('checkbox').nth(1).check()
  await p.getByRole('button', { name: /Accept And Continue/i }).click(); await p.waitForTimeout(2500)
}
// 5. The first screen: the Player Hub with the invitation card, no extra clicks.
await p.waitForURL(/\/account(\/|$)/, { timeout: 20000 })
check(await p.getByText(/invited you to manage Riley Hollis/).isVisible(), 'the Hub shows the invitation card')
check(await p.getByRole('button', { name: 'Accept' }).isVisible(), 'the card has Accept')
check(await p.getByText(/main contact for Riley \(parent, guardian or cricket agent\)/).isVisible(), 'the card says who the person would be')
await shot('5-hub-invitation')
// 6. The welcome email, sent once at the first sign-in.
const welcome = await mail('Welcome to Cricket Legend')
check(Boolean(welcome), 'the welcome email arrives')
const welcomeText = (welcome?.HTML ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
check(/Hi Jordan ?,/.test(welcomeText) && /\/guides\?for=parent/.test(welcome?.HTML ?? ''), 'the welcome greets by first name and links the parent guides')
check(/\?login=1/.test(welcome?.HTML ?? ''), 'the welcome button opens the front page Log in dialog')
check(/\/guides(?!\?)/.test((welcome?.HTML ?? '').replace(/\?for=parent/g, '')) && !/\bRiley\b|Demo Cricket Club/.test(welcomeText), 'the welcome shows the written-out guides address and no child or club names')
// 7. Accept (two-step) and land on the player's Home.
await p.getByRole('button', { name: 'Accept' }).click()
check(await p.getByText(/Accept and become the main contact for Riley Hollis/).isVisible(), 'accepting asks for confirmation')
await shot('6-confirm'); await p.getByRole('button', { name: 'Yes, accept' }).click()
await p.waitForURL(/\/account\/players\//, { timeout: 20000 })
await p.getByText('Riley Hollis').first().waitFor({ timeout: 20000 }).catch(() => {})
check(await p.getByText('Riley Hollis').first().isVisible().catch(() => false), "after accepting, Riley's Home opens")
await shot('7-player-home')
await browser.close()
console.log(failed ? `${failed} check(s) FAILED` : 'All checks passed')
process.exitCode = failed ? 1 : 0
