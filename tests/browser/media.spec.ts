import { test, expect } from '@playwright/test'

test('uploads remaining files after rejection and retries only rejected files', async ({
  page,
}) => {
  const attempts: string[] = []
  await page.route('**/api/v1/auth/me', (r) =>
    r.fulfill({
      json: { success: true, data: { role: 'admin', mfa: true, name: 'Test administrator' } },
    }),
  )
  await page.route('**/api/v1/admin/media*', async (r) => {
    if (r.request().method() !== 'POST') return r.fulfill({ json: { success: true, data: [] } })
    const name =
      r
        .request()
        .postDataBuffer()!
        .toString()
        .match(/filename="([^"]+)"/)?.[1] || ''
    const reject = name === 'middle.png' && !attempts.includes(name)
    attempts.push(name)
    expect(r.request().headers()['x-shefin-request']).toBe('1')
    if (name === 'unconfirmed.png') return r.abort('connectionreset')
    if (reject)
      return r.fulfill({
        status: 429,
        json: { success: false, error: { message: 'Rate limit reached.' } },
      })
    return r.fulfill({ json: { success: true, data: { _id: 'asset-' + name } } })
  })
  await page.goto('http://localhost:5276/media')
  await page.getByLabel('Files', { exact: true }).setInputFiles(
    ['first.png', 'middle.png', 'last.png'].map((name) => ({
      name,
      mimeType: 'image/png',
      buffer: Buffer.from('fixture'),
    })),
  )
  await page.getByRole('button', { name: 'Upload files' }).click()
  await expect(page.getByText('2 of 3 files saved.')).toBeVisible()
  await expect(page.getByText('Rate limit reached.')).toBeVisible()
  await page.getByRole('button', { name: 'Retry rejected files' }).click()
  await expect(page.getByText('3 of 3 files saved.')).toBeVisible()
  expect(attempts).toEqual(['first.png', 'middle.png', 'last.png', 'middle.png'])
  await expect(page.getByRole('button', { name: 'Upload files' })).toBeDisabled()
  await page.getByLabel('Files', { exact: true }).setInputFiles({
    name: 'unconfirmed.png',
    mimeType: 'image/png',
    buffer: Buffer.from('fixture'),
  })
  await page.getByRole('button', { name: 'Upload files' }).click()
  await expect(page.getByText('Unconfirmed', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Upload files' })).toBeDisabled()
  expect(attempts.filter((n) => n === 'unconfirmed.png')).toHaveLength(1)
})

test('replaces a library reference in the selected entry', async ({ page }) => {
  const url = 'https://example.invalid/new.png'
  const respond = (data: unknown) => ({ json: { success: true, data } })
  await page.route('**/api/v1/auth/me', (r) =>
    r.fulfill(respond({ role: 'admin', mfa: true, name: 'Test administrator' })),
  )
  await page.route('**/api/v1/admin/media?*', (r) =>
    r.fulfill(
      respond([
        {
          _id: 'original',
          title: 'Original image',
          url: 'data:image/png;base64,AA==',
          folder: 'shared',
          bytes: 20,
          alt: 'Test',
        },
      ]),
    ),
  )
  let replaced = false
  await page.route('**/original/usage?*', (r) =>
    r.fulfill(
      respond({
        items: replaced
          ? []
          : [
              {
                _id: 'entry',
                title: 'Selected project',
                kind: 'projects',
                status: 'published',
                __v: 2,
              },
            ],
        more: false,
      }),
    ),
  )
  await page.route('**/original/replace', async (r) => {
    expect(r.request().postDataJSON()).toEqual({ entry: 'entry', version: 2, replacementUrl: url })
    replaced = true
    await r.fulfill(respond({ entry: 'entry' }))
  })
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto('http://localhost:5276/media')
  await page.getByText('Replace in content', { exact: true }).click()
  await page.getByLabel('Replacement library URL').fill(url)
  await page.getByRole('button', { name: 'Replace in selected entry' }).click()
  await expect(page.getByText('Asset replaced in “Selected project”.')).toBeVisible()
  await expect(page.getByText('No matching entries on this page.')).toBeVisible()
})
