import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/context'
import Field from '../components/Field'
import Logo from '../components/Logo'
import { api } from '../dashboard/api'

const copy = {
  login: { heading: 'Welcome back', sub: 'Log in to manage your bot, update what it knows and see what visitors are asking.', submit: 'Log in', switchText: 'New to Wren?', switchAction: 'Create an account' },
  signup: { heading: 'Create your Wren account', sub: 'Get your API key and teach your bot about your business in a few minutes.', submit: 'Create account', switchText: 'Already have an account?', switchAction: 'Log in' },
}

export default function AuthPage() {
  const navigate = useNavigate()
  const { setUser } = useAuth()
  const [mode, setMode] = useState(window.location.hash === '#signup' ? 'signup' : 'login')
  const [showPassword, setShowPassword] = useState(false)
  const [values, setValues] = useState({ name: '', email: '', password: '', terms: false })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const c = copy[mode]
  function changeMode(next) { setMode(next); window.history.replaceState(null, '', `/auth#${next}`); setErrors({}); setError('') }
  function validate() {
    const next = {}
    if (mode === 'signup' && values.name.trim().length < 2) next.name = 'Please enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = 'Enter a valid email address.'
    if (values.password.length < 8) next.password = 'Use at least 8 characters.'
    if (mode === 'signup' && !values.terms) next.terms = 'Please accept the terms to continue.'
    setErrors(next); return Object.keys(next).length === 0
  }
  async function submit(event) {
    event.preventDefault()
    if (!validate()) return
    try {
      const payload = {
        ...(mode === 'signup' ? { name: values.name.trim() } : {}),
        email: values.email.trim(),
        password: values.password,
      }
      const data = await api.post(`/auth/${mode}`, payload)
      setUser(data.user)
      navigate('/dashboard')
    } catch (error) {
      setError(error.message)
    }
  }
  const field = (name, value) => setValues(prev => ({ ...prev, [name]: value }))
  return <div className="auth-page"><nav className="nav"><div className="container nav-inner"><Logo back /><a className="muted-link" href="/">← Back to home</a></div></nav><main className="auth-main container"><div className="auth-message"><h1>{c.heading}</h1><p>{c.sub}</p><ul><li>⌕ One API key, one line of code</li><li>✦ Teach it with your own content</li><li>◷ Answers visitors around the clock</li></ul></div><div className="auth-card"><div className="pills"><button className={mode === 'login' ? 'active' : ''} onClick={() => changeMode('login')}>Log in</button><button className={mode === 'signup' ? 'active' : ''} onClick={() => changeMode('signup')}>Sign up</button></div><form onSubmit={submit} noValidate>
    {mode === 'signup' && <Field label="Full name" error={errors.name}><input value={values.name} onChange={e => field('name', e.target.value)} placeholder="Your name" autoComplete="name" /></Field>}
    <Field label="Email" error={errors.email}><input type="email" value={values.email} onChange={e => field('email', e.target.value)} placeholder="you@company.com" autoComplete="email" /></Field>
    <Field label="Password" error={errors.password}><div className="password"><input type={showPassword ? 'text' : 'password'} value={values.password} onChange={e => field('password', e.target.value)} placeholder="At least 8 characters" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? '◉' : '◎'}</button></div></Field>
    {mode === 'signup' && <Field error={errors.terms}><label className="terms"><input type="checkbox" checked={values.terms} onChange={e => field('terms', e.target.checked)} /> <span>I agree to the <u>Terms</u> and <u>Privacy Policy</u>.</span></label></Field>}
    <p className="form-message">{error}</p><button className="button button-dark submit" type="submit">{c.submit}</button>
  </form><p className="switch">{c.switchText} <button onClick={() => changeMode(mode === 'login' ? 'signup' : 'login')}>{c.switchAction}</button></p></div></main></div>
}
