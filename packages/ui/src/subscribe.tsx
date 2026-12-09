import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { api } from '@shefin/api-client'
import { Button } from './button'
const schema = z.object({ email: z.email('Enter a valid email address.').max(254) })
export function Subscribe() {
  const [message, setMessage] = useState(''),
    {
      register,
      handleSubmit,
      formState: { errors, isSubmitting },
    } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) })
  return (
    <form
      className="form"
      noValidate
      onSubmit={handleSubmit(async (values) => {
        try {
          setMessage(await api<string>('/newsletter', 'POST', values))
        } catch (e) {
          setMessage((e as Error).message)
        }
      })}
    >
      <label>
        Email address
        <input
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'subscription-error' : undefined}
          {...register('email')}
        />
      </label>
      {errors.email && (
        <p id="subscription-error" role="alert">
          {errors.email.message}
        </p>
      )}
      <Button disabled={isSubmitting}>{isSubmitting ? 'Subscribing…' : 'Subscribe'}</Button>
      <span role="status">{message}</span>
    </form>
  )
}
