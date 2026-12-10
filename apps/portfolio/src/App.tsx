import Guestbook from './Guestbook'
import { useEffect, useRef, useState } from 'react'
import { Link, Routes, Route, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  MapPin,
  GraduationCap,
  BookOpen,
  Compass,
  Layers,
  NotebookPen,
  UserRound,
  Download,
} from 'lucide-react'
import {
  Loading,
  Title,
  Empty,
  Field,
  Form,
  Cards,
  useEntries,
  useData,
  Feedback,
  NotFound,
} from '@shefin/ui'
import { api, origins } from '@shefin/api-client'
import { owner } from '@shefin/config'
import { safeLink } from '@shefin/utils'
import type { Entry } from '@shefin/types'
function useOwner() {
  const q = useEntries('profile', '?sort=order'),
    p = q.data?.items[0]
  return {
    ...owner,
    ...p?.fields,
    name: p?.title || owner.name,
    introduction: p?.summary || owner.introduction,
    photo: p?.cover,
    alt: p?.alt,
    body: p?.body,
    attributes: p?.fields || {},
    availability: p?.fields?.availability,
  }
}
function Home() {
  const p = useOwner(),
    projects = useEntries('projects'),
    posts = useEntries('posts'),
    skills = useEntries('skills'),
    resume = useEntries('resume'),
    social = useEntries('links')
  const parts = p.name.split(' ')
  return (
    <>
      <section className="hero">
        <div>
          <div className="eyebrow">Developer portfolio</div>
          <h1>
            {parts.slice(0, -1).join(' ')}
            <br />
            {parts.at(-1)}
            <span>.</span>
          </h1>
          <div className="lead">{p.role}</div>
          <p className="intro">{p.introduction}</p>
          <div className="actions">
            <Link to="/projects" className="button">
              View projects <ArrowRight size={16} />
            </Link>
            <Link to="/about" className="outline">
              About me <ArrowUpRight size={15} />
            </Link>
            {safeLink(resume.data?.items[0]?.fields?.url) && (
              <a
                href={resume.data!.items[0].fields.url}
                onClick={() =>
                  void api('/analytics', 'POST', {
                    kind: 'resume',
                    target: resume.data!.items[0].slug,
                  }).catch(() => {})
                }
              >
                <Download size={16} /> Résumé
              </a>
            )}
          </div>
          <div className="location">
            <MapPin size={14} />
            {p.location}
            {p.availability && ' · ' + p.availability}
          </div>
        </div>
        <div className="art">
          <img
            src={p.photo || '/terrain.webp'}
            alt={
              p.photo
                ? p.alt || p.name
                : 'Blue contour illustration of mountain ridges beneath a line-drawn moon'
            }
          />
          {!p.photo && (
            <>
              <div className="artTop">
                <span>
                  <i /> TERRAIN STUDY
                </span>
                <b className="cross">+</b>
              </div>
              <div className="artBottom">
                <span>KERALA / LANDSCAPE</span>
                <span>✳</span>
              </div>
            </>
          )}
        </div>
      </section>
      <div className="facts">
        {[
          [GraduationCap, 'Education', p.degree],
          [BookOpen, 'Institution', p.institution],
          [Compass, 'Current chapter', p.year],
        ].map(([Icon, label, value]) => {
          const I = Icon as typeof Compass
          return (
            <div className="fact" key={String(label)}>
              <div className="facticon">
                <I />
              </div>
              <div>
                <small>{String(label)}</small>
                <strong>{String(value)}</strong>
              </div>
            </div>
          )
        })}
      </div>
      <section className="section">
        <div className="sectionHead">
          <div>
            <small>Portfolio index</small>
            <h2>Explore my space</h2>
          </div>
        </div>
        <div className="cards">
          {[
            [UserRound, 'About me', 'My background, education and current chapter.', '/about'],
            [Layers, 'Projects', 'A collection of software and engineering work.', '/projects'],
            [
              NotebookPen,
              'Journal',
              'Notes and articles on learning and development.',
              origins.blog,
            ],
          ].map(([Icon, title, desc, url]) => {
            const I = Icon as typeof Layers
            return (
              <a className="card" key={String(title)} href={String(url)}>
                <span className="square">
                  <I size={20} />
                </span>
                <h3>
                  {String(title)}
                  <ArrowUpRight size={17} />
                </h3>
                <p>{String(desc)}</p>
              </a>
            )
          })}
        </div>
      </section>
      {[
        [projects, 'Featured projects', '/projects'],
        [posts, 'Latest writing', origins.blog + '/posts'],
      ].map(([query, label, path]) => {
        const rows = (query as typeof posts).data?.items.filter(
          (e) => label !== 'Featured projects' || e.featured,
        )
        return rows?.length ? (
          <section className="section" key={String(label)}>
            <h2>{String(label)}</h2>
            {rows.slice(0, 3).map((e) => (
              <a className="listitem" key={e._id} href={path + '/' + e.slug}>
                {e.title}
                <ArrowUpRight size={16} />
              </a>
            ))}
          </section>
        ) : null
      })}
      {skills.data?.items.length ? (
        <section className="section">
          <h2>Skills</h2>
          <p>{skills.data.items.map((x) => x.title).join(' · ')}</p>
        </section>
      ) : null}
      {p.attributes.goals && (
        <section className="section">
          <small>Learning</small>
          <h2>Current learning goals</h2>
          <p>{p.attributes.goals}</p>
        </section>
      )}
      {social.data?.items.map(
        (s) =>
          safeLink(s.fields.url) && (
            <a className="textlink" key={s._id} href={s.fields.url}>
              {s.title} ↗{' '}
            </a>
          ),
      )}
    </>
  )
}
function About() {
  const p = useOwner()
  return (
    <>
      <Title kicker="Portfolio / About" title={'About ' + p.name.split(' ')[0]}>
        {p.introduction}
      </Title>
      <article className="reading panel">
        <small>Education</small>
        <h2>{p.institution}</h2>
        <p>
          {p.degree} · {p.year}
        </p>
        <p>{p.body}</p>
        {[
          ['interests', 'Interests'],
          ['goals', 'Learning goals'],
          ['journey', 'Development journey'],
          ['aspirations', 'Career aspirations'],
          ['hobbies', 'Hobbies'],
        ].map(
          ([k, l]) =>
            p.attributes[k] && (
              <section key={k}>
                <h3>{l}</h3>
                <p>{p.attributes[k]}</p>
              </section>
            ),
        )}
        <Link className="textlink" to="/education">
          Education timeline <ArrowRight size={15} />
        </Link>
      </article>
    </>
  )
}
function Collection({ kind, title }: { kind: string; title: string }) {
  const [params, setParams] = useSearchParams(),
    q = useEntries(kind, '?' + params.toString()),
    p = useOwner()
  return (
    <>
      <Title kicker="Portfolio" title={title} />
      {kind === 'projects' && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            setParams(
              new URLSearchParams(
                new FormData(e.currentTarget) as unknown as Record<string, string>,
              ),
            )
          }}
        >
          <label>
            Search projects
            <input name="q" defaultValue={params.get('q') || ''} />
          </label>
          <label>
            Category
            <input name="category" defaultValue={params.get('category') || ''} />
          </label>
          <label>
            Sort
            <select name="sort" defaultValue={params.get('sort') || 'latest'}>
              <option value="latest">Latest</option>
              <option value="title">Title</option>
            </select>
          </label>
          <button>Search</button>
        </form>
      )}
      <section className="section">
        {q.isPending ? (
          <Loading label="Loading…" />
        ) : q.error ? (
          <Feedback error={q.error} retry={q.refetch} />
        ) : q.data.items.length ? (
          kind === 'projects' ? (
            <Cards items={q.data.items} prefix="/projects" />
          ) : (
            q.data.items.map((e) => (
              <article className="panel" key={e._id}>
                <h2>{e.title}</h2>
                <p>{e.summary}</p>
                <p>{e.body}</p>
                {safeLink(e.fields?.url) && (
                  <a
                    className="textlink"
                    href={e.fields.url}
                    onClick={() => {
                      if (kind === 'resume')
                        void api('/analytics', 'POST', { kind: 'resume', target: e.slug }).catch(
                          () => {},
                        )
                    }}
                  >
                    {kind === 'resume' ? 'Download PDF' : 'Open link'} ↗
                  </a>
                )}
              </article>
            ))
          )
        ) : (
          <Empty>
            {kind === 'education'
              ? p.degree + ' · ' + p.institution + ' · ' + p.year
              : 'No published entries yet.'}
          </Empty>
        )}
        {q.data?.more && (
          <button
            onClick={() => {
              params.set('page', String(Number(params.get('page') || 1) + 1))
              setParams(params)
            }}
          >
            Next page
          </button>
        )}
        {kind === 'resume' && <button onClick={() => window.print()}>Print résumé</button>}
      </section>
    </>
  )
}
function Detail({ kind, fixed }: { kind: string; fixed?: string }) {
  const { slug } = useParams(),
    q = useData<Entry>('/content/' + kind + '/' + (fixed || slug))
  useEffect(() => {
    if (q.data && slug && q.data.slug !== slug)
      history.replaceState(null, '', '/projects/' + q.data.slug)
  }, [q.data, slug])
  if (q.isPending) return <Loading label="Loading…" />
  if (q.error)
    return (q.error as { status?: number }).status === 404 ? (
      <NotFound />
    ) : (
      <Feedback error={q.error} retry={q.refetch} />
    )
  const e = q.data
  return (
    <>
      <Title kicker={kind} title={e.title}>
        {e.summary}
      </Title>
      <article className="reading">
        {e.cover && <img src={e.cover} alt={e.alt} />}
        <p style={{ whiteSpace: 'pre-wrap' }}>{e.body}</p>
        {Object.entries(e.fields || {})
          .filter(([k]) => !['screenshots', 'related'].includes(k))
          .map(([k, v]) => (
            <p key={k}>
              <strong>{k} </strong>
              {safeLink(v) ? <a href={v}>Open link ↗</a> : v}
            </p>
          ))}
        {(e.fields?.screenshots || '')
          .split(/\s+/)
          .filter((v) => safeLink(v))
          .map((v, i) => (
            <img loading="lazy" key={v} src={v} alt={e.title + ' screenshot ' + (i + 1)} />
          ))}
        {(e.fields?.related || '')
          .split(',')
          .map((v) => v.trim())
          .filter((v) => /^[a-z0-9-]+$/.test(v))
          .map((v) => (
            <Link className="listitem" key={v} to={'/projects/' + v}>
              {v.replaceAll('-', ' ')} ↗
            </Link>
          ))}
      </article>
    </>
  )
}
declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string
      remove: (id: string) => void
      reset: (id: string) => void
    }
  }
}
function Contact() {
  const el = useRef<HTMLDivElement>(null),
    widget = useRef(''),
    [token, setToken] = useState(''),
    key = import.meta.env.VITE_TURNSTILE_SITE_KEY
  useEffect(() => {
    if (!key) return
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onload = () => {
      if (window.turnstile && el.current)
        widget.current = window.turnstile.render(el.current, {
          sitekey: key,
          callback: setToken,
          'expired-callback': () => setToken(''),
        })
    }
    document.head.append(script)
    return () => {
      if (widget.current) window.turnstile?.remove(widget.current)
      script.remove()
    }
  }, [key])
  return (
    <>
      <Title kicker="Contact" title="Get in touch">
        Send a question or start a conversation.
      </Title>
      <Form
        label="Send inquiry"
        submit={async (d) => {
          if (!token) throw Error('The security check must be completed before sending.')
          try {
            return await api('/contact', 'POST', { ...Object.fromEntries(d), token })
          } finally {
            window.turnstile?.reset(widget.current)
            setToken('')
          }
        }}
      >
        <Field name="name" label="Name" />
        <Field name="email" type="email" label="Email" />
        <Field name="subject" label="Subject" />
        <label>
          Inquiry category
          <select name="category">
            <option>General</option>
            <option>Collaboration</option>
            <option>Project</option>
          </select>
        </label>
        <Field name="message" label="Message" type="textarea" />
        <div ref={el} />
        {!key && <p>Contact delivery is awaiting configuration.</p>}
      </Form>
    </>
  )
}
export default function App() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="/guestbook" element={<Guestbook />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/projects/:slug" element={<Detail kind="projects" />} />
      {[
        'projects',
        'skills',
        'education',
        'experience',
        'certifications',
        'achievements',
        'resume',
        'links',
      ].map((k) => (
        <Route
          key={k}
          path={'/' + k}
          element={
            <Collection
              kind={k}
              title={k === 'resume' ? 'Résumé' : k[0].toUpperCase() + k.slice(1)}
            />
          }
        />
      ))}
      {['now', 'uses', 'roadmap', 'privacy', 'terms'].map((k) => (
        <Route key={k} path={'/' + k} element={<Detail fixed={k} kind="pages" />} />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
