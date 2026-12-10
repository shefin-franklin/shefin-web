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
  const otp = await readFile('test-results/mail/' + device + '-reader', 'utf8')
  await page.getByLabel('Six-digit sign-in code').fill(otp)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL(destination)
  await expect(page.getByRole('heading', { name: 'Followed categories' })).toBeVisible()
})

test('signs up from the journal and signs in after email verification', async ({ page }, info) => {
  const destination = 'http://localhost:5274/archive'
  await page.goto(destination)
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toHaveAttribute(
    'href',
    'http://localhost:5275/login?app=blog&next=/archive',
  )
  await page.getByRole('link', { name: 'Sign up' }).click()
  await expect(page).toHaveURL('http://localhost:5275/register?app=blog&next=/archive')
  await page.getByLabel('Display name').fill('New reader')
  await page.getByLabel('Email address').fill(info.project.name + '-signup@example.invalid')
  await page.getByLabel('Password', { exact: true }).fill('temporary browser test password')
  await page.getByRole('button', { name: 'Create an account' }).click()
  await expect(page.getByLabel('Six-digit email code')).toBeVisible()
  const otp = await readFile('test-results/mail/' + info.project.name + '-signup', 'utf8')
  await page.getByLabel('Six-digit email code').fill(otp)
  await page.getByRole('button', { name: 'Verify your email' }).click()
  await expect(page).toHaveURL(destination)
  await expect(page.getByRole('link', { name: 'Account', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: 'Account', exact: true })).toBeVisible()
})
