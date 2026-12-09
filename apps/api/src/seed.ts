import { Content } from './models.js'
import { owner } from '../../../packages/config/src/index.js'
export async function seed() {
  const entries = [
    {
      kind: 'profile',
      slug: 'shefin-franklin',
      title: owner.name,
      summary: owner.introduction,
      fields: {
        role: owner.role,
        degree: owner.degree,
        year: owner.year,
        location: owner.location,
        institution: owner.institution,
      },
    },
    {
      kind: 'education',
      slug: 'college-of-engineering-trivandrum',
      title: owner.institution,
      summary: owner.degree,
      body: owner.year,
    },
    {
      kind: 'pages',
      slug: 'privacy',
      title: 'Privacy',
      summary: 'How this site handles personal information.',
      body: 'The site stores account details, sessions, preferences and submissions to provide its features. Public comments and guestbook entries may display your chosen name after moderation. Contact inquiries are shared with site administrators. Hosting, storage and email providers process information to deliver these services. Aggregated traffic counts are retained for up to 90 days. Account holders can export their data or request deletion from account settings. Use the contact form for privacy questions.',
    },
    {
      kind: 'pages',
      slug: 'terms',
      title: 'Terms of use',
      summary: 'Using the Shefin.dev website and journal.',
      body: 'Keep your account credentials private. Submit only content you have permission to share. Comments and guestbook entries are moderated. Abusive submissions and accounts may be removed or suspended. Contact the site owner with questions about content or attribution.',
    },
  ]
  for (const e of entries)
    await Content.updateOne(
      { kind: e.kind, aliases: e.slug },
      {
        $setOnInsert: {
          ...e,
          aliases: [e.slug],
          status: 'published',
          publishAt: new Date(),
          tags: [],
          commentsEnabled: false,
          order: 0,
        },
      },
      { upsert: true },
    )
}
