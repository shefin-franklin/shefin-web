import { EntryBody } from '@shefin/ui'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Title } from '@shefin/ui'
import { useOwner } from '../hooks/useOwner'
export function About() {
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
        <EntryBody entry={p} />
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
