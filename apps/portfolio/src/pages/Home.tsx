import { Link } from 'react-router-dom'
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
import { useEntries } from '@shefin/ui'
import { api, origins } from '@shefin/api-client'
import { safeLink } from '@shefin/utils'
import { useOwner } from '../hooks/useOwner'
export function Home() {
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
