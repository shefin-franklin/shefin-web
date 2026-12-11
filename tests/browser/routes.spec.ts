import { test, expect } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({
      json: route.request().url().includes('/auth/me')
        ? { success: false, error: { message: 'Sign in to continue.' } }
        : {
            success: true,
            data: route.request().url().includes('/suggestions') ? [] : { items: [], more: false },
          },
      status: route.request().url().includes('/auth/me') ? 401 : 200,
    }),
  )
})
test('portfolio navigation, contact and theme', async ({ page }, info) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Franklin')
  await expect(page.locator('.art img')).toBeVisible()
  await page.getByRole('button', { name: /Theme:/ }).click()
  if (info.project.name === 'mobile')
    await page.getByRole('button', { name: 'Toggle menu' }).click()
  await page.getByRole('navigation').getByRole('link', { name: 'Projects' }).click()
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible()
  await page.getByRole('link', { name: 'Get in touch' }).click()
  await expect(page.getByRole('button', { name: 'Send inquiry' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
test('journal search, account registration and protected dashboard', async ({ page }) => {
  await page.goto('http://localhost:5274')
  await page.getByRole('combobox', { name: 'Search articles' }).fill('compiler')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await expect(page).toHaveURL(/q=compiler/)
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.getByRole('combobox', { name: 'Search articles' })).toHaveValue('')
  await expect(page).toHaveURL('http://localhost:5274/')
  await page.goto('http://localhost:5275/register')
  await expect(page.getByLabel('Display name')).toBeVisible()
  await page.goto('http://localhost:5276')
  await expect(page).toHaveURL(/5275\/login\?app=admin$/)
})
test('unknown routes and API errors remain recoverable', async ({ page }) => {
  await page.goto('/unknown')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  await page.route('**/content/projects*', (route) => route.abort())
  await page.goto('/projects')
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
})
