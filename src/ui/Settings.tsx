import { useEffect, useRef, useState, type FormEvent } from 'react'
import { RotateCcw } from 'lucide-react'
import { ACTIVE, type Preferences, type Template, type Thresholds } from '../model'
import { DEFAULTS, validatePreferences } from '../preferences'

const fields = [
  ['subject', 'Subject prefix'], ['greeting', 'Greeting'],
  ['introduction', 'Introduction'], ['signoff', 'Sign-off'],
] as const

function formValues(p: Preferences) {
  return {
    waits: Object.fromEntries(ACTIVE.map(s => [s, String(p.thresholds[s])])),
    template: { ...p.template },
  }
}

interface Props {
  preferences: Preferences
  onApply: (next: Preferences, reset: boolean) => void
  onCancel: () => void
}

export function Settings({ preferences, onApply, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState(() => formValues(preferences))
  const [wording, setWording] = useState(false)
  const [error, setError] = useState('')
  const [reset, setReset] = useState(false)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  function submit(event: FormEvent) {
    event.preventDefault()
    const thresholds = Object.fromEntries(ACTIVE.map(status => {
      const value = form.waits[status].trim()
      return [status, value ? Number(value) : NaN]
    })) as Thresholds
    const next = { thresholds, template: form.template }
    const message = validatePreferences(next)
    if (message) {
      setError(message)
      setWording(!ACTIVE.some(status => !Number.isSafeInteger(thresholds[status]) || thresholds[status] < 0))
      return
    }
    onApply(next, reset)
  }

  function restore() {
    setError('')
    setForm(formValues(DEFAULTS))
    setReset(true)
  }

  function changeText(key: keyof Template, value: string) {
    setForm({ ...form, template: { ...form.template, [key]: value } })
  }

  return (
    <dialog ref={dialog} aria-labelledby="settings-heading" onCancel={onCancel} className="settings-modal">
      <form onSubmit={submit} noValidate onChange={() => { setReset(false); setError('') }}>
        <div className="settings-head">
          <h2 id="settings-heading">Settings</h2>
          <button type="button" className="link-btn restore" data-testid="reset" onClick={restore}>
            <RotateCcw size={15} aria-hidden /> Restore defaults
          </button>
        </div>
        <div className="settings-pages">
          <button type="button" aria-pressed={!wording} onClick={() => setWording(false)}>Waiting periods</button>
          <button type="button" data-testid="wording" aria-pressed={wording} onClick={() => setWording(true)}>Email wording</button>
        </div>
        <div className="settings-content">
          <section hidden={wording}>
            <p className="muted">Flag after this many calendar days. A 3-day wait flags on day 4.</p>
            {ACTIVE.map(status => <label className="wait-row" key={status}>
              {status}
              <span><input type="number" min={0} step={1} inputMode="numeric" data-testid="threshold" data-status={status}
                value={form.waits[status]} onChange={e => setForm({ ...form, waits: { ...form.waits, [status]: e.target.value } })} />
                days</span>
            </label>)}
          </section>
          <section hidden={!wording}>
            <p className="muted">Shared across managers. Keep personal details out of saved wording.</p>
            {fields.map(([key,label]) => {
              const props = {
                'aria-label': label,
                value: form.template[key],
                'data-testid': key === 'greeting' ? key : 'template-' + key,
                onChange: (e: { target: { value: string } }) => changeText(key, e.target.value),
              }
              return <label key={key} className="field wording-field">{label}
                {key === 'introduction' || key === 'signoff' ? <textarea rows={2} {...props}/> : <input type="text" {...props}/>}
              </label>
            })}
            <p className="small muted">Manager name, count, date and application details are added automatically.</p>
          </section>
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        {reset && <p className="settings-status" role="status">Default waits and wording loaded. Apply to save or cancel to keep your settings.</p>}
        <div className="settings-actions">
          <button type="button" data-testid="cancel-settings" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn btn-primary" data-testid="apply">Apply changes</button>
        </div>
      </form>
    </dialog>
  )
}
