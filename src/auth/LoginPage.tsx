import { sourceMode } from './sourceMode'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { Navigate, useLocation } from 'react-router-dom'
import { brandAssets } from '../data/brandAssets'
import { staffRoles, type StaffRole } from '../domain/staffRoles'
import { useDemoSession } from './DemoSession'
import { staffRoleOptions } from './staffRoleOptions'
import './login.css'

export function LoginPage() {
  const [role, setRole] = useState<StaffRole>('ADMIN')
  const [email, setEmail] = useState('')
  const [accounts, setAccounts] = useState<{ role: StaffRole; email: string }[]>([])
  const [visible, setVisible] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const { session, login, ready, statusError } = useDemoSession()
  const { state } = useLocation()
  const selected = staffRoleOptions[role]

  useEffect(() => { document.title = 'Giriş | SonLokma CRM' }, [])

  useEffect(() => {
    if (sourceMode !== 'demo') return
    const controller = new AbortController()
    void fetch('/api/demo/accounts', { signal: controller.signal }).then(response => response.json())
      .then(data => { if (!controller.signal.aborted && Array.isArray(data.accounts)) setAccounts(data.accounts) })
      .catch(() => {})
    return () => controller.abort()
  }, [])

  if (session) return <Navigate to={session.allowedPaths.includes(state?.from) ? state.from : '/'} replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await login({ role, email, password })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Giriş tamamlanamadı.')
    } finally {
      setPending(false)
    }
  }

  return <main className="login-layout">
    <aside className="login-brand" aria-hidden="true">
      <img className="login-brand-mark" src={brandAssets.logo} alt="" />
      <div className="login-brand-art"><img src={brandAssets.mascot} alt="" /></div>
      <p>SonLokma CRM</p>
    </aside>
    <section className="login-panel" aria-labelledby="login-title">
      <header className="login-heading">
        <img src={brandAssets.logo} alt="SonLokma" />
        <h1 id="login-title">SonLokma CRM</h1>

      </header>

      {sourceMode !== 'disabled' ? <form className="login-form" onSubmit={submit}>
        <fieldset className="role-picker" disabled={pending}>
          <legend>Giriş rolü</legend>
          <div className="role-grid">
            {staffRoles.map(code => {
              const { label, Icon } = staffRoleOptions[code]
              return <label className="role-option" key={code}>
                <input type="radio" name="role" value={code} checked={role === code}
                  onChange={() => { setRole(code); setError('') }} />
                <span className="role-card">
                  <span className="role-icon"><Icon size={21} aria-hidden="true" /></span>
                  <strong>{label}</strong>
                </span>
              </label>
            })}
          </div>
        </fieldset>

        <label className="login-field">E-posta
          <input type="email" autoComplete="username" required maxLength={254} value={email}
            onChange={event => setEmail(event.target.value)} disabled={pending} />
        </label>
        <div className="login-field">
          <label htmlFor="staff-password">Şifre</label>
          <div className="login-password">
            <input id="staff-password" type={visible ? 'text' : 'password'} autoComplete="current-password"
              required maxLength={128} value={password} onChange={event => setPassword(event.target.value)} disabled={pending} />
            <button className="icon-button" type="button" aria-pressed={visible}
              aria-label={visible ? 'Şifreyi gizle' : 'Şifreyi göster'} onClick={() => setVisible(value => !value)}>
              {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {accounts.some(account => account.role === role) && <label className="login-field">Hesap
          <select value={accounts.some(account => account.role === role && account.email === email) ? email : ''}
            disabled={pending} onChange={event => { setEmail(event.target.value); setPassword(''); setError('') }}>
            <option value="">Hesap seçin</option>
            {accounts.filter(account => account.role === role).map(account =>
              <option key={account.email} value={account.email}>{account.email}</option>)}
          </select>
        </label>}
        {(error || statusError) && <p className="login-error" role="alert">{error || statusError}</p>}
        <button className="button login-submit" type="submit" disabled={pending || !ready}>
          {pending ? 'Giriş yapılıyor…' : selected.label + ' Olarak Giriş Yap'}
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form> : <p className="login-production"><LockKeyhole size={18} aria-hidden="true" /> Personel giriş servisi yapılandırılmamış.</p>}
    </section>
  </main>
}
