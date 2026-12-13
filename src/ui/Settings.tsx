import { useState, type FormEvent } from 'react'
import { RotateCcw, ShieldAlert } from 'lucide-react'
import { ACTIVE, type Preferences, type Template } from '../model'

const TEMPLATE_FIELDS: { key: keyof Template; label: string; hint: string; multiline?: boolean }[] = [
  { key: 'subject', label: 'Subject prefix', hint: 'Followed by “ — manager · count · date”.' },
  { key: 'greeting', label: 'Greeting', hint: 'Followed by “ manager name,”.' },
  { key: 'introduction', label: 'Introduction', hint: 'Shown before the candidate list.', multiline: true },
  { key: 'signoff', label: 'Sign-off', hint: 'Shown after the candidate list.', multiline: true },
]

type Form = { waits: Record<string, string>; template: Template }

function toForm(p: Preferences): Form {
  return {
    waits: Object.fromEntries(ACTIVE.map((s) => [s, String(p.thresholds[s])])),
    template: { ...p.template },
  }
}

function toNumber(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value)
}

export function Settings({
  preferences, onApply, onReset,
}: {
  preferences: Preferences
  /** Returns an error message, or an empty string when applied. */
  onApply: (candidate: unknown) => string
  onReset: () => void
}) {
  const [form, setForm] = useState(() => toForm(preferences))
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    const candidate = {
      thresholds: Object.fromEntries(ACTIVE.map((s) => [s, toNumber(form.waits[s])])),
      template: form.template,
    }
    setError(onApply(candidate))
  }

  return (
    <form className="settings" onSubmit={submit} noValidate aria-describedby={error ? 'settings-error' : undefined}>
      <fieldset className="settings-group">
        <legend>Waiting periods</legend>
        <p className="hint">An application is flagged when its days in status are greater than the wait. Rejected applications stay out of emails. Conflicting records are held for review.</p>
        <div className="wait-grid">
          {ACTIVE.map((status) => {
            const id = `wait-${status.replace(/\s+/g, '-').toLowerCase()}`
            return (
              <div className="field wait" key={status}>
                <label htmlFor={id}>{status}</label>
                <div className="input-suffix">
                  <input
                    id={id}
                    data-testid="threshold"
                    data-status={status}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={form.waits[status]}
                    onChange={(e) => setForm((f) => ({ ...f, waits: { ...f.waits, [status]: e.target.value } }))}
                  />
                  <span aria-hidden>days</span>
                </div>
              </div>
            )
          })}
        </div>
      </fieldset>
      <fieldset className="settings-group">
        <legend>Shared wording</legend>
        <p className="hint privacy">
          <ShieldAlert size={14} aria-hidden /> This wording is saved in this browser. Keep names, addresses and other personal information out of it.
        </p>
        <div className="template-grid">
          {TEMPLATE_FIELDS.map(({ key, label, hint, multiline }) => {
            const id = `template-${key}`
            const props = {
              id,
              value: form.template[key],
              'aria-describedby': `${id}-hint`,
              onChange: (e: { target: { value: string } }) =>
                setForm((f) => ({ ...f, template: { ...f.template, [key]: e.target.value } })),
            }
            return (
              <div className={multiline ? 'field field-wide' : 'field'} key={key}>
                <label htmlFor={id}>{label}</label>
                {multiline
                  ? <textarea rows={3} {...props} />
                  : <input type="text" data-testid={key === 'greeting' ? 'greeting' : `template-${key}`} {...props} />}
                <span className="hint" id={`${id}-hint`}>{hint}</span>
              </div>
            )
          })}
        </div>
      </fieldset>
      {error && <p className="error-text" id="settings-error" role="alert">{error}</p>}
      <div className="settings-actions">
        <button type="submit" className="btn btn-primary" data-testid="apply">Apply settings</button>
        <button type="button" className="btn btn-ghost" data-testid="reset" onClick={() => { setError(''); onReset() }}>
          <RotateCcw size={15} aria-hidden /> Reset to defaults
        </button>
      </div>
    </form>
  )
}
