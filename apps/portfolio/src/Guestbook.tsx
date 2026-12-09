import { Title, Form, Field, useData, Feedback, Empty } from '@shefin/ui'
import { api } from '@shefin/api-client'
import { loginLink } from '@shefin/auth-client'
import type { Identity } from '@shefin/types'
export default function Guestbook() {
  const user = useData<Identity>('/auth/me'),
    q = useData<{ _id: string; name: string; message: string }[]>('/guestbook')
  return (
    <>
      <Title kicker="Portfolio" title="Guestbook">
        Leave a note for Shefin. Entries appear after moderation.
      </Title>
      {user.data ? (
        <Form label="Leave a note" submit={(d) => api('/guestbook', 'POST', Object.fromEntries(d))}>
          <Field name="message" label="Your note" type="textarea" />
        </Form>
      ) : (
        <a className="button" href={loginLink()}>
          Sign in to leave a note
        </a>
      )}
      <section className="section">
        {q.error ? (
          <Feedback error={q.error} />
        ) : q.data?.length ? (
          q.data.map((e) => (
            <article className="panel" key={e._id}>
              <h3>{e.name}</h3>
              <p>{e.message}</p>
            </article>
          ))
        ) : (
          <Empty>{q.isPending ? 'Loading notes…' : 'No published notes yet.'}</Empty>
        )}
      </section>
    </>
  )
}
