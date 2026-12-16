import { useMemo, useState } from 'react'
import type { Correction } from '../corrections'
import type { ManagerQuestion } from '../model'
import type { ReviewScope } from './candidateFilters'
import { formatDate, plural } from './format'
import { verifiedAge } from './GroupFixesPreview'
import { usePage } from './usePage'
import './Replies.css'

type Editor = { date: string; onCorrect: (change: Correction) => void }
type Props = Editor & {
  items: ManagerQuestion[]
  owner?: string
  onManager: (name: string) => void
  onReview: (scope: ReviewScope) => void
}

function Reply({ question, date, onCorrect }: Editor & { question: ManagerQuestion }) {
  const { rows, prompt } = question
  const first = rows[0]
  const conflict = rows.length > 1
  const { visible, pager } = usePage(rows)
  const [answer, setAnswer] = useState('')
  const selected = conflict && rows.find(row => String(row.row) === answer)
  const valid = conflict ? !!selected : verifiedAge(answer, date) !== null
  return <form className="reply-line" aria-label={question.title} onSubmit={event => {
    event.preventDefault()
    if (!valid) return
    if (selected) onCorrect({ kind: 'conflict', rows: rows.map(row => row.row), keep: selected.row })
    else onCorrect({ kind: 'dates', dates: { [first.row]: answer } })
  }}>
    <div><strong>{first.name}</strong>
      <small>{first.job} · {conflict ? 'Rows ' : 'Row '}{visible.map(row => row.row).join(' & ')}</small>
    </div>
    <div className="reply-fields">
      {conflict ? <>
        <span>Which record is current?</span>
        <div className="reply-vers">{visible.map(row => <label key={row.row}>
          <input name="keep" type="radio" data-testid={'reply-keep-' + row.row}
            checked={answer === String(row.row)} onChange={() => setAnswer(String(row.row))} />
          <span>{row.status}<small>{formatDate(row.statusDateIso ?? row.date)} · Row {row.row}</small></span>
        </label>)}</div>
        {pager}
        <small>{selected
          ? 'Keep row ' + selected.row + '. ' + (rows.length === 2 ? 'The other version leaves' : 'Other versions leave') + ' the corrected CSV.'
          : 'If both are valid, ask for separate application IDs. Leave open if unsure.'}</small>
      </> : <label>{prompt}
        <input type="date" min="0001-01-01" max={date} required data-testid={'reply-date-' + first.row}
          aria-invalid={!!answer && !valid} onInput={event => setAnswer(event.currentTarget.value)} />
        {answer && !valid && <small role="alert">Use {formatDate(date)} or earlier.</small>}
      </label>}
    </div>
    <button className="btn btn-secondary" type="submit" disabled={!valid} data-testid={'reply-save-' + first.row}>
      {conflict ? 'Save choice' : 'Save date'}
    </button>
  </form>
}

function byManager(items: ManagerQuestion[]) {
  const groups = new Map<string, ManagerQuestion[]>()
  for (const item of items) {
    const manager = item.rows[0].manager
    const group = groups.get(manager)
    if (group) group.push(item)
    else groups.set(manager, [item])
  }
  return groups
}

export function Replies({ items, owner, onManager, onReview, ...editor }: Props) {
  const groups = useMemo(() => byManager(items), [items])
  const names = [...groups.keys()].sort()
  const active = owner && groups.has(owner) ? owner : ''
  const scoped = active ? groups.get(active)! : names.flatMap(name => groups.get(name)!)
  return <section className="reply-panel">
    <div className="reply-top">
      <p>These questions are in the email drafts. Enter confirmed replies here.</p>
      <label>Manager
        <select data-testid="reply-manager" value={active}
          onChange={event => onReview({ route: 'questions', manager: event.target.value })}>
          <option value="">All managers</option>
          {names.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
    </div>
    <ReplyPage key={active} items={scoped} groups={groups} onManager={onManager} {...editor} />
  </section>
}

function ReplyPage({ items, groups, onManager, ...editor }: Omit<Props, 'owner' | 'onReview'> & {
  groups: Map<string, ManagerQuestion[]>
}) {
  const { visible, pager } = usePage(items)
  return <>
    {[...byManager(visible)].map(([name, page]) => {
      const group = groups.get(name)!
      const records = group.reduce((total, item) => total + item.rows.length, 0)
      return <section key={name} className="panel reply-group">
        <header>
          <h3>{name}</h3>
          <span>{plural(group.length, 'question')} · {plural(records, 'record')}</span>
          <button className="link-btn" type="button" onClick={() => onManager(name)}>View draft →</button>
        </header>
        {page.map(item => <Reply key={item.rows[0].row} question={item} {...editor} />)}
      </section>
    })}
    {pager}
  </>
}
