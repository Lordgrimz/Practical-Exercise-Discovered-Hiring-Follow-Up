import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { AlertCircle, CalendarDays, FileSpreadsheet, FileUp, Loader2, Lock, Settings2, ChevronDown } from 'lucide-react'
import './App.css'
import type { ManagerDraft, Preferences, Report } from './model'
import { parseCsv, type ParsedCsv } from './import'
import { classify } from './applications'
import { makeDrafts } from './drafts'
import { DEFAULTS, loadPreferences, resetPreferences, savePreferences, validatePreferences } from './preferences'
import { formatDate } from './ui/format'
import { parseIso, todayIso } from './dates'
import { useMediaQuery } from './ui/hooks'
import { Inbox, type Copied, type CopyIssue, type CopyKind } from './ui/Inbox'
import { Settings } from './ui/Settings'
import { Disclosure, OutcomesTable, ReviewTable } from './ui/Tables'
import { QualitySummary, ReviewNotice, RunSummary, tally } from './ui/Report'

type Loaded = { name: string; parsed: ParsedCsv }

export default function App() {
  const [initial] = useState(loadPreferences)
  const [preferences, setPreferences] = useState(initial.preferences)
  const [storageWarning, setStorageWarning] = useState(initial.warning)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsKey, setSettingsKey] = useState(0)
  const [invalidSettings, setInvalidSettings] = useState(false)
  const [settingsNote, setSettingsNote] = useState('')

  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [busy, setBusy] = useState(false)
  const [importError, setImportError] = useState('')
  const [dragging, setDragging] = useState(false)
  const [date, setDate] = useState(todayIso)

  const [copied, setCopied] = useState<Copied>({})
  const [copyIssue, setCopyIssue] = useState<CopyIssue>(null)
  const [announcement, setAnnouncement] = useState('')
  const [selected, setSelected] = useState('')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewFilter, setReviewFilter] = useState<string | null>(null)
  const [outcomesOpen, setOutcomesOpen] = useState(false)

  const narrow = useMediaQuery('(max-width: 880px)')
  const importToken = useRef(0)
  const runToken = useRef(0)
  const reviewRef = useRef<HTMLDivElement>(null)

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
  const heldRows = useMemo(() => (report ? report.rows.filter((r) => r.outcome === 'held') : []), [report])
  const ready = drafts.filter((d) => d.included.length > 0).length

  const active = drafts.find((d) => d.manager === selected)
    ?? drafts.find((d) => d.included.length > 0)
    ?? drafts[0]
  const activeName = active?.manager ?? ''
  const filterDraft = reviewFilter ? drafts.find((d) => d.manager === reviewFilter) : undefined
  const reviewRows = useMemo(() => {
    if (!filterDraft) return heldRows
    const conflicts = new Set(filterDraft.held.flatMap(r => r.conflict ? [r.conflict] : []))
    return heldRows.filter(row => row.manager === filterDraft.manager || (row.conflict && conflicts.has(row.conflict)))
  }, [filterDraft, heldRows])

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
    setInvalidSettings(false)
    setSettingsNote('')
    setSelected('')
    setReviewFilter(null)
    setReviewOpen(false)
    setOutcomesOpen(false)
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

  async function copy(kind: CopyKind, draft: ManagerDraft, field: HTMLInputElement | HTMLTextAreaElement | null) {
    const run = runToken.current
    const text = draft[kind]
    const stillCurrent = () =>
      run === runToken.current && draftsRef.current.find((d) => d.manager === draft.manager)?.[kind] === text
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(text)
      if (!stillCurrent()) return
      setCopied((c) => ({ ...c, [draft.manager]: { ...c[draft.manager], [kind]: text } }))
      setCopyIssue((issue) => (issue?.manager === draft.manager && issue.kind === kind ? null : issue))
      setAnnouncement(`${kind === 'subject' ? 'Subject' : 'Body'} copied for ${draft.manager}.`)
    } catch {
      if (!stillCurrent()) return
      field?.focus()
      field?.select()
      setCopyIssue({ manager: draft.manager, kind })
      setAnnouncement('')
    }
  }

  function showHeld(manager: string | null) {
    setReviewFilter(manager)
    setReviewOpen(true)
    requestAnimationFrame(() => {
      reviewRef.current?.scrollIntoView({ block: 'start' })
      reviewRef.current?.querySelector('button')?.focus({preventScroll: true})
    })
  }

  function updateSettings(next: Preferences, note: string) {
    runToken.current++
    setCopyIssue(null)
    setAnnouncement('')
    setInvalidSettings(false)
    setSettingsNote(note)
    setPreferences(next)
  }

  function applySettings(candidate: unknown): string {
    const error = validatePreferences(candidate)
    if (error) {
      setInvalidSettings(true)
      setSettingsNote('')
      return error
    }
    const next = candidate as Preferences
    updateSettings(next, 'Settings applied.')
    setStorageWarning(savePreferences(next))
    return ''
  }

  function resetSettings() {
    updateSettings(DEFAULTS, 'Defaults restored.')
    setStorageWarning(resetPreferences())
    setSettingsKey((k) => k + 1)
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

  const settingsToggle = (
    <button
      type="button"
      className="btn btn-ghost"
      data-testid="settings"
      aria-expanded={settingsOpen}
      aria-controls="settings-panel"
      onClick={() => {
        setSettingsOpen(o => !o)
        setSettingsNote('')
        setInvalidSettings(false)
      }}
    >
      <Settings2 size={15} aria-hidden /> Template &amp; timing
      <ChevronDown size={14} aria-hidden className={settingsOpen ? 'chev open' : 'chev'} />
    </button>
  )

  const settingsPanel = settingsOpen && (
    <div id="settings-panel" className="panel settings-panel">
      <Settings key={settingsKey} preferences={preferences} onApply={applySettings} onReset={resetSettings} />
      {settingsNote && <p className="settings-note" role="status">{settingsNote}</p>}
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

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden><FileSpreadsheet size={16} /></span>
          <div>
            <h1>Weekly follow-up</h1>
            <p className="muted small">Prepare one email per hiring manager from a Discovered export</p>
          </div>
        </div>
        <p className="privacy-tag"><Lock size={13} aria-hidden /> Stays on this computer</p>
      </header>

      <main className="main">
        <p className="sr-only" role="status" aria-live="polite">{busy ? 'Reading file…' : announcement}</p>

        {!loaded ? (
          <section className="start panel" aria-labelledby="start-title">
            <h2 id="start-title">Start with this week’s export</h2>
            <p className="muted">Select the CSV from Discovered and the date you are reviewing. The CSV stays in this tab. Only your template and waiting periods can be saved.</p>
            <div className="start-grid">
              <div
                className={dragging ? 'dropzone dragging' : 'dropzone'}
                onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
              >
                {fileInput}
                <label htmlFor="csv-file" className="dropzone-label">
                  {busy ? <Loader2 size={22} aria-hidden className="spin" /> : <FileUp size={22} aria-hidden />}
                  <span className="dropzone-title">{busy ? 'Reading file…' : 'Choose CSV file'}</span>
                  <span className="muted small" id="file-help">or drop it here · comma-separated, UTF-8</span>
                </label>
              </div>
              <div className="start-side">
                {dateField}
                {settingsToggle}
              </div>
            </div>
            {errors}
            {settingsPanel}
          </section>
        ) : (
          <>
            <section className="toolbar panel" aria-label="Current file and settings">
              <div className="file-chip">
                <FileSpreadsheet size={16} aria-hidden />
                <span className="file-name" title={loaded.name}>{loaded.name}</span>
                {fileInput}
                <label htmlFor="csv-file" className="btn btn-ghost btn-sm">Replace file</label>
                <span id="file-help" className="sr-only">Choosing another file clears the current results and copy progress.</span>
              </div>
              <div className="toolbar-right">
                {dateField}
                {settingsToggle}
              </div>
            </section>
            {errors}
            {settingsPanel}

            {invalidSettings && <p className="alert">Fix the settings and apply again, or close the panel to keep the previous settings.</p>}
            {report && t && !invalidSettings && (
              <>
                <RunSummary t={t} latest={report.latest} />
                <ReviewNotice t={t} ready={ready} onReview={() => showHeld(null)} />

                <section className="section" aria-labelledby="inbox-title">
                  <div className="section-head">
                    <h2 id="inbox-title">Manager inbox</h2>
                    <p className="muted small">Emails for {formatDate(date)}. Choose the recipient in your email app and check that the name matches.</p>
                  </div>
                  <Inbox
                    drafts={drafts}
                    selected={activeName}
                    onSelect={setSelected}
                    copied={copied}
                    copyIssue={copyIssue}
                    onCopy={copy}
                    onShowHeld={showHeld}
                    date={date}
                    narrow={narrow}
                  />
                </section>

                <div ref={reviewRef} className="section tables">
                  <Disclosure
                    open={reviewOpen}
                    onToggle={() => setReviewOpen((o) => !o)}
                    testId="review-toggle"
                    controls="review-table"
                    title="Records excluded from emails"
                    meta={`${heldRows.length} held`}
                  >
                    {filterDraft ? (
                      <div className="filter-bar">
                        <span>Showing {filterDraft.held.length} held for <strong>{filterDraft.manager}</strong>
                          {reviewRows.length > filterDraft.held.length && ' plus related rows from the same conflicts.'}
                        </span>
                        <button type="button" className="link-btn" data-testid="all-held" onClick={() => setReviewFilter(null)}>
                          Show all {heldRows.length} held records
                        </button>
                      </div>
                    ) : (
                      <p className="muted small table-intro">Grouped by priority, then job. Conflicting records stay together. No changes can be made here.</p>
                    )}
                    {reviewRows.length > 0
                      ? <ReviewTable key={reviewFilter ?? ''} rows={reviewRows} />
                      : <p className="muted">No records are held for review.</p>}
                  </Disclosure>
                  <Disclosure
                    open={outcomesOpen}
                    onToggle={() => setOutcomesOpen((o) => !o)}
                    testId="outcomes-toggle"
                    controls="outcomes-table"
                    title="All rows by outcome"
                    meta={`${report.rows.length} rows`}
                  >
                    <OutcomesTable rows={report.rows} />
                  </Disclosure>
                </div>

                <QualitySummary report={report} t={t} />
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}
