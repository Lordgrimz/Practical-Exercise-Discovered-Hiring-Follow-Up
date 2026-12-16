import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, Check, ChevronDown, ChevronRight, Copy, Inbox as InboxIcon, MailCheck, Search } from 'lucide-react'
import type { ManagerDraft } from '../model'
import { needsSpreadsheet } from '../drafts'
import { Attachment } from './Attachment'
import { formatDate, plural } from './format'
import { candidatePages } from './paging'
import { isDateIssue, otherCheck, otherIssue, reviewIssueSummary, reviewIssues, reviewNextStep, type Issue } from './reviewIssues'

import './Inbox.css'

export type CopyKind = 'subject' | 'body'
export type Copied = Record<string, { subject?: string; body?: string; recopySubject?: boolean; recopyBody?: boolean }>
export type CopyIssue = { manager: string; kind: CopyKind } | null

export interface InboxProps {
  drafts: ManagerDraft[]
  selected: string
  onSelect: (manager: string) => void
  copied: Copied
  copyIssue: CopyIssue
  onCopy: (kind: CopyKind, draft: ManagerDraft, field: HTMLElement | null) => void
  onShowHeld: (manager: string, route: 'all' | 'questions') => void
  date: string
  narrow: boolean
  jump: number
}

function progress(draft: ManagerDraft, copied: Copied) {
  const entry = copied[draft.manager] ?? {}
  return {
    subject: Boolean(draft.subject) && entry.subject === draft.subject,
    body: Boolean(draft.body) && entry.body === draft.body,
  }
}

function ProgressLabel({ draft, copied }: { draft: ManagerDraft; copied: Copied }) {
  const entry = copied[draft.manager]
  if (entry?.recopySubject || entry?.recopyBody) {
    return <span className="progress recopy"><AlertCircle size={13} aria-hidden />
      {draft.subject ? 'Draft changed · Copy again' : 'Previously copied · No email needed'}
    </span>
  }
  if (!draft.subject) return <span className="progress muted">No email needed</span>
  const p = progress(draft, copied)
  if (p.subject && p.body) return <span className="progress done"><Check size={13} aria-hidden /> Subject and body copied</span>
  if (p.body) return <span className="progress partial"><Check size={13} aria-hidden /> Body copied</span>
  if (p.subject) return <span className="progress partial"><Check size={13} aria-hidden /> Subject copied</span>
  return <span className="progress muted">Not copied</span>
}

type DraftProps = Pick<InboxProps, 'copied' | 'copyIssue' | 'onCopy' | 'onShowHeld' | 'date'> & { draft: ManagerDraft }

function reviewGuidance(issues: Issue[]) {
  const checks: string[] = []
  if (issues.includes('conflict')) checks.push('Compare versions in Group fixes and choose the current record if you can confirm it.')
  if (issues.includes('manager')) checks.push('Confirm who owns this application, then assign them in Group fixes.')
  if (issues.some(isDateIssue)) checks.push('Confirm when the displayed status began and save that date in Group fixes.')
  for (const issue of issues.filter(otherIssue)) checks.push(otherCheck(issue))
  if (issues.some(otherIssue)) checks.push('This record stays excluded for now.')
  else if (issues.length > 1) checks.push('This record needs more than one check.')
  else if (issues.length) checks.push('The current record will be checked again for email eligibility.')
  return checks.join(' ')
}

function ExcludedApplications({ draft, onShowHeld }: Pick<DraftProps, 'draft' | 'onShowHeld'>) {
  const [expanded, setExpanded] = useState(false)
  const questionRows = new Set(draft.questions.flatMap(q => q.rows))
  const privateRows = draft.held.filter(row => !questionRows.has(row))
  const previewLimit = 8
  const remaining = privateRows.length - previewLimit

  return <section className="draft-exclusions" aria-label="Excluded applications">
    {draft.questions.length > 0 && <div className="exclusion-actions">
      <strong>{plural(draft.questions.length, 'question')} in this draft · {plural(questionRows.size, 'open record')}</strong>
      <button className="link-btn" type="button" data-testid="enter-replies" onClick={() => onShowHeld(draft.manager, 'questions')}>
        Enter replies <ChevronRight size={15} aria-hidden />
      </button>
    </div>}
    {privateRows.length > 0 && <div className="exclusion-actions">
      <button type="button" className="exclusion-toggle" aria-expanded={expanded} aria-controls="excluded-preview"
        onClick={() => setExpanded(!expanded)}>
        <ChevronRight size={16} aria-hidden />
        {privateRows.length.toLocaleString()} excluded
      </button>
      <button type="button" className="link-btn" data-testid="held-link" onClick={() => onShowHeld(draft.manager, 'all')}>
        View in Needs review
      </button>
    </div>}
    <div id="excluded-preview" hidden={!expanded || !privateRows.length}>
      {expanded && <>
        <div className="exclusion-preview" role="region" aria-label="Excluded candidate preview" tabIndex={0}>
          <ul role="list">
            {candidatePages(privateRows, () => true, '', true).pages.flat().slice(0, previewLimit).map(row => {
              const issues = reviewIssues(row)
              return <li key={row.row}>
                <strong>{row.name || `Unnamed candidate (row ${row.row})`}</strong>
                <span className="exclusion-status">{[row.status, row.job, `Row ${row.row}`, row.date, row.manager].filter(Boolean).join(' · ')}</span>
                <p>{reviewIssueSummary(row, issues)}</p>
                <p>{reviewNextStep(issues)}. {reviewGuidance(issues)}</p>
              </li>
            })}
          </ul>
        </div>
        {remaining > 0 && <p className="exclusion-more">{remaining.toLocaleString()} more in Needs review</p>}
      </>}
    </div>
  </section>
}

function DraftPanel({ onShowHeld, ...props }: DraftProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [viewing, setViewing] = useState(false)

  useLayoutEffect(() => {
    if (viewing) dialog.current?.showModal()
  }, [viewing])

  return (
    <>
      <DraftContent {...props} onView={() => setViewing(true)}>
        {props.draft.held.length > 0 && <ExcludedApplications draft={props.draft} onShowHeld={onShowHeld} />}
      </DraftContent>
      <dialog ref={dialog} closedby="any" className="email-view" aria-labelledby="email-title" onClose={() => setViewing(false)}>
        {viewing && <DraftContent {...props} onClose={() => dialog.current?.close()} />}
      </dialog>
    </>
  )
}

function DraftContent({ draft, copied, copyIssue, onCopy, date, onView, onClose, children }: Omit<DraftProps, 'onShowHeld'> & {
  onView?: () => void
  onClose?: () => void
  children?: ReactNode
}) {
  const id = onClose ? 'email' : 'draft'
  const prefix = onClose ? 'view-' : ''
  const subjectRef = useRef<HTMLTextAreaElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const p = progress(draft, copied)
  const { recopySubject, recopyBody } = copied[draft.manager] ?? {}
  const issue = copyIssue?.manager === draft.manager ? copyIssue.kind : null
  const hasDraft = Boolean(draft.subject)

  return (
    <article className="draft" aria-labelledby={id + '-title'}>
      <header className="draft-head">
        <div className="draft-title">
          <h3 id={id + '-title'}>{draft.manager}</h3>
          <p className="draft-meta">
            {hasDraft ? `${draft.included.length.toLocaleString()} for follow-up · ${formatDate(date)}` : 'No email this week'}
          </p>
        </div>
        {hasDraft && (
          <div className="copy-actions">
            {onView && <button type="button" className="btn btn-secondary" aria-haspopup="dialog" onClick={onView}>View</button>}
            {onClose && <button type="button" className="btn btn-secondary" autoFocus onClick={onClose}>Close</button>}
            <button type="button" className={p.subject ? 'btn btn-secondary copied' : 'btn btn-secondary'} data-testid={prefix + 'copy-subject'} onClick={() => onCopy('subject', draft, subjectRef.current)}>
              {p.subject ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
              {p.subject ? 'Subject copied' : recopySubject ? 'Copy subject again' : 'Copy subject'}
            </button>
            <button type="button" className={p.body ? 'btn btn-primary copied' : 'btn btn-primary'} data-testid={prefix + 'copy-body'} onClick={() => onCopy('body', draft, bodyRef.current)}>
              {p.body ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
              {p.body ? 'Body copied' : recopyBody ? 'Copy body again' : 'Copy body'}
            </button>
          </div>
        )}
      </header>
      {(recopySubject || recopyBody) && <p className="draft-recopy" role="status">
        {hasDraft ? 'This draft changed. Copy the updated text again.' : 'The previously copied draft is no longer needed for this reporting date.'}
      </p>}
      {children}
      {issue && (
        <p className="copy-issue" role="alert">
          The browser blocked copying, so the {issue} is selected. Press Ctrl+C to copy it.
        </p>
      )}
      {hasDraft ? (
        <div className="draft-fields">
          {needsSpreadsheet(draft.included.length) && <Attachment draft={draft} date={date} />}
          <label className="field-label" htmlFor={id + '-subject'}>Subject</label>
          <textarea rows={1} id={id + '-subject'} ref={subjectRef} className="subject" data-testid={prefix + 'subject'} readOnly value={draft.subject} />
          <span className="field-label" id={id + '-body-label'}>Body</span>
          {/* draft.html escapes every CSV and template value, so it is safe to render. */}
          <div id={id + '-body'} ref={bodyRef} className="body" data-testid={prefix + 'body'} role="document" tabIndex={0}
            aria-labelledby={id + '-body-label'} dangerouslySetInnerHTML={{ __html: draft.html }} />
        </div>
      ) : (
        <div className="no-draft">
          <MailCheck size={20} aria-hidden />
          <p>
            No applications for {draft.manager} qualify for an email on {formatDate(date)}.
          </p>
        </div>
      )}
    </article>
  )
}

const filters = ['All', 'Remaining', 'Copied'] as const
type Filter = typeof filters[number]

function ManagerList({ drafts, selected, onSelect, copied, narrow }: InboxProps) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('All')
  const [open, setOpen] = useState(false)
  const picker = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const current = useRef<HTMLButtonElement>(null)
  const sorted = useMemo(() => {
    const order = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
    return [...drafts].sort((a, b) => order.compare(a.manager, b.manager))
  }, [drafts])
  const query = search.trim().toLocaleLowerCase()
  const visible = sorted.filter((draft) => {
    if (!draft.manager.toLocaleLowerCase().includes(query)) return false
    if (filter === 'All') return true
    if (!draft.subject) return false
    const { subject, body } = progress(draft, copied)
    return (subject && body) === (filter === 'Copied')
  })

  useLayoutEffect(() => {
    const row = current.current
    const rail = list.current
    if (!row || !rail) return
    const top = row.offsetTop
    const bottom = top + row.offsetHeight
    if (top < rail.scrollTop) rail.scrollTop = top
    else if (bottom > rail.scrollTop + rail.clientHeight) rail.scrollTop = bottom - rail.clientHeight
  }, [selected, narrow, open])

  function close() {
    setOpen(false)
    picker.current?.focus()
  }

  function choose(manager: string) {
    onSelect(manager)
    if (narrow) close()
  }

  return (
    <nav className="manager-rail" aria-label="Hiring managers"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) close()
      }}>
      {narrow && (
        <button type="button" className="manager-picker" data-testid="manager-picker"
          ref={picker} aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>Change manager</span><strong>{plural(drafts.length, 'manager')}</strong><ChevronDown size={16} aria-hidden />
        </button>
      )}
      {(!narrow || open) && (
        <div className="manager-browser">
          <div className="manager-tools">
            <label className="manager-search">
              <Search size={15} aria-hidden />
              <input type="search" aria-label="Search managers" placeholder="Search managers"
                autoFocus={narrow} data-testid="manager-search" value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing || !visible.length) return
                  if (event.key === 'Enter') choose(visible[0].manager)
                  if (event.key === 'ArrowDown') {
                    event.preventDefault()
                    list.current?.querySelector('button')?.focus()
                  }
                }} />
            </label>
            <div className="manager-filters" role="group" aria-label="Copy progress">
              {filters.map((item) => (
                <button type="button" key={item} aria-pressed={filter === item}
                  onClick={() => setFilter(item)}>{item}</button>
              ))}
            </div>
          </div>
          <ul ref={list} className="manager-results" onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
            event.preventDefault()
            const item = (event.target as HTMLElement).closest('li')
            const next = event.key === 'ArrowDown' ? item?.nextElementSibling : item?.previousElementSibling
            next?.querySelector('button')?.focus()
          }}>
            {visible.map((draft) => {
              const active = draft.manager === selected
              const excluded = draft.held.length - draft.questions.reduce((n, q) => n + q.rows.length, 0)
              return (
                <li key={draft.manager}>
                  <button type="button" ref={active ? current : null} data-testid="manager"
                    data-manager={draft.manager} aria-current={active || undefined}
                    onClick={() => choose(draft.manager)}>
                    <strong>{draft.manager}</strong>
                    <span className="manager-counts">
                      <span>{draft.included.length.toLocaleString()} for follow-up</span>
                      {draft.questions.length > 0 && <span className="has-exclusions">{plural(draft.questions.length, 'question')}</span>}
                      {excluded > 0 && <span className="has-exclusions">{excluded.toLocaleString()} excluded</span>}
                    </span>
                    <ProgressLabel draft={draft} copied={copied} />
                  </button>
                </li>
              )
            })}
            {!visible.length && <li className="no-results" role="status">No matching managers</li>}
          </ul>
        </div>
      )}
    </nav>
  )
}

export function Inbox(props: InboxProps) {
  const active = props.drafts.find((draft) => draft.manager === props.selected)
  if (!props.drafts.length) {
    return (
      <div className="empty-inbox">
        <InboxIcon size={20} aria-hidden />
        <p>No hiring managers have applications in an email for this reporting date.</p>
      </div>
    )
  }

  return (
    <div className="inbox">
      <ManagerList key={`rail-${props.jump}`} {...props} />
      {active && <DraftPanel key={`draft-${active.manager}`} {...props} draft={active} />}
    </div>
  )
}
