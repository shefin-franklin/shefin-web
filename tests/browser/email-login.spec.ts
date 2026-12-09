import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
test('signs in with a delivered code and returns to the journal', async ({ page }, info) => {
  const device = info.project.name
  const email = device + '-reader@example.invalid'
  const destination = 'http://localhost:5274/bookmarks'
  await page.goto('http://localhost:5275/login?returnTo=' + encodeURIComponent(destination))
  await page.getByRole('link', { name: 'Sign in by email code' }).click()
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Send sign-in code' }).click()
  await expect(page.getByLabel('Six-digit sign-in code')).toBeVisible()
  const otp = await readFile('test-results/mail/' + device, 'utf8')
  await page.getByLabel('Six-digit sign-in code').fill(otp)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(destination)
  await expect(page.getByRole('heading', { name: 'Followed categories' })).toBeVisible()
})
