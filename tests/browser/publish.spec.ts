import { test, expect } from '@playwright/test'
import { TOTP, Secret } from 'otpauth'
test('privileged SSO, editor, publication and real public article', async ({ page }, info) => {
  test.setTimeout(60000)
  const device = info.project.name,
    title = 'Published from ' + device
  await page.goto('http://localhost:5276')
  await page.getByLabel('Email address').fill(device + '@example.invalid')
  await page.getByLabel('Password', { exact: true }).fill('ephemeral test fixture login')
  await page
    .getByLabel(/Authenticator or recovery/)
    .fill(new TOTP({ secret: Secret.fromUTF8('temporary test fixture seed') }).generate())
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible()
  await expect(page.getByLabel('Dashboard color preset')).toHaveCount(0)
  const theme = page.getByRole('button', { name: /^Theme:/ })
  await expect(theme).toHaveAccessibleName('Theme: light. Change theme')
  await theme.click()
  await expect(theme).toHaveAccessibleName('Theme: dark. Change theme')
  await theme.click()
  await expect(theme).toHaveAccessibleName('Theme: light. Change theme')
  await expect(page.getByRole('heading', { name: 'Editorial queue' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Last seven days' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Scheduled articles/ })).toHaveAttribute(
    'href',
    '/content/posts?status=upcoming',
  )
  await expect(page.getByRole('link', { name: /Pending comments/ })).toHaveAttribute(
    'href',
    '/comments?status=pending',
  )
  await expect(page.getByRole('link', { name: /Unread inquiries/ })).toHaveAttribute(
    'href',
    '/inbox?status=unread',
  )
  await page.getByRole('link', { name: /Article drafts/ }).click()
  await expect(page).toHaveURL(/status=draft$/)
  await expect(page.getByLabel('Publication status', { exact: true })).toHaveValue('draft')
  await page.getByLabel('Publication status', { exact: true }).selectOption('')
  await expect(page.getByRole('heading', { name: 'Articles', exact: true })).toBeVisible()
  await expect(page.getByRole('main')).toHaveCount(1)
  await page.getByRole('button', { name: 'Create entry' }).click()
  await page.getByLabel('Title', { exact: true }).fill(title)
  await page.getByLabel('Summary', { exact: true }).fill('A test of the publishing workflow.')
  await page.locator('.tiptap').fill('A live article from the integration test.')
  const bold = page.getByRole('button', { name: 'Bold', exact: true })
  await bold.click()
  await expect(bold).toHaveAttribute('aria-pressed', 'true')
  await bold.click()
  await expect(bold).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByText(/7 words · 1 min read/)).toBeVisible()
  await page.getByRole('button', { name: 'Markdown', exact: true }).click()
  const markdown = page.getByRole('textbox', { name: 'Markdown source' })
  await expect(markdown).toHaveValue('A live article from the integration test.')
  await markdown.fill('## Editor workflow\n\nA live article from the integration test.')
  await page.getByRole('button', { name: 'Visual', exact: true }).click()
  await expect(page.locator('.tiptap h2')).toHaveText('Editor workflow')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(
    page.getByText('A live article from the integration test.', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await page.getByRole('button', { name: 'HTML', exact: true }).click()
  const html = page.getByRole('textbox', { name: 'HTML source' })
  await expect(html).toHaveValue(/<h2>Editor workflow<\/h2>/)
  await html.fill(
    '<h2>Editor workflow</h2><p>A live article from the integration test.</p><details><summary>Editor details</summary><p>This is HTML.</p></details>',
  )
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(page.getByText('Editor details', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await page.getByText('Organization and cover', { exact: true }).click()
  await page.getByLabel('Category', { exact: true }).fill('Computing')
  await page.getByLabel('Publication state').selectOption('published')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(
    page
      .locator('.listitem')
      .filter({ hasText: title })
      .getByRole('button', { name: 'Edit', exact: true }),
  ).toBeVisible()
  const entry = page.locator('.studio-entry-row').filter({ hasText: title })
  await expect(entry.getByRole('checkbox', { name: 'Select ' + title })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Entry pagination' })).toContainText('Page 1')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.goto('http://localhost:5274/posts')
  const article = page.locator('.journal-entries').getByRole('link').filter({ hasText: title })
  await expect(article.locator('time')).toBeVisible()
  await expect(article.getByText('A test of the publishing workflow.')).toBeVisible()
  await article.click()
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  await expect(page.getByText('A live article from the integration test.')).toBeVisible()
  await page.getByText('Editor details', { exact: true }).click()
  await expect(page.getByText('This is HTML.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Bookmark', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove Bookmark' })).toBeVisible()
  if (device === 'mobile') await page.getByRole('button', { name: 'Toggle menu' }).click()
  await page.getByRole('link', { name: 'Bookmarks', exact: true }).click()
  await expect(page.getByRole('link').filter({ hasText: title })).toBeVisible()
  await page.goto('http://localhost:5274/category/Computing')
  await page.getByRole('button', { name: 'Follow category', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Unfollow category' })).toBeVisible()
  await page.goto('http://localhost:5274/bookmarks')
  await page.getByRole('link', { name: 'Read articles from followed categories' }).click()
  await expect(page.getByRole('link').filter({ hasText: title })).toBeVisible()
  await page.goBack()
  await page.getByRole('link', { name: 'Computing', exact: true }).click()
  await page.getByRole('button', { name: 'Unfollow category' }).click()
  await expect(page.getByRole('button', { name: 'Follow category', exact: true })).toBeVisible()
  await page.goto('http://localhost:5276/users')
  await page.getByLabel('Search by name or email').fill(device + '@example.invalid')
  await page.getByRole('button', { name: 'Search accounts' }).click()
  await expect(page.locator('.listitem')).toHaveCount(1)
  await expect(page.locator('.listitem')).toContainText(device + '@example.invalid')
  await expect(page.getByRole('heading', { name: 'Users', exact: true })).toHaveCount(1)
  await expect(page.getByText('1 matching account', { exact: true })).toBeVisible()
  await page.getByLabel('Joined', { exact: true }).selectOption('oldest')
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.getByLabel('Search by name or email')).toHaveValue('')
  await expect(page.getByLabel('Joined', { exact: true })).toHaveValue('newest')
  await page.getByLabel('Search by name or email').fill(device + '-reader@example.invalid')
  await page.getByRole('button', { name: 'Search accounts' }).click()
  await page.getByRole('button', { name: 'Manage account' }).click()
  const accountEditor = page.getByRole('dialog', { name: 'Manage user account' })
  await accountEditor.getByLabel('Display name').fill('Updated ' + device + ' reader')
  await accountEditor.getByRole('button', { name: 'Save account' }).click()
  await expect(page.getByText('Updated ' + device + ' reader', { exact: true })).toBeVisible()
  if (device === 'mobile') {
    await page.getByRole('button', { name: 'Workspace navigation' }).click()
    await expect(page.getByRole('dialog', { name: 'Sidebar' })).toHaveCSS(
      'border-right-width',
      '0px',
    )
  }
  await page.getByRole('searchbox', { name: 'Find a workspace page' }).fill('usage')
  await page.getByRole('searchbox', { name: 'Find a workspace page' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Service usage', exact: true })).toBeVisible()
  await page.goto('http://localhost:5276/access')
  await page.getByLabel('Search by name or email').fill(device + '@example.invalid')
  await page.getByLabel('Search by name or email').press('Enter')
  await expect(
    page.getByRole('group', { name: 'Account', exact: true }).getByRole('radio'),
  ).toHaveCount(1)
  await page.goto('http://localhost:5276/inbox')
  await page.getByRole('searchbox', { name: 'Search inquiries' }).fill('Typography ' + device)
  await page.getByRole('button', { name: 'Apply filters' }).click()
  await expect(page.locator('summary')).toHaveCount(1)
  await page.locator('summary').click()
  await expect(page.getByLabel('Internal notes')).toHaveValue('Saved internal note.')
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('archived')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.locator('summary')).toHaveText('Typography ' + device + ' · archived')
  await page.reload()
  await page.locator('summary').click()
  await expect(page.getByLabel('Internal notes')).toHaveValue('Saved internal note.')
  await page.goto('http://localhost:5276/system')
  await page.getByRole('combobox', { name: 'Export data' }).selectOption('inbox')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download export' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('shefin-inbox.json')
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk))
  expect(JSON.parse(Buffer.concat(chunks).toString('utf8'))).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ subject: 'Typography ' + device, notes: 'Saved internal note.' }),
    ]),
  )
  if (device === 'mobile') await page.getByRole('button', { name: 'Workspace navigation' }).click()
  await page.getByRole('button', { name: 'Account settings' }).click()
  await page.getByRole('menuitem', { name: 'Account security' }).click()
  await expect(page.getByRole('heading', { name: 'Account security', exact: true })).toBeVisible()
  const authenticator = page
    .locator('details')
    .filter({ has: page.getByRole('heading', { name: 'Authenticator', exact: true }) })
  await expect(authenticator.locator('summary')).toContainText('Enabled')
  await authenticator.locator('summary').click()
  await expect(authenticator.getByText(/protected by an authenticator/)).toBeVisible()
  await expect(authenticator.getByRole('button', { name: 'Start enrollment' })).toHaveCount(0)
  await page.getByRole('heading', { name: 'Password', exact: true }).click()
  await expect(page.locator('input[autocomplete="new-password"]')).toBeVisible()
  await page.getByRole('link', { name: 'Manage sessions' }).click()
  await expect(page.getByRole('heading', { name: 'Active sessions' })).toBeVisible()
  await page.goto('http://localhost:5276/users')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  const create = page.getByRole('dialog', { name: 'Create account' })
  await create.getByLabel('Display name').fill('Guest ' + device)
  await create.getByLabel('Email address').fill(device + '-guest@example.invalid')
  await create.getByLabel('Account duration').selectOption('24')
  await create.getByLabel('Mark email as verified').check()
  await create.getByRole('button', { name: 'Create account', exact: true }).click()
  const guest = page.getByRole('dialog', { name: 'Manage user account' })
  await guest.getByRole('button', { name: 'Generate access code' }).click()
  await expect(guest.getByLabel('One-time code')).toHaveValue(/^[a-zA-Z0-9_-]{24}$/)
  await expect(guest.getByRole('link', { name: /access-code sign-in/ })).toHaveAttribute(
    'href',
    /\/access-code$/,
  )
})
