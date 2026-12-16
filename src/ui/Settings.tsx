import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { RotateCcw } from 'lucide-react'
import { correctedReport, type Correction } from '../corrections'
import { parseIso } from '../dates'
import { groupDraftRows, renderDraft } from '../drafts'
import { parseCsv, type ParsedCsv } from '../import'
import { ACTIVE, type Preferences, type Template, type Thresholds } from '../model'
import { DEFAULTS, validatePreferences } from '../preferences'
import { WEEKLY_WAIT } from '../rules'
import { VARIABLES, type Variable } from '../template'

const fields = { subject: 'Subject', greeting: 'Greeting', introduction: 'Introduction', signoff: 'Sign-off' } as const
const fieldKeys = Object.keys(fields) as (keyof Template)[]
const exampleDate = '2026-11-30'
const example = parseCsv(new TextEncoder().encode([
  'Candidate Name,Email,Job Title,Hiring Manager,Status,Status Date',
  'Jordan Reed,jordan@example.com,Office Assistant,Alex Morgan,New candidate,2026-11-20',
  'Casey Ellis,casey@example.com,Support Associate,Alex Morgan,Offer Sent,2026-11-21',
].join('\n')))

type WordingControl = HTMLInputElement | HTMLTextAreaElement

function formValues(p: Preferences) {
  return {
    waits: Object.fromEntries(ACTIVE.map(s => [s, String(p.thresholds[s])])),
    template: { ...p.template },
  }
}

interface Props {
  preferences: Preferences
  parsed?: ParsedCsv
  date: string
  manager: string
  changes: Correction[]
  onApply: (next: Preferences, reset: boolean) => void
  onCancel: () => void
}

export function Settings({ preferences, parsed, date, manager, changes, onApply, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState(() => formValues(preferences))
  const [wording, setWording] = useState(false)
  const [error, setError] = useState('')
  const [reset, setReset] = useState(false)
  const [focusedField, setFocusedField] = useState<keyof Template>('subject')
  const [previewManager, setPreviewManager] = useState(manager)
  const controls = useRef<Partial<Record<keyof Template, WordingControl | null>>>({})
  const caret = useRef<{ control: WordingControl; position: number } | null>(null)

  const thresholds = useMemo(() => Object.fromEntries(ACTIVE.map(status => {
    const value = form.waits[status].trim()
    return [status, value ? Number(value) : NaN]
  })) as Thresholds, [form.waits])
  const waitsValid = ACTIVE.every(status => Number.isSafeInteger(thresholds[status]) && thresholds[status] >= 0)
  const preview = useMemo(() => {
    if (!wording || !waitsValid) return null
    const groups = parsed && parseIso(date)
      ? groupDraftRows(correctedReport(parsed, date, thresholds, changes).rows).filter(group => group.included.length || group.questions.length)
      : []
    if (groups.length) return { groups, date, fictional: false }
    return { groups: groupDraftRows(correctedReport(example, exampleDate, thresholds, []).rows), date: exampleDate, fictional: true }
  }, [wording, waitsValid, parsed, date, thresholds, changes])
  const group = preview?.groups.find(item => item.manager === previewManager) ?? preview?.groups[0]
  const draft = preview && group ? renderDraft(group, preview.date, form.template) : null

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  useLayoutEffect(() => {
    if (!caret.current) return
    const { control, position } = caret.current
    control.focus()
    control.setSelectionRange(position, position)
    caret.current = null
  }, [form.template])

  function submit(event: FormEvent) {
    event.preventDefault()
    const next = { thresholds, template: form.template }
    const message = validatePreferences(next)
    if (message) {
      setError(message)
      setWording(waitsValid)
      return
    }
    onApply(next, reset)
  }

  function restore() {
    setError('')
    setForm(formValues(DEFAULTS))
    setReset(true)
  }

  function markEdited() {
    setReset(false)
    setError('')
  }

  function changeText(key: keyof Template, value: string) {
    markEdited()
    setForm(previous => ({ ...previous, template: { ...previous.template, [key]: value } }))
  }

  function insert(variable: Variable) {
    const control = controls.current[focusedField]
    if (!control) return
    const value = control.value
    const start = control.selectionStart ?? value.length
    const end = control.selectionEnd ?? start
    caret.current = { control, position: start + variable.length }
    changeText(focusedField, value.slice(0, start) + variable + value.slice(end))
  }

  const variableButtons = <div key="variables" className="wording-variables" role="group" aria-labelledby="wording-insert">
    <p className="field-label" id="wording-insert">Insert into {fields[focusedField].toLowerCase()}</p>
    <div>{VARIABLES.map(variable => <button key={variable} type="button" onClick={() => insert(variable)}>{variable}</button>)}</div>
  </div>

  return (
    <dialog ref={dialog} closedby="any" aria-labelledby="settings-heading" className={`settings-modal${wording ? ' wording-open' : ''}`}
      onClose={event => { if (!event.currentTarget.open) onCancel() }}>
      <form onSubmit={submit} noValidate>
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
            <p className="muted">Count calendar days from the status date, starting at zero. A 2-day wait first flags on day 3.</p>
            <p className="muted">Active applications also appear after more than {WEEKLY_WAIT} days. If the configured wait still applies, look under Please verify to check progress and respect any agreed timing.</p>
            {ACTIVE.map(status => <label className="wait-row" key={status}>
              {status}
              <span><input type="number" min={0} step={1} inputMode="numeric" data-testid="threshold" data-status={status}
                value={form.waits[status]} onChange={e => {
                  markEdited()
                  setForm({ ...form, waits: { ...form.waits, [status]: e.target.value } })
                }} />
                days</span>
            </label>)}
          </section>
          <section hidden={!wording}>
            <div className="wording-layout">
              <div className="wording-editor">
                <p className="muted wording-privacy">Shared across managers. Keep personal details out of saved wording.</p>
                {fieldKeys.flatMap(key => {
                  const props = {
                    id: 'wording-' + key,
                    value: form.template[key],
                    'data-testid': key === 'greeting' ? key : 'template-' + key,
                    ref: (control: WordingControl | null) => { controls.current[key] = control },
                    onFocus: () => setFocusedField(key),
                    onChange: (e: { target: { value: string } }) => changeText(key, e.target.value),
                  }
                  const field = <div key={key} className="field wording-field">
                    <label htmlFor={props.id}>{fields[key]}</label>
                    {key === 'introduction' || key === 'signoff' ? <textarea rows={2} {...props}/>
                      : <input type="text" {...props} aria-describedby={key === 'subject' ? 'subject-help' : undefined} />}
                    {key === 'subject' && <p id="subject-help" className="hint">Include all three variables. {'{Applications}'} shows separate counts for follow-ups and questions.</p>}
                  </div>
                  // Put the buttons after their field in the keyboard tab order.
                  return key === focusedField ? [field, variableButtons] : [field]
                })}
              </div>
              {wording && <section className="wording-preview" aria-labelledby="wording-preview-heading">
                <h3 id="wording-preview-heading">Email preview</h3>
                {preview?.fictional && <p className="muted">Fictional example</p>}
                {preview && !preview.fictional && <label className="field wording-field">
                  <span className="field-label">Preview manager</span>
                  <select value={group?.manager} onChange={event => setPreviewManager(event.target.value)}>
                    {preview.groups.map(item => <option key={item.manager}>{item.manager}</option>)}
                  </select>
                </label>}
                {draft ? <>
                  <label className="field-label" htmlFor="preview-subject">Preview subject</label>
                  <textarea id="preview-subject" className="preview-subject" rows={2} readOnly value={draft.subject} />
                  <p className="field-label" id="preview-body-label">Preview body</p>
                  {/* renderDraft escapes every CSV and template value. */}
                  <div className="preview-body" role="document" aria-labelledby="preview-body-label" dangerouslySetInnerHTML={{ __html: draft.html }} />
                </> : <p className="muted">Enter valid waiting periods to preview an email.</p>}
              </section>}
            </div>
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
