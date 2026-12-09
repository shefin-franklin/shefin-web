import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('public pages and sign-in pass automated WCAG checks', async ({ page }) => {
  for (const url of [
    'http://localhost:5273/',
    'http://localhost:5274/posts',
    'http://localhost:5275/login',
    'http://localhost:5275/email-login/confirm',
  ]) {
    await test.step(url, async () => {
      await page.goto(url)
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect
        .soft(
          violations.map((v) => ({
            rule: v.id,
            nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
          })),
          url,
        )
        .toEqual([])
    })
  }
})
