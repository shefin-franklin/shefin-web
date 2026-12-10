import { useEffect, useRef, useState } from 'react'
import { Title, Field, Form } from '@shefin/ui'
import { api } from '@shefin/api-client'
export function Contact() {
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
