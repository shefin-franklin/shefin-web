import { test, expect } from '@playwright/test'
test('requests an email sign-in code and returns to the originating journal page', async ({
  page,
}) => {
  const respond = (data: unknown) => ({ json: { success: true, data } })
  await page.route('**/api/v1/auth/email-login', async (r) => {
    expect(r.request().postDataJSON().email).toBe('reader@example.invalid')
    await r.fulfill(respond('If eligible, your account will receive an email.'))
  })
  await page.route('**/api/v1/auth/email-login/confirm', async (r) => {
    expect(r.request().postDataJSON()).toEqual({ email: 'reader@example.invalid', otp: '034567' })
    await r.fulfill(respond({ role: 'user' }))
  })
  await page.route('**/api/v1/auth/apps', (r) =>
    r.fulfill(respond([{ origin: 'http://localhost:5274' }])),
  )
  await page.goto(
    'http://localhost:5275/login?returnTo=' + encodeURIComponent('http://localhost:5274/posts'),
  )
  await page.getByRole('link', { name: 'Sign in by email code' }).click()
  await page.getByLabel('Email address').fill('reader@example.invalid')
  await page.getByRole('button', { name: 'Send sign-in code' }).click()
  await page.getByLabel('Six-digit sign-in code').fill('034567')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveURL('http://localhost:5274/posts')
})
