import { expect } from 'vitest'

// docs/specs/165 acceptance 3 and 5: nothing in the Match Scorer view may offer a call, show a number or print a sheet, and no plan or note
// text may appear. Asserted over a rendered container, so a new element that slips in fails every page test that calls it.
export function expectNoContactSurface(container: HTMLElement = document.body): void {
  expect(container.querySelector('a[href^="tel:"]')).toBeNull()
  expect(container.querySelector('[href*="tel:"]')).toBeNull()
  expect(container.querySelector('[data-testid="call-button"]')).toBeNull()
  expect(container.querySelector('[data-testid="PhoneIcon"]')).toBeNull()
  expect(container.querySelector('[data-testid="contact-option"]')).toBeNull()
  const text = container.textContent ?? ''
  expect(text).not.toMatch(/Print Team Sheet/i)
  expect(text).not.toMatch(/Call Number|No number|contact number/i)
  expect(text).not.toMatch(/Bowling Plan|Notes From The Club|Squad/i)
  expect(text).not.toMatch(/082 111 2222/)
  for (const button of Array.from(container.querySelectorAll('button, a, [role="button"]'))) {
    expect(`${button.textContent} ${button.getAttribute('aria-label') ?? ''}`).not.toMatch(/\b(call|phone|contact|print)\b/i)
  }
}
