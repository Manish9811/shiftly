import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { TextField } from '../ui'

/** Password input with a show/hide toggle */
export default function PasswordField(props) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <TextField type={visible ? 'text' : 'password'} inputClassName="pr-10" {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-[30px] rounded p-1 text-slate-400 hover:text-slate-600"
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}
