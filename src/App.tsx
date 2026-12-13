import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { AlertCircle, CalendarDays, FileSpreadsheet, FileUp, Loader2, Mail, Settings2, Users, ChevronRight } from 'lucide-react'
import './App.css'
import type { ManagerDraft, Preferences, Report } from './model'
import { parseCsv, type ParsedCsv } from './import'
import { classify } from './applications'
import { makeDrafts } from './drafts'
import { loadPreferences, resetPreferences, savePreferences } from './preferences'
import { plural } from './ui/format'
import { parseIso, todayIso } from './dates'
import { useMediaQuery } from './ui/hooks'
import { Inbox, type Copied, type CopyIssue, type CopyKind } from './ui/Inbox'
import { Settings } from './ui/Settings'
import { Candidates } from './ui/Tables'
import { RecordBreakdown, tally } from './ui/Report'

type Loaded = { name: string; parsed: ParsedCsv }

type View = 'managers' | 'candidates'
interface Destination {
  outcome: 'all' | 'held'
  manager: string
  priority: '' | 'high'
  revision: number
}
const initialDestination: Destination = {outcome: 'all', manager: '', priority: '', revision: 0}

/** Fallback when the clipboard is blocked: select the text so Ctrl+C copies it, with formatting for a preview. */
function selectField(field: HTMLElement | null) {
  if (!field) return
  field.focus()
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.select()
  else getSelection()?.selectAllChildren(field)
}

export default function App() {
  const [initial] = useState(loadPreferences)
  const [preferences, setPreferences] = useState(initial.preferences)
  const [storageWarning, setStorageWarning] = useState(initial.warning)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef<HTMLButtonElement>(null)
  const [view, setView] = useState<View>('managers')
  const [destination, setDestination] = useState(initialDestination)
  const [jump, setJump] = useState(0)
  const [visited, setVisited] = useState(false)

  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const [importError, setImportError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [date, setDate] = useState(todayIso)

  const [copied, setCopied] = useState<Copied>({})
  const [copyIssue, setCopyIssue] = useState<CopyIssue>(null)
  const [announcement, setAnnouncement] = useState('')
  const [selected, setSelected] = useState('')
  const narrow = useMediaQuery('(max-width: 880px)')
  const importToken = useRef(0)
  const runToken = useRef(0)


  const dateValid = parseIso(date) !== null
  const derived = useMemo((): { report: Report | null; error: string } => {
    if (!loaded || !dateValid) return { report: null, error: '' }
    try {
      return { report: classify(loaded.parsed, date, preferences.thresholds), error: '' }
    } catch (e) {
      return { report: null, error: e instanceof Error ? e.message : 'The records could not be classified.' }
    }
  }, [loaded, date, dateValid, preferences.thresholds])
  const report = derived.report

  const drafts = useMemo<ManagerDraft[]>(
    () => (report ? makeDrafts(report.rows, date, preferences.template) : []),
    [report, date, preferences.template],
  )
  const draftsRef = useRef(drafts)
  draftsRef.current = drafts

  // A later reset must never revive a copy made before a draft changed.
  useEffect(() => {
    setCopied(previous => {
      if (!Object.keys(previous).length) return previous
      const current: Copied = {}
      for (const { manager, subject, body } of drafts) {
        const entry = previous[manager]
        if (!entry || !body) continue
        current[manager] = {
          subject: entry.subject === subject ? subject : undefined,
          body: entry.body === body ? body : undefined,
        }
      }
      return current
    })
  }, [drafts])

  const t = useMemo(() => (report ? tally(report.rows) : null), [report])
  const ready = drafts.filter((d) => d.included.length > 0).length

  const active = drafts.find((d) => d.manager === selected)
    ?? drafts.find((d) => d.included.length > 0)
    ?? drafts[0]
  const activeName = active?.manager ?? ''

  function switchView(next: View, focus = false) {
    setView(next)
    setCopyIssue(null)
    if (next === 'candidates') setVisited(true)
    if (focus) requestAnimationFrame(() => {
      const target = document.getElementById(next + '-tab')
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest' })
    })
  }

  function showHeld(manager = '', priority: '' | 'high' = '') {
    setDestination(prev => ({outcome: 'held', manager, priority, revision: prev.revision + 1}))
    switchView('candidates', true)
  }

  function showManager(manager: string) {
    setSelected(manager)
    setJump(j => j + 1)
    switchView('managers', true)
  }

  function clearRun() {
    runToken.current++
    setCopied({})
    setCopyIssue(null)
    setAnnouncement('')
  }

  async function importFile(file: File | undefined) {
    if (!file) return
    const token = ++importToken.current
    clearRun()
    setLoaded(null)
    setSelected('')
    setView('managers')
    setVisited(false)
    setDestination(initialDestination)
    setImportError('')
    setBusy(true)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer().catch(() => {
        throw new Error('The file could not be read. Save a fresh export from Discovered and select it again.')
      }))
      if (token !== importToken.current) return
      const parsed = parseCsv(bytes)
      if (token !== importToken.current) return
      setLoaded({ name: file.name, parsed })
    } catch (e) {
      if (token !== importToken.current) return
      setImportError(e instanceof Error ? e.message : 'The file could not be read.')
    } finally {
      if (token === importToken.current) setBusy(false)
    }
  }

  function changeDate(value: string) {
    setDate(value)
    clearRun()
  }

  async function copy(kind: CopyKind, draft: ManagerDraft, field: HTMLElement | null) {
    const run = runToken.current
    const text = draft[kind]
    const stillCurrent = () =>
      run === runToken.current && draftsRef.current.find((d) => d.manager === draft.manager)?.[kind] === text
    try {
      const clipboard = navigator.clipboard
      if (kind === 'body' && clipboard?.write && typeof ClipboardItem === 'function') {
        // One item with both types: mail clients paste the formatting, plain editors the text.
        await clipboard.write([new ClipboardItem({
          'text/html': new Blob([draft.html], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' }),
        })])
      } else {
        if (!clipboard?.writeText) throw new Error('Clipboard unavailable')
        await clipboard.writeText(text)
      }
      if (!stillCurrent()) return
      setCopied((c) => ({ ...c, [draft.manager]: { ...c[draft.manager], [kind]: text } }))
      setCopyIssue((issue) => (issue?.manager === draft.manager && issue.kind === kind ? null : issue))
      setAnnouncement(`${kind === 'subject' ? 'Subject' : 'Body'} copied for ${draft.manager}.`)
    } catch {
      if (!stillCurrent()) return
      selectField(field)
      setCopyIssue({ manager: draft.manager, kind })
      setAnnouncement('')
    }
  }

  function closeSettings() {
    setSettingsOpen(false)
    requestAnimationFrame(() => settingsRef.current?.focus())
  }

  function applySettings(next: Preferences, reset: boolean) {
    runToken.current++
    setCopyIssue(null)
    setAnnouncement(reset ? 'Defaults restored.' : 'Settings applied.')
    setPreferences(next)
    setStorageWarning(reset ? resetPreferences() : savePreferences(next))
    closeSettings()
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    void importFile(e.dataTransfer.files[0])
  }

  const fileInput = (
    <input
      id="csv-file"
      className="file-input"
      data-testid="file"
      type="file"
      accept=".csv,text/csv"
      aria-describedby="file-help"
      onChange={(e) => {
        const input = e.currentTarget
        void importFile(input.files?.[0]).finally(() => { input.value = '' })
      }}
    />
  )

  const dateField = (
    <div className="field date-field">
      <label htmlFor="report-date"><CalendarDays size={14} aria-hidden /> Reporting date</label>
      <input
        id="report-date"
        data-testid="date"
        type="date"
        value={date}
        required
        aria-invalid={!dateValid}
        aria-describedby={dateValid ? undefined : 'date-error'}
        onChange={(e) => changeDate(e.target.value)}
      />
    </div>
  )

  const errors = (
    <>
      {!dateValid && <p className="alert" id="date-error" role="alert"><AlertCircle size={16} aria-hidden /> Choose a valid reporting date to prepare emails.</p>}
      {importError && <p className="alert" role="alert"><AlertCircle size={16} aria-hidden /> <span><strong>This file cannot be used.</strong> {importError}</span></p>}
      {derived.error && <p className="alert" role="alert"><AlertCircle size={16} aria-hidden /> {derived.error}</p>}
      {storageWarning && <p className="alert alert-soft" role="status">{storageWarning}</p>}
    </>
  )

  const urgent = t ? t.urgentAssigned + t.urgentUnassigned : 0

  return (
    <div className="app">
      <header className="topbar">
        <div className="bar-inner">
          <h1><Mail size={21} aria-hidden/> Weekly follow-up</h1>
          {loaded && <div className="file-chip">
            <FileSpreadsheet size={16} aria-hidden />
            <span className="file-name" title={loaded.name}>{loaded.name}</span>
            {fileInput}
            <label htmlFor="csv-file" className="btn btn-ghost btn-sm">Replace file</label>
            <span id="file-help" className="sr-only">Replacing the file clears copy progress.</span>
          </div>}
          {loaded && dateField}
          <button type="button" className="btn btn-ghost" data-testid="settings" ref={settingsRef}
            aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>
            <Settings2 size={16} aria-hidden/> Settings
          </button>
        </div>
      </header>
      <main className="main">
        <p className="sr-only" role="status">{busy ? 'Reading file…' : announcement}</p>
        {errors}
        {!loaded && <section className="start panel" aria-labelledby="start-title">
          <h2 id="start-title">Prepare weekly emails</h2>
          <p className="muted">Choose a Discovered export and reporting date. The CSV stays on this device.</p>
          <div className={dragging ? 'dropzone dragging' : 'dropzone'}
            onDragOver={e => {e.preventDefault(); setDragging(true)}} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
            {fileInput}
            <label htmlFor="csv-file" className="dropzone-label">
              {busy ? <Loader2 size={24} aria-hidden className="spin"/> : <FileUp size={24} aria-hidden/>}
              <span className="dropzone-title">{busy ? 'Reading file…' : 'Choose CSV file'}</span>
              <span className="muted small" id="file-help">or drop it here · UTF-8 CSV</span>
            </label>
          </div>
          {dateField}
        </section>}
        {report && t && <>
          <nav className="view-tabs" aria-label="Report views">
            <button id="managers-tab" data-testid="managers-tab" aria-pressed={view === 'managers'} onClick={() => switchView('managers')}>
              <Mail size={17} aria-hidden/> Managers <span>{drafts.length}</span>
            </button>
            <button id="candidates-tab" data-testid="candidates-tab" aria-pressed={view === 'candidates'} onClick={() => switchView('candidates')}>
              <Users size={17} aria-hidden/> Candidates <span>{t.records.toLocaleString()}</span>
            </button>
          </nav>
          <section hidden={view !== 'managers'} aria-labelledby="managers-tab">
            <div className="overview">
              <div>
                <h2>{ready === 0 ? 'No emails due' : plural(ready, 'email') + ' ready'}</h2>
                <p className="muted">{plural(t.included, 'application')} · {plural(t.records, 'source record')}</p>
              </div>
              {t.held > 0 && <div className={urgent ? 'review-links urgent' : 'review-links'}>
                <button data-testid="review-toggle" onClick={() => showHeld()}>{t.held.toLocaleString()} excluded <ChevronRight size={15} aria-hidden/></button>
                {urgent > 0 && <button data-testid="urgent" onClick={() => showHeld('', 'high')}>
                  {urgent.toLocaleString()} overdue{t.urgentAssigned === 0 ? ' without a manager' : ''} <ChevronRight size={15} aria-hidden/>
                </button>}
              </div>}
            </div>
            <Inbox drafts={drafts} selected={activeName} jump={jump} onSelect={setSelected}
              copied={copied} copyIssue={copyIssue} onCopy={copy} onShowHeld={showHeld} date={date} narrow={narrow}/>
          </section>
          {visited && <section hidden={view !== 'candidates'} aria-labelledby="candidates-tab">
            <Candidates key={destination.revision} rows={report.rows} thresholds={preferences.thresholds} initial={destination} onManager={showManager}/>
          </section>}
          {t.empty > 0 && <p className="muted">{plural(t.empty, 'empty record')} contained no values.</p>}
          {report.blanks > 0 && <p className="muted">{plural(report.blanks, 'blank line')} skipped.</p>}
          <RecordBreakdown report={report} t={t}/>
        </>}
      </main>
      {settingsOpen && <Settings preferences={preferences} onApply={applySettings} onCancel={closeSettings}/>}
    </div>
  )
}
