import { useParams, useSearchParams } from 'react-router-dom'
import { Title, Form, Subscribe } from '@shefin/ui'
import { api } from '@shefin/api-client'

export function Newsletter() {
  return (
    <section className="section">
      <div className="panel">
        <small>Newsletter</small>
        <h2>New articles by email</h2>
        <Subscribe />
      </div>
    </section>
  )
}

/** Email links require an explicit confirmation before changing subscription state. */
export function Subscription() {
  const { action } = useParams(),
    [p] = useSearchParams()
  return (
    <>
      <Title title={action === 'verify' ? 'Confirm subscription' : 'Unsubscribe'} />
      <Form
        label="Confirm"
        submit={() => api('/newsletter/' + action, 'POST', { token: p.get('token') })}
      >
        {null}
      </Form>
    </>
  )
}
