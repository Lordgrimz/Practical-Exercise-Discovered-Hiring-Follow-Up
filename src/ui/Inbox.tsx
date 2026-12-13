import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, Inbox as InboxIcon, MailCheck, Search } from 'lucide-react'
import type { ManagerDraft } from '../model'
import { formatDate, plural } from './format'

import './Inbox.css'

export type CopyKind = 'subject' | 'body'
export type Copied = Record<string, Partial<Record<CopyKind, string>>>
export type CopyIssue = { manager: string; kind: CopyKind } | null

export interface InboxProps {
  drafts: ManagerDraft[]
  selected: string
  onSelect: (manager: string) => void
  copied: Copied
  copyIssue: CopyIssue
  onCopy: (kind: CopyKind, draft: ManagerDraft, field: HTMLInputElement | HTMLTextAreaElement | null) => void
  onShowHeld: (manager: string) => void
  date: string
  narrow: boolean
  jump: number
}

function progress(draft: ManagerDraft, copied: Copied) {
  const entry = copied[draft.manager] ?? {}
  return {
    subject: draft.included.length > 0 && entry.subject === draft.subject,
    body: draft.included.length > 0 && entry.body === draft.body,
  }
}

function ProgressLabel({ draft, copied }: { draft: ManagerDraft; copied: Copied }) {
  if (draft.included.length === 0) return <span className="progress muted">No email needed</span>
  const p = progress(draft, copied)
  if (p.subject && p.body) return <span className="progress done"><Check size={13} aria-hidden /> Subject and body copied</span>
  if (p.body) return <span className="progress partial"><Check size={13} aria-hidden /> Body copied</span>
  if (p.subject) return <span className="progress partial"><Check size={13} aria-hidden /> Subject copied</span>
  return <span className="progress muted">Not copied</span>
}

function DraftPanel({ draft, copied, copyIssue, onCopy, onShowHeld, date }: Pick<InboxProps, 'copied' | 'copyIssue' | 'onCopy' | 'onShowHeld' | 'date'> & { draft: ManagerDraft }) {
  const subjectRef = useRef<HTMLTextAreaElement>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const p = progress(draft, copied)
  const issue = copyIssue?.manager === draft.manager ? copyIssue.kind : null
  const hasDraft = draft.included.length > 0

  const heldLink = draft.held.length > 0 && (
    <button type="button" className="link-btn" data-testid="held-link" onClick={() => onShowHeld(draft.manager)}>
      {draft.held.length} excluded
    </button>
  )

  return (
    <article className="draft" aria-labelledby="draft-title">
      <header className="draft-head">
        <div className="draft-title">
          <h3 id="draft-title">{draft.manager}</h3>
          <p className="draft-meta">
            {hasDraft ? `${plural(draft.included.length, 'application')} · ${formatDate(date)}` : 'No email this week'}
            {heldLink && <> · {heldLink}</>}
          </p>
        </div>
        {hasDraft && (
          <div className="copy-actions">
            <button type="button" className={p.subject ? 'btn btn-secondary copied' : 'btn btn-secondary'} data-testid="copy-subject" onClick={() => onCopy('subject', draft, subjectRef.current)}>
              {p.subject ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
              {p.subject ? 'Subject copied' : 'Copy subject'}
            </button>
            <button type="button" className={p.body ? 'btn btn-primary copied' : 'btn btn-primary'} data-testid="copy-body" onClick={() => onCopy('body', draft, bodyRef.current)}>
              {p.body ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
              {p.body ? 'Body copied' : 'Copy body'}
            </button>
          </div>
        )}
      </header>
      {issue && (
        <p className="copy-issue" role="alert">
          The browser blocked copying, so the {issue} is selected. Press Ctrl+C to copy it.
        </p>
      )}
      {hasDraft ? (
        <div className="draft-fields">
          <label className="field-label" htmlFor="draft-subject">Subject</label>
          <textarea rows={1} id="draft-subject" ref={subjectRef} className="subject" data-testid="subject" readOnly value={draft.subject} />
          <label className="sr-only" htmlFor="draft-body">Body</label>
          <textarea id="draft-body" ref={bodyRef} className="body" data-testid="body" readOnly value={draft.body} spellCheck={false} />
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
    if (!draft.included.length) return false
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
              return (
                <li key={draft.manager}>
                  <button type="button" ref={active ? current : null} data-testid="manager"
                    data-manager={draft.manager} aria-current={active || undefined}
                    onClick={() => choose(draft.manager)}>
                    <strong>{draft.manager}</strong>
                    <span className="manager-count" aria-label={plural(draft.included.length, 'application')}>
                      {draft.included.length}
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
