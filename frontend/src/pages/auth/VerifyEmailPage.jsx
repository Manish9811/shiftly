import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import AuthLayout from '../../components/layout/AuthLayout'
import FormAlert from '../../components/auth/FormAlert'
import { Button } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { classNames } from '../../utils/format'

const CODE_LENGTH = 6
const RESEND_SECONDS = 30

/** Six separate digit boxes that behave like one input (typing, backspace, paste) */
function OtpInput({ digits, setDigits, hasError, disabled }) {
  const refs = useRef([])

  function setDigit(index, value) {
    const next = [...digits]
    next[index] = value
    setDigits(next)
  }

  function handleChange(index, e) {
    const value = e.target.value.replace(/\D/g, '')
    if (!value) return setDigit(index, '')
    // If several digits arrive at once (autofill), spread them across boxes
    if (value.length > 1) return handlePaste(index, value)
    setDigit(index, value)
    if (index < CODE_LENGTH - 1) refs.current[index + 1].focus()
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) refs.current[index - 1].focus()
    if (e.key === 'ArrowLeft' && index > 0) refs.current[index - 1].focus()
    if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) refs.current[index + 1].focus()
  }

  function handlePaste(start, text) {
    const pasted = text.replace(/\D/g, '').slice(0, CODE_LENGTH - start).split('')
    const next = [...digits]
    pasted.forEach((d, i) => (next[start + i] = d))
    setDigits(next)
    refs.current[Math.min(start + pasted.length, CODE_LENGTH - 1)].focus()
  }

  return (
    <fieldset>
      <legend className="mb-2 block text-sm font-medium text-slate-700">Verification code</legend>
      <div className="flex gap-2 sm:gap-3">
        {digits.map((digit, i) => (
          <input
            key={i}
            ref={(el) => (refs.current[i] = el)}
            value={digit}
            onChange={(e) => handleChange(i, e)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={(e) => {
              e.preventDefault()
              handlePaste(i, e.clipboardData.getData('text'))
            }}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            maxLength={CODE_LENGTH}
            disabled={disabled}
            aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`}
            aria-invalid={hasError}
            className={classNames(
              'h-12 w-full min-w-0 rounded-lg border text-center text-xl font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40 sm:h-14',
              hasError ? 'border-red-400 bg-red-50' : 'border-slate-300 focus:border-brand-500'
            )}
          />
        ))}
      </div>
    </fieldset>
  )
}

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const email = params.get('email') || ''
  const location = useLocation()
  const { verifyEmail, startSession, resendCode, isAuthenticated } = useAuth()
  const navigate = useNavigate()

  const [digits, setDigits] = useState(Array(CODE_LENGTH).fill(''))
  const [error, setError] = useState('')
  // Message from sign-up: tells the user whether the email really went out
  const [notice, setNotice] = useState(() => {
    const state = location.state || {}
    if (state.emailSent) return { type: 'success', text: `We emailed a 6-digit code to ${email}. It expires in 10 minutes.` }
    if (state.emailMessage) return { type: 'warning', text: state.emailMessage }
    return null
  })
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [verifiedUser, setVerifiedUser] = useState(null)
  const verified = Boolean(verifiedUser)
  // Keep the latest startSession in a ref so the redirect timer isn't reset by re-renders
  const startSessionRef = useRef(startSession)
  startSessionRef.current = startSession
  const [secondsLeft, setSecondsLeft] = useState(location.state?.resendFirst ? 0 : RESEND_SECONDS)

  // Countdown before "Resend code" becomes available
  useEffect(() => {
    if (secondsLeft <= 0) return
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [secondsLeft])

  // After success, pause briefly on the success message, then enter the app
  useEffect(() => {
    if (!verifiedUser) return
    const timer = setTimeout(() => {
      startSessionRef.current(verifiedUser)
      navigate('/dashboard', { replace: true })
    }, 1500)
    return () => clearTimeout(timer)
  }, [verifiedUser, navigate])

  if (!verified && isAuthenticated) return <Navigate to="/dashboard" replace />
  if (!email) return <Navigate to="/signup" replace />

  const code = digits.join('')

  async function handleSubmit(e) {
    e.preventDefault()
    if (code.length < CODE_LENGTH) return setError('Enter all 6 digits of the code.')
    setLoading(true)
    setError('')
    try {
      // The server checks the code and sets the login cookie
      const payload = await verifyEmail(email, code)
      setVerifiedUser(payload)
    } catch (err) {
      setError(err.message)
      setDigits(Array(CODE_LENGTH).fill(''))
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    setResending(true)
    setError('')
    try {
      const result = await resendCode(email)
      setNotice(result.emailSent ? { type: 'success', text: `A new code is on its way to ${email}.` } : { type: 'warning', text: result.emailMessage })
      setSecondsLeft(RESEND_SECONDS)
    } catch (err) {
      setError(err.message)
    } finally {
      setResending(false)
    }
  }

  if (verified) {
    return (
      <AuthLayout title="Email verified!">
        <div role="status" className="flex flex-col items-center rounded-xl border border-emerald-200 bg-emerald-50 p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-600" aria-hidden="true" />
          <p className="mt-3 font-semibold text-emerald-900">Your account is ready.</p>
          <p className="mt-1 text-sm text-emerald-800">Taking you to your dashboard…</p>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Verify your email" subtitle={<>Enter the 6-digit code we sent to <span className="font-semibold text-slate-700">{email}</span>.</>}>
      {notice?.type === 'warning' && <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{notice.text}</p>}
      <FormAlert>{error}</FormAlert>
      <FormAlert type="success">{notice?.type === 'success' ? notice.text : ''}</FormAlert>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <OtpInput digits={digits} setDigits={(d) => { setDigits(d); setError('') }} hasError={Boolean(error)} disabled={loading} />
        <Button type="submit" className="w-full" loading={loading}>Verify email</Button>
      </form>

      <div className="mt-6 text-center text-sm text-slate-600">
        Didn’t get a code?{' '}
        {secondsLeft > 0 ? (
          <span aria-live="polite">Resend available in <span className="font-semibold tabular-nums">0:{String(secondsLeft).padStart(2, '0')}</span></span>
        ) : (
          <button onClick={handleResend} disabled={resending} className="font-semibold text-brand-700 hover:underline disabled:opacity-60">
            {resending ? 'Sending…' : 'Resend code'}
          </button>
        )}
      </div>
      <p className="mt-8 text-center text-sm">
        <Link to="/signup" className="font-medium text-slate-500 hover:text-slate-700">← Use a different email</Link>
      </p>
    </AuthLayout>
  )
}
