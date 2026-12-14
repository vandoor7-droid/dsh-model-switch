import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('../../src/client/picker/PlanReviewCard.module.css', import.meta.url), 'utf8')
// The stylesheet is checked in with the platform line endings of the checkout;
// the width budget is about rules, not about CRLF.
const mobile = source.slice(source.indexOf('@media (max-width: 720px)')).replace(/\r\n/gu, '\n')

describe('Plan Review status tone', () => {
  it('keeps the error color for failures and a neutral tone for hints', () => {
    // The shared status line must not paint hints (goal replaced, write fell back)
    // in the error color: that is the red flash users reported after approving.
    expect(source).toMatch(/\.feedback \{[^}]*--dsw-alias-state-error-primary/)
    expect(source).toMatch(/\.notice \{[^}]*--dsw-alias-label-secondary/)
    const card = readFileSync(new URL('../../src/client/picker/PlanReviewCard.tsx', import.meta.url), 'utf8')
    // Errors win the error tone; a hint-only status gets the neutral class.
    expect(card).toContain('action.error === null && notice !== null ? `${css.feedback} ${css.notice}` : css.feedback')
    expect(card).toContain('`${css.feedback} ${css.notice}`} data-plan-goal-body-fallback')
  })
})

describe('Plan Review mobile footer width budget', () => {
  it('wraps the execution picker above the actions on narrow viewports', () => {
    expect(mobile).toContain('flex-wrap: wrap')
    expect(mobile).toContain('flex: 1 1 100%')
    expect(mobile).toContain('max-width: 100%')
    expect(mobile).toContain(`.actions {
    flex: 1 1 100%;`)
    expect(mobile).toContain('justify-content: flex-end')
    expect(mobile).toContain('overflow-wrap: anywhere')
    expect(mobile).toContain('white-space: normal')
  })
})
