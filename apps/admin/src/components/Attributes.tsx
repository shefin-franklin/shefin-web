import { Field } from '@shefin/ui'
const fields: Record<string, Record<string, string>> = {
  profile: {
    role: 'Professional role',
    location: 'Location',
    degree: 'Degree',
    year: 'Current academic year',
    institution: 'Institution',
    availability: 'Availability',
    interests: 'Interests',
    goals: 'Learning goals',
    aspirations: 'Career aspirations',
    journey: 'Development journey',
    hobbies: 'Hobbies',
  },
  projects: {
    status: 'Project status',
    technologies: 'Technology stack (comma-separated)',
    features: 'Features',
    challenges: 'Challenges and solutions',
    lessons: 'Lessons learned',
    repository: 'GitHub repository URL',
    demo: 'Live demo URL',
    documentation: 'Documentation URL',
    timeline: 'Project timeline',
    collaborators: 'Collaborators',
    screenshots: 'HTTPS screenshot URLs (one per line)',
    related: 'Related project slugs (comma-separated)',
  },
  skills: { icon: 'Icon label', proficiency: 'Proficiency (optional)' },
  education: {
    degree: 'Degree',
    branch: 'Branch',
    start: 'Start year',
    end: 'End year',
    year: 'Academic year',
    coursework: 'Coursework',
    activities: 'Academic activities',
  },
  resume: { url: 'Public PDF URL', version: 'Version', date: 'Version date' },
  posts: {
    subtitle: 'Subtitle',
    coauthors: 'Co-authors',
    socialImage: 'Social image URL',
    canonicalUrl: 'Canonical URL',
    seoTitle: 'SEO title',
    metaDescription: 'Meta description',
  },
  links: { url: 'Link URL' },
  pages: { seoTitle: 'SEO title', metaDescription: 'Meta description' },
}
/** Display additional fields based on the selected content kind. */
export function Attributes({ kind, values }: { kind: string; values: Record<string, string> }) {
  return (
    <details open={kind === 'profile' || kind === 'projects'}>
      <summary>{kind === 'posts' ? 'Article and SEO settings' : 'Content details'}</summary>
      <div className="stack">
        {Object.entries(fields[kind] || {}).map(([key, label]) => (
          <Field
            key={key}
            name={'attr_' + key}
            label={label}
            value={values[key]}
            type={
              ['screenshots', 'challenges', 'features', 'journey'].includes(key)
                ? 'textarea'
                : 'text'
            }
            required={false}
          />
        ))}
        <Field
          name="fields"
          label="Other attributes (JSON)"
          type="textarea"
          value={JSON.stringify(
            Object.fromEntries(Object.entries(values).filter(([k]) => !fields[kind]?.[k])),
            null,
            2,
          )}
          required={false}
        />
      </div>
    </details>
  )
}
export function valuesFrom(d: FormData) {
  const values = Object.fromEntries(d),
    fields = JSON.parse(String(values.fields || '{}'))
  if (!fields || Array.isArray(fields) || typeof fields !== 'object')
    throw Error('Additional attributes must be a JSON object.')
  for (const [k, v] of Object.entries(values))
    if (k.startsWith('attr_')) {
      if (v) fields[k.slice(5)] = v
      delete values[k]
    }
  return { ...values, fields }
}
