import { Content } from '../models/models.js'
import { owner } from '../../../../packages/config/src/index.js'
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
      kind: 'projects',
      slug: 'shefin-dev',
      title: 'Shefin.dev',
      summary: 'A portfolio and journal for my first year at CET.',
      body: 'This project brings together a public portfolio, a journal and an editor for both. A React frontend reads published entries from an Express API backed by MongoDB.',
      featured: true,
      category: 'Web development',
      fields: { repository: 'https://github.com/shefin-franklin/shefin-web' },
    },
    {
      kind: 'skills',
      slug: 'programming-fundamentals',
      title: 'Programming fundamentals',
      summary: 'Study focus · First year',
      body: 'Variables, control flow and functions are the building blocks. A useful exercise is to trace a small program by hand and compare the result with its output.',
    },
    {
      kind: 'experience',
      slug: 'first-year-at-cet',
      title: 'First-year student at CET',
      summary: 'Academic experience · B.Tech CSE',
      body: 'My portfolio starts with my undergraduate studies in Computer Science and Engineering at College of Engineering Trivandrum.',
    },
    {
      kind: 'certifications',
      slug: 'certification-record',
      title: 'Certification record',
      summary: 'I haven’t listed any certifications here yet.',
    },
    {
      kind: 'achievements',
      slug: 'beginning-at-cet',
      title: 'Starting my B.Tech at CET',
      summary:
        'My first academic milestone here is beginning the Computer Science and Engineering degree.',
    },
    {
      kind: 'resume',
      slug: 'student-profile',
      title: 'Shefin Franklin',
      summary: 'First-year B.Tech CSE student · College of Engineering Trivandrum',
      body: 'Project: Shefin.dev, a full-stack portfolio and journal. See Projects for the implementation and Education for my current programme.',
    },
    {
      kind: 'links',
      slug: 'portfolio-source',
      title: 'Portfolio source code',
      summary: 'Browse the code behind this site on GitHub.',
      fields: { url: 'https://github.com/shefin-franklin/shefin-web' },
    },
    {
      kind: 'pages',
      slug: 'now',
      title: 'Now',
      summary: 'First year at College of Engineering Trivandrum',
      body: 'I’m Shefin Franklin, a B.Tech CSE student. This site is where I collect project notes and record what I learn.',
    },
    {
      kind: 'pages',
      slug: 'uses',
      title: 'Uses',
      summary: 'Tools behind this portfolio',
      body: 'React and Vite build the interfaces. Express handles requests, and MongoDB stores articles, projects and revisions.',
    },
    {
      kind: 'pages',
      slug: 'roadmap',
      title: 'Roadmap',
      summary: 'Ideas for the first-year journal',
      body: 'Start with small programming exercises. For each one, record the question, a worked example and one thing to try next.',
    },
    {
      kind: 'categories',
      slug: 'computer-science',
      title: 'Computer science',
      summary: 'Programming concepts and worked examples.',
    },
    {
      kind: 'tags',
      slug: 'fundamentals',
      title: 'Fundamentals',
      summary: 'First principles in computing.',
    },
    {
      kind: 'series',
      slug: 'first-year-notes',
      title: 'First-year notes',
      summary: 'A notebook for the beginning of a B.Tech CSE degree.',
    },
    {
      kind: 'posts',
      slug: 'tracing-a-loop',
      title: 'Tracing a loop on paper',
      summary: 'A three-step exercise in following a changing variable.',
      body: '## Start with a question\nWhat value does a running total hold after adding 1, 2 and 3?\n\nStart at zero. After the first addition the total is 1. After the second it is 3. After the third it is 6. Write down both the current number and the total at each step.\n\n## Try it\nReplace addition with multiplication. What should the starting value be, and why?',
      author: owner.name,
      category: 'computer-science',
      series: 'first-year-notes',
      tags: ['fundamentals'],
      featured: true,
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
          tags: e.tags || [],
          commentsEnabled: false,
          order: 0,
        },
      },
      { upsert: true },
    )
}
