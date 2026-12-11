import { owner } from '../../../../packages/config/src/index.js'

/** Short, worked examples for the existing first-year journal series. */
const articles = [
  {
    slug: 'reading-a-stack-trace',
    title: 'Reading a stack trace',
    summary: 'Find where an error surfaced, then follow the calls that led there.',
    body: `## Find the first line you own

Start with the error message. Find the frame in your own code nearest the error and check the values passed into that function. A line like \`parseScore(input)\` can fail because of an earlier input decision.

## Reproduce it with one input

Try the smallest input that still triggers the error. If an empty string fails, check whether the UI treats blank input as missing, and whether the API makes the same decision. Save the example as a test once you fix it.`,
  },
  {
    slug: 'arrays-maps-and-lookups',
    title: 'Arrays, maps and lookups',
    summary: 'Compare two ways to count how often each value appears.',
    body: `## Count by value

For the list \`red, blue, red\`, store the color as a key and increase its count each time you encounter it. The final mapping is red → 2 and blue → 1.

## Think about the next operation

An array preserves the original order and duplicates. A map lets you update the count for one key directly. If you need both the sequence and its counts, keep the list and derive the map from it.`,
  },
  {
    slug: 'git-review-before-commit',
    title: 'Reviewing a change before committing',
    summary: 'Use the working diff and the staged diff to see what a commit will contain.',
    body: `## Read the two diffs

Run \`git diff\` to examine unstaged changes and \`git diff --staged\` to examine what will be committed. Check both when a change spans multiple files.

## Give the commit one job

Stage the files that implement a single behavior. Run the smallest relevant check, then write a commit message that describes the behavior. Review the staged diff once more before committing.`,
  },
  {
    slug: 'making-a-form-easier-to-use',
    title: 'Making a form easier to use',
    summary: 'Give each control a clear label and predictable feedback.',
    body: `## Label the input

An email field should still say “Email address” after a person starts typing. Connect the label to the field and use the appropriate input type so a phone can present a useful keyboard.

## Follow the status

Use the keyboard to submit an empty form, correct the validation error, and submit again. The form should explain what happened and preserve values the person can reuse.`,
  },
  {
    slug: 'testing-a-responsive-layout',
    title: 'Testing a responsive layout',
    summary: 'Use long content and a narrow window to find layout problems.',
    body: `## Stress the layout

Start with a phone-width viewport. Try a long title, a wide table and a URL with no spaces. Resize gradually and check that controls can wrap and that the document stays within the viewport.

## Inspect the failure

If a grid cell pushes the page wider, look at its minimum width. A track such as \`minmax(0, 1fr)\` lets the column shrink, while long content may still need wrapping or its own scroll container.`,
  },
  {
    slug: 'stable-links-when-titles-change',
    title: 'Keeping links stable when titles change',
    summary: 'Define how slugs and redirects work before renaming a published article.',
    body: `## Keep old URLs meaningful

An article title can change while a bookmarked URL stays the same. If you change its slug, keep the old value as an alias so readers can reach the updated article.

## Check the delivery path

Open both URLs from a new tab. The old one should resolve to the current article, and any query parameters or section anchor should survive canonical navigation.`,
  },
]

/** Project walkthroughs describe modules shipped in this repository. */
const projects = [
  [
    'journal-reader',
    'Journal reader',
    'Article pages and discovery in one public journal.',
    'The blog app renders article bodies, shows reading progress and builds a table of contents from headings. Its archive supports search, topic filters and paginated results.',
    'apps/blog',
  ],
  [
    'studio-editor',
    'Studio content editor',
    'An editor for drafts, articles and portfolio pages.',
    'The Studio editor supports visual editing, Markdown, HTML, preview and revision recovery. It stores working drafts separately from the published entry.',
    'apps/admin',
  ],
  [
    'identity-portal',
    'Identity portal',
    'Shared sign-in and account settings for the site.',
    'The identity app hosts email verification, password recovery and session settings. Shared destination handling returns readers to the relevant app after authentication.',
    'apps/auth',
  ],
  [
    'portfolio-front-end',
    'Portfolio front end',
    'A responsive portfolio backed by published entries.',
    'The portfolio app renders project details and collection pages from the content API. Shared themes and policy pages keep the public sections consistent.',
    'apps/portfolio',
  ],
  [
    'content-api',
    'Content API',
    'An API for public reading and Studio workflows.',
    'The Express routes define publication visibility and provide search, revisions and preview links. The same API feeds the journal and portfolio.',
    'apps/api/src/routes/content.ts',
  ],
  [
    'community-moderation',
    'Community moderation',
    'Moderation workflows for comments and the guestbook.',
    'Studio can review and moderate community submissions. Public pages read the visible entries from the API after moderation.',
    'apps/admin',
  ],
  [
    'account-directory',
    'Studio account directory',
    'Search and account management inside Studio.',
    'The directory provides paginated search, editing, session controls and verification tools. It also serves as the account picker for access assignments.',
    'apps/admin/src/pages/UserDirectory.tsx',
  ],
  [
    'shared-interface',
    'Shared interface components',
    'Reusable forms, page shells and theme styles.',
    'The UI package provides shared loading, feedback, form and page components across the apps. Portfolio and journal keep their own layouts while reusing these controls.',
    'packages/ui',
  ],
  [
    'browser-test-workflow',
    'Browser test workflow',
    'Desktop and mobile coverage for publishing and sign-in.',
    'The browser suite exercises navigation, account sign-in, the media library and editorial publishing on desktop and mobile browser profiles.',
    'tests/browser',
  ],
] as const

export const starterContent = [
  ...articles.map((article) => ({
    ...article,
    kind: 'posts',
    author: owner.name,
    category: 'computer-science',
    series: 'first-year-notes',
    tags: ['fundamentals'],
  })),
  ...projects.map(([slug, title, summary, body, path]) => ({
    kind: 'projects',
    slug,
    title,
    summary,
    body,
    category: 'Web development',
    fields: {
      repository:
        'https://github.com/shefin-franklin/shefin-web/' +
        (path.endsWith('.ts') || path.endsWith('.tsx') ? 'blob/' : 'tree/') +
        'main/' +
        path,
    },
  })),
]
