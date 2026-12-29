import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { Button } from '../components/Button'
import { Field } from '../components/Field'
import { Screen } from '../components/Screen'
import { Alert } from '../components/States'
import { api, ApiError } from '../lib/api'
import { safeNext, useUser } from '../lib/session'
import type { User } from '../lib/types'

const TABS = [
  { isNew: false, label: 'Sign in' },
  { isNew: true, label: 'Create account' },
]

const homeOf = (user: User) => (user.role === 'pharmacist' ? '/review' : '/')

export function SignIn() {
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const { data: user } = useUser()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const form = useRef<HTMLFormElement>(null)
  const [isNew, setIsNew] = useState(false)
  const [values, setValues] = useState({ name: '', email: '', password: '' })

  const enter = useMutation({
    mutationFn: () => (isNew ? api.register(values) : api.signIn(values)),
    onSuccess: async ({ user: signedIn }) => {
      await navigate(next ?? homeOf(signedIn), { replace: true })
      queryClient.setQueryData(['me'], signedIn)
    },
    onError: () =>
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(),
      ),
  })

  if (user && !enter.isSuccess) return <Navigate to={next ?? homeOf(user)} replace />

  const errors = enter.error instanceof ApiError ? enter.error.fields : {}
  const field = (name: keyof typeof values) => ({
    name,
    value: values[name],
    error: errors[name],
    required: true,
    onChange: (event: { target: { value: string } }) =>
      setValues({ ...values, [name]: event.target.value }),
  })
  const title = isNew ? 'Create account' : 'Sign in'

  function submit(event: FormEvent) {
    event.preventDefault()
    enter.mutate()
  }

  return (
    <Screen id="S6" title={title} trail={[{ label: 'Shop', to: '/' }]}>
      <div className="max-w-md rounded-panel border border-line bg-surface p-6">
        {next && <p className="mb-4">You will continue where you left off.</p>}
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-control bg-page p-1">
          {TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              aria-pressed={isNew === tab.isNew}
              className="h-10 rounded-control font-semibold text-ink-soft aria-pressed:bg-surface aria-pressed:text-gentian"
              onClick={() => {
                setIsNew(tab.isNew)
                enter.reset()
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-4">
          {enter.error && <Alert>{enter.error.message}</Alert>}
          {isNew && <Field label="Full name" autoComplete="name" {...field('name')} />}
          <Field label="Email" type="email" autoComplete="email" {...field('email')} />
          <Field
            label="Password"
            type="password"
            hint={isNew ? 'At least 8 characters' : undefined}
            autoComplete={isNew ? 'new-password' : 'current-password'}
            {...field('password')}
          />
          <Button type="submit" disabled={enter.isPending}>
            {enter.isPending ? 'One moment' : title}
          </Button>
        </form>
      </div>
    </Screen>
  )
}
