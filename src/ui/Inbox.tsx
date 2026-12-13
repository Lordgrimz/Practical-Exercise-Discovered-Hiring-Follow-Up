import { useRef } from 'react'
import { Check, ChevronDown, Copy, Inbox as InboxIcon, ListFilter, MailCheck } from 'lucide-react'
import type { ManagerDraft } from '../model'
import { formatDate, plural } from './format'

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
  if (p.body) return <span className="progress done"><Check size={13} aria-hidden /> Body copied</span>
  if (p.subject) return <span className="progress partial"><Check size={13} aria-hidden /> Subject copied</span>
  return <span className="progress muted">Not copied</span>
}

function Counts({ draft }: { draft: ManagerDraft }) {
  return (
    <span className="counts">
      {plural(draft.included.length, 'application')}
      {draft.held.length > 0 && <> · <span className="held-count">{draft.held.length} held</span></>}
    </span>
  )
}

function DraftPanel({ draft, copied, copyIssue, onCopy, onShowHeld, date, narrow }: Omit<InboxProps, 'drafts' | 'selected' | 'onSelect'> & { draft: ManagerDraft }) {
  const subjectRef = useRef<HTMLTextAreaElement>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const p = progress(draft, copied)
  const issue = copyIssue?.manager === draft.manager ? copyIssue.kind : null
  const hasDraft = draft.included.length > 0

  const heldLink = draft.held.length > 0 && (
    <button type="button" className="link-btn" data-testid="held-link" onClick={() => onShowHeld(draft.manager)}>
      <ListFilter size={14} aria-hidden /> Show {plural(draft.held.length, 'held record')}
    </button>
  )

  return (
    <article className="draft" aria-labelledby="draft-title">
      <header className={narrow ? 'draft-head' : 'draft-head sticky'}>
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
          <textarea rows={1} id="draft-subject" ref={subjectRef} className="readonly subject" data-testid="subject" readOnly value={draft.subject} />
          <label className="field-label" htmlFor="draft-body">Body</label>
          <textarea id="draft-body" ref={bodyRef} className="readonly body" data-testid="body" readOnly value={draft.body} spellCheck={false} />
          <p className="hint">Read-only. Add personal notes after pasting into your email. Copying does not send anything.</p>
        </div>
      ) : (
        <div className="no-draft">
          <MailCheck size={20} aria-hidden />
          <p>
            No applications for {draft.manager} qualify for an email on {formatDate(date)}.
            {draft.held.length > 0 && ` ${plural(draft.held.length, 'record')} for this manager ${draft.held.length === 1 ? 'is' : 'are'} held for review.`}
          </p>
        </div>
      )}
    </article>
  )
}

export function Inbox(props: InboxProps) {
  const { drafts, selected, onSelect, copied, narrow } = props
  const active = drafts.find((d) => d.manager === selected)

  if (drafts.length === 0) {
    return (
      <div className="empty-inbox">
        <InboxIcon size={20} aria-hidden />
        <p>No hiring managers have applications in an email for this reporting date.</p>
      </div>
    )
  }

  if (narrow) {
    return (
      <ul className="checklist" aria-label="Hiring managers">
        {drafts.map((draft) => {
          const open = draft.manager === selected
          return (
            <li key={draft.manager} className={open ? 'check-item open' : 'check-item'}>
              <button type="button" className="check-toggle" data-testid="manager" data-manager={draft.manager} aria-expanded={open} onClick={(event) => {
                const button = event.currentTarget
                onSelect(draft.manager)
                requestAnimationFrame(() => button.scrollIntoView({block: 'start'}))
              }}>
                <ChevronDown size={16} aria-hidden className={open ? 'chev open' : 'chev'} />
                <span className="mgr-text">
                  <span className="mgr-name">{draft.manager}</span>
                  <span className="mgr-sub"><Counts draft={draft} /> <ProgressLabel draft={draft} copied={copied} /></span>
                </span>
              </button>
              {open && <div className="check-body"><DraftPanel {...props} draft={draft} /></div>}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="inbox">
      <nav className="mgr-list" aria-label="Hiring managers">
        <ul>
          {drafts.map((draft) => {
            const current = draft.manager === selected
            return (
              <li key={draft.manager}>
                <button type="button" className={current ? 'mgr current' : 'mgr'} data-testid="manager" data-manager={draft.manager} aria-current={current ? 'true' : undefined} onClick={() => onSelect(draft.manager)}>
                  <span className="mgr-name">{draft.manager}</span>
                  <span className="mgr-sub"><Counts draft={draft} /></span>
                  <ProgressLabel draft={draft} copied={copied} />
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
      <div className="draft-pane">
        {active && <DraftPanel key={active.manager} {...props} draft={active} />}
      </div>
    </div>
  )
}
