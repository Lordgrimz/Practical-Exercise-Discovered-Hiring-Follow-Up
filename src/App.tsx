import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { AlertCircle, CalendarDays, Download, FileSpreadsheet, FileUp, Loader2, Mail, RotateCcw, Settings2, Users, ChevronRight } from 'lucide-react'
import './App.css'
import sampleCsv from '../sample.csv?raw'
import type { ManagerDraft, Preferences } from './model'
import { parseCsv, type ParsedCsv } from './import'
import { correctedCsv, reviewReports, type Correction } from './corrections'
import { makeDrafts } from './drafts'
import { loadPreferences, resetPreferences, savePreferences } from './preferences'
import { plural } from './ui/format'
import { parseIso, todayIso } from './dates'
import { useMediaQuery } from './ui/hooks'
import { Inbox, type Copied, type CopyIssue, type CopyKind } from './ui/Inbox'
import { Settings } from './ui/Settings'
import { Candidates } from './ui/Tables'
import { needsAssignment, type ReviewScope } from './ui/candidateFilters'
import { RecordBreakdown, tally } from './ui/Report'

type Loaded = { name: string; parsed: ParsedCsv }
const noCorrections: Correction[] = []

function describeChange(change: Correction) {
  switch (change.kind) {
    case 'manager': return `Assigned ${plural(change.rows.length, 'row')} to ${change.manager}`
    case 'dates': return `Saved ${plural(Object.keys(change.dates).length, 'status date')}`
    case 'conflict': return `Kept row ${change.keep} as current and superseded the other versions`
  }
}

type CandidateView = 'candidates' | 'review'
type View = 'managers' | CandidateView
const initialDestination: ReviewScope & { revision: number } = { revision: 0 }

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
  const [candidateView, setCandidateView] = useState<CandidateView | null>(null)

  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [replacement, setReplacement] = useState<Loaded | null>(null)
  const [changes, setChanges] = useState(noCorrections)
  const [downloaded, setDownloaded] = useState(noCorrections)
  const [downloadError, setDownloadError] = useState('')
  const replacementDialog = useRef<HTMLDialogElement>(null)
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
  const previousChanges = useRef(changes)
  const hasUnsavedChanges = changes.length > 0 && changes !== downloaded
  const hasUnsavedChangesRef = useRef(hasUnsavedChanges)
  hasUnsavedChangesRef.current = hasUnsavedChanges

  const dateValid = parseIso(date) !== null
  const derived = useMemo(() => {
    if (!loaded || !dateValid) return { report: null, error: '' }
    try {
      return { ...reviewReports(loaded.parsed, date, preferences.thresholds, changes), error: '' }
    } catch (e) {
      return { report: null, error: e instanceof Error ? e.message : 'The records could not be classified.' }
    }
  }, [loaded, date, dateValid, preferences.thresholds, changes])
  const report = derived.report

  const drafts = useMemo<ManagerDraft[]>(
    () => (report ? makeDrafts(report.rows, date, preferences.template) : []),
    [report, date, preferences.template],
  )
  const draftsRef = useRef(drafts)
  draftsRef.current = drafts

  // A later reset must never revive a copy made before a draft changed.
  useEffect(() => {
    const trackRecopy = previousChanges.current !== changes
    previousChanges.current = changes
    setCopied(previous => {
      const currentDrafts = new Map(drafts.map(draft => [draft.manager, draft]))
      if (!Object.keys(previous).length) return previous
      const current: Copied = Object.create(null)
      for (const [manager, entry] of Object.entries(previous)) {
        const draft = currentDrafts.get(manager)
        const subject = draft?.subject === entry.subject ? entry.subject : undefined
        const body = draft?.body === entry.body ? entry.body : undefined
        const recopySubject = entry.recopySubject || (trackRecopy && entry.subject !== undefined && subject === undefined)
        const recopyBody = entry.recopyBody || (trackRecopy && entry.body !== undefined && body === undefined)
        if (subject !== undefined || body !== undefined || recopySubject || recopyBody) {
          current[manager] = { subject, body, recopySubject, recopyBody }
        }
      }
      return current
    })
  }, [changes, drafts])

  useEffect(() => {
    if (!hasUnsavedChanges) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasUnsavedChanges])

  useEffect(() => {
    if (replacement && !replacementDialog.current?.open) replacementDialog.current?.showModal()
  }, [replacement])

  const t = useMemo(() => (report ? tally(report.rows) : null), [report])
  const { ready, questions, questionRows, unassigned } = useMemo(() => {
    const questions = drafts.flatMap(d => d.questions)
    return {
      ready: drafts.filter(d => d.subject).length,
      questions,
      questionRows: questions.reduce((n, q) => n + q.rows.length, 0),
      unassigned: report?.rows.filter(needsAssignment).length ?? 0,
    }
  }, [drafts, report])
  const questionCount = questions.length
  // Keep private issues reachable even when there are also assignments and questions.
  const reviewRoute = (t?.held ?? 0) > questionRows + unassigned ? 'all' : unassigned ? 'assign' : 'questions'
  const removedDrafts = useMemo(() => {
    const managers = new Set(drafts.map(draft => draft.manager))
    return Object.entries(copied).filter(([manager, entry]) => !managers.has(manager) && (entry.recopySubject || entry.recopyBody))
      .map(([manager]) => manager)
  }, [copied, drafts])

  const active = drafts.find((d) => d.manager === selected)
    ?? drafts.find(draft => draft.subject)
    ?? drafts[0]
  const activeName = active?.manager ?? ''

  function switchView(next: View, focusId?: string) {
    setView(next)
    setCopyIssue(null)
    if (next !== 'managers') setCandidateView(next)
    if (focusId) requestAnimationFrame(() => {
      const target = document.getElementById(focusId)
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'nearest' })
    })
  }

  function showReview(scope: ReviewScope = {}) {
    setDestination(prev => ({ ...scope, revision: prev.revision + 1 }))
    switchView('review', 'candidate-review-title')
  }

  function showManager(manager: string) {
    setSelected(manager)
    setJump(j => j + 1)
    switchView('managers', 'managers-tab')
  }

  function clearRun() {
    runToken.current++
    setCopied({})
    setCopyIssue(null)
    setAnnouncement('')
  }

  function closeReplacement() {
    replacementDialog.current?.close()
    setReplacement(null)
    setDownloadError('')
  }

  function startRun(next: Loaded | null) {
    clearRun()
    setLoaded(next)
    setChanges(noCorrections)
    setDownloaded(noCorrections)
    setSelected('')
    setView('managers')
    setCandidateView(null)
    setDestination(initialDestination)
    closeReplacement()
  }

  async function importFile(file: File | undefined) {
    if (!file) return
    const token = ++importToken.current
    setImportError('')
    setBusy(true)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer().catch(() => {
        throw new Error('The file could not be read. Check that the CSV is available on this device and select it again.')
      }))
      if (token !== importToken.current) return
      const parsed = parseCsv(bytes)
      if (token !== importToken.current) return
      const next = { name: file.name, parsed }
      if (hasUnsavedChangesRef.current) setReplacement(next)
      else startRun(next)
    } catch (e) {
      if (token !== importToken.current) return
      if (!hasUnsavedChangesRef.current) startRun(null)
      setImportError(e instanceof Error ? e.message : 'The file could not be read.')
    } finally {
      if (token === importToken.current) setBusy(false)
    }
  }

  function correct(change: Correction) {
    runToken.current++
    setCopyIssue(null)
    setDownloadError('')
    setChanges(previous => [...previous, change])
    setAnnouncement(`${describeChange(change)}. Drafts and counts updated.`)
  }

  function undo() {
    runToken.current++
    setCopyIssue(null)
    setDownloadError('')
    setChanges(previous => {
      const remaining = previous.slice(0, -1)
      if (!remaining.length) return noCorrections
      return remaining.length === downloaded.length && remaining.every((change, index) => change === downloaded[index])
        ? downloaded : remaining
    })
    setAnnouncement('Last change undone. Drafts and counts updated.')
    if (changes.length === 1) requestAnimationFrame(() => document.getElementById(`${view}-tab`)?.focus())
  }

  function downloadCorrected() {
    if (!loaded || !changes.length) return
    try {
      const csv = correctedCsv(loaded.parsed, changes)
      const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.download = `${loaded.name.replace(/\.csv$/i, '')}-corrected.csv`
      link.href = href
      link.click()
      setTimeout(() => URL.revokeObjectURL(href), 1000)
      setDownloaded(changes)
      setDownloadError('')
      setAnnouncement('Corrected CSV download started.')
    } catch {
      setDownloadError('Could not prepare the corrected CSV. Your changes are still available. Try downloading again.')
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
      const recopy = kind === 'subject' ? 'recopySubject' : 'recopyBody'
      setCopied((c) => ({ ...c, [draft.manager]: { ...c[draft.manager], [kind]: text, [recopy]: false } }))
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
            <span id="file-help" className="sr-only">Replacing the file clears corrections and copy progress.</span>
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
        {changes.length > 0 && <section className="change-panel panel" aria-label="Corrections">
          <details className="change-history">
            <summary>{plural(changes.length, 'correction')} · Change history</summary>
            <ol>{changes.map((change, index) => <li key={index}>{describeChange(change)}</li>)}</ol>
          </details>
          <div className="change-actions">
            <button type="button" className="btn btn-ghost" onClick={undo}>
              <RotateCcw size={15} aria-hidden /> Undo last change
            </button>
            <button type="button" className="btn btn-secondary" onClick={downloadCorrected}>
              <Download size={15} aria-hidden /> Download corrected CSV
            </button>
          </div>
          <p className="muted small">{hasUnsavedChanges ? 'Changes are held in this tab. Download a copy before closing it.' : 'Corrected CSV download started.'} The app sends nothing and leaves Discovered and your original CSV untouched.</p>
          {downloadError && !replacement && <p className="error-text" role="alert">{downloadError}</p>}
        </section>}
        {!loaded && <section className="start panel" aria-labelledby="start-title">
          <div>
            <h2 id="start-title">Prepare weekly emails</h2>
            <p className="intro">Use your hiring export or try the sample. Your data stays on this device.</p>
          </div>
          {dateField}
          <div className={dragging ? 'dropzone dragging' : 'dropzone'}
            onDragOver={e => {e.preventDefault(); setDragging(true)}} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
            {fileInput}
            <label htmlFor="csv-file" className="dropzone-label">
              {busy ? <Loader2 size={24} aria-hidden className="spin"/> : <FileUp size={24} aria-hidden/>}
              <span className="dropzone-title">{busy ? 'Reading file…' : 'Choose your CSV'}</span>
              <span className="small" id="file-help">or drop a Discovered export here</span>
            </label>
          </div>
          <div className="or-line">or</div>
          <div className="sample-choice">
            <FileSpreadsheet size={23} aria-hidden />
            <div><strong>sample.csv</strong><p>47 records · Nov 30, 2026</p></div>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => {
              changeDate('2026-11-30')
              void importFile(new File([sampleCsv], 'sample.csv', { type: 'text/csv' }))
            }}>Use sample CSV <ChevronRight size={16} aria-hidden /></button>
          </div>
        </section>}
        {report && t && <>
          <nav className="view-tabs" aria-label="Report views">
            <button id="managers-tab" data-testid="managers-tab" aria-pressed={view === 'managers'} onClick={() => switchView('managers')}>
              <Mail size={17} aria-hidden/> Managers <span>{drafts.length.toLocaleString()}</span>
            </button>
            <button id="candidates-tab" data-testid="candidates-tab" aria-pressed={view === 'candidates'} onClick={() => switchView('candidates')}>
              <Users size={17} aria-hidden/> Candidates <span>{t.records.toLocaleString()}</span>
            </button>
            <button id="review-tab" data-testid="review-tab" aria-pressed={view === 'review'} onClick={() => showReview()}>
              <AlertCircle size={17} aria-hidden/> Needs review <span>{t.held.toLocaleString()}</span>
            </button>
          </nav>
          <section hidden={view !== 'managers'} aria-labelledby="managers-tab">
            <div className="overview">
              <div>
                <h2>{ready === 0 ? 'No emails due' : plural(ready, 'email') + ' ready'}</h2>
                <p className="muted">{t.included.toLocaleString()} for follow-up ·{' '}
                  {questionCount > 0 && <>
                    <button className="link-btn" data-testid="review-questions" onClick={() => showReview({ route: 'questions' })}>
                      {plural(questionCount, 'manager question')}
                    </button> ·{' '}
                  </>}
                  {plural(t.records, 'source record')}
                </p>
              </div>
              {t.held > 0 && <button type="button" className="review-link" data-testid="review-toggle" onClick={() => showReview({ route: reviewRoute })}>
                Review {reviewRoute === 'assign' ? unassigned.toLocaleString() + ' unassigned'
                  : reviewRoute === 'questions' ? plural(questionCount, 'question') : t.held.toLocaleString() + ' excluded'}
                <ChevronRight size={15} aria-hidden/>
              </button>}
            </div>
            {removedDrafts.length > 0 && <p className="alert alert-soft" role="status"><AlertCircle size={16} aria-hidden />
              <span>Previously copied drafts no longer needed for this reporting date include {removedDrafts.join(', ')}.</span>
            </p>}
            <Inbox drafts={drafts} selected={activeName} jump={jump} onSelect={setSelected}
              copied={copied} copyIssue={copyIssue} onCopy={copy} onShowHeld={(manager, route) => showReview({ manager, route })} date={date} narrow={narrow}/>
          </section>
          {candidateView && <section hidden={view === 'managers'} aria-labelledby={`${candidateView}-tab`}>
            <Candidates rows={report.rows} baseline={derived.baseline} questions={questions} review={candidateView === 'review'} destination={destination} onManager={showManager}
              onReview={showReview} onAllCandidates={() => switchView('candidates', 'candidates-tab')}
              date={date} thresholds={preferences.thresholds} onCorrect={correct}/>
          </section>}
          {t.empty > 0 && <p className="muted">{plural(t.empty, 'empty record')} contained no values.</p>}
          {report.blanks > 0 && <p className="muted">{plural(report.blanks, 'blank line')} skipped.</p>}
          <RecordBreakdown report={report} t={t}/>
        </>}
      </main>
      {replacement && <dialog ref={replacementDialog} className="replacement-dialog" aria-labelledby="replacement-heading"
        onCancel={event => { event.preventDefault(); closeReplacement() }}>
        <h2 id="replacement-heading">Replace the current file?</h2>
        <p>Opening {replacement.name} clears the current corrections and copy progress. Download the corrected CSV to keep a copy of this work.</p>
        {!hasUnsavedChanges && <p role="status">Corrected CSV download started.</p>}
        {downloadError && <p className="error-text" role="alert">{downloadError}</p>}
        <div className="change-actions">
          <button type="button" className="btn btn-ghost" autoFocus onClick={closeReplacement}>Keep current file</button>
          <button type="button" className="btn btn-secondary" onClick={downloadCorrected}>Download corrected CSV</button>
          <button type="button" className="btn btn-primary" onClick={() => startRun(replacement)}>
            {hasUnsavedChanges ? 'Replace without downloading' : 'Replace file'}
          </button>
        </div>
      </dialog>}
      {settingsOpen && <Settings preferences={preferences} parsed={loaded?.parsed} date={date} manager={activeName} changes={changes}
        onApply={applySettings} onCancel={closeSettings}/>}
    </div>
  )
}
