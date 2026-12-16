import { useMemo, useState } from 'react'
import { hasApplicationMarkup } from '../applications'
import type { Correction } from '../corrections'
import type { RecordRow, Thresholds } from '../model'
import { normalizeText, ruleFor } from '../rules'
import { days, formatDate, plural } from './format'
import { predict, verifiedAge } from './GroupFixesPreview'
import { PRIORITIES } from './candidateFilters'
import { PAGE_SIZE } from './paging'
import { compareReviewOrder, isDateIssue, ISSUES, otherCheck, otherIssue, reviewIssues } from './reviewIssues'
import './GroupFixes.css'

type Editor = {
  rows: RecordRow[]
  thresholds: Thresholds
  onCorrect: (change: Correction) => void
}
type Props = Editor & { hits: Set<RecordRow>; managers: string[]; date: string; initialGroup?: Group }

const labels = { manager: 'Missing manager', dates: 'Status dates', conflict: 'Conflicts', other: 'Other checks' }
type Group = keyof typeof labels
const keys = Object.keys(labels) as Group[]

function groupRows(hits: Set<RecordRow>) {
  const groups: Record<Group, RecordRow[]> = { manager: [], dates: [], conflict: [], other: [] }
  for (const row of [...hits].sort(compareReviewOrder)) {
    const issues = reviewIssues(row)
    // Resolve identity first so editing a version cannot accidentally merge it with another.
    if (row.conflict) groups.conflict.push(row)
    else {
      if (issues.includes('manager')) groups.manager.push(row)
      if (issues.some(isDateIssue)) groups.dates.push(row)
      if (issues.some(otherIssue)) groups.other.push(row)
    }
  }
  return groups
}

export function GroupFixes({ rows, hits, managers, date, thresholds, onCorrect, initialGroup }: Props) {
  const groups = useMemo(() => groupRows(hits), [hits])
  const [chosen, choose] = useState<Group | undefined>(initialGroup)
  const active = chosen && groups[chosen].length ? chosen : keys.find(key => groups[key].length)
  const [revision, reset] = useState(0)
  const [pendingDates, setPendingDates] = useState<Record<number, string>>({})
  const editor = {
    rows: active ? groups[active] : [], thresholds,
    onCorrect(change: Correction) {
      onCorrect(change)
      if (change.kind === 'dates') setPendingDates({})
      reset(revision + 1)
      document.getElementById('fixes-title')?.focus()
    },
  }
  return <section className="fixes" aria-labelledby="fixes-title" data-testid="group-fixes">
    <div className="fix-bar">
      <h2 id="fixes-title" tabIndex={-1}>Group fixes</h2>
      <p aria-live="polite">{hits.size
        ? `${plural(hits.size, 'excluded row')} in view · A record can need more than one fix.`
        : rows.some(row => row.outcome === 'held')
          ? 'No excluded records match these filters. Clear filters to review the rest.'
          : 'No records left to review.'}</p>
    </div>
    {active && <>
      <div className="fix-groups" role="group" aria-label="Issue groups">
        {keys.map(key => <button key={key} type="button" data-testid={'fix-' + key}
          disabled={!groups[key].length} aria-pressed={active === key} onClick={() => choose(key)}>
          {labels[key]} <span>{groups[key].length.toLocaleString()}</span>
        </button>)}
      </div>
      <div className="panel fix-editor" key={revision}>
        {active === 'manager' && <Assignments {...editor} managers={managers} />}
        {active === 'dates' && <DateEditor {...editor} date={date} values={pendingDates} setValues={setPendingDates} />}
        {active === 'conflict' && <Conflicts {...editor} all={rows} hits={hits} />}
        {active === 'other' && <OtherChecks rows={editor.rows} />}
      </div>
    </>}
  </section>
}

function usePage(rows: RecordRow[]) {
  const [page, setPage] = useState(0)
  const count = Math.ceil(rows.length / PAGE_SIZE)
  const current = Math.min(page, count - 1)
  const start = current * PAGE_SIZE
  const pager = count > 1 && <div className="fix-bar">
    <button type="button" className="btn btn-ghost" disabled={!current} onClick={() => setPage(current - 1)}>Previous group page</button>
    <span>Page {current + 1} of {count}</span>
    <button type="button" className="btn btn-ghost" disabled={current + 1 === count} onClick={() => setPage(current + 1)}>Next group page</button>
  </div>
  return { visible: rows.slice(start, start + PAGE_SIZE), pager, current }
}

function Identity({ row }: { row: RecordRow }) {
  return <span><strong>{row.name || 'Name missing'}</strong><small>Row {row.row} · {row.job || 'Job missing'}</small></span>
}

function Assignments({ rows, ...props }: Editor & { managers: string[] }) {
  const jobs = useMemo(() => {
    const byJob = new Map<string, RecordRow[]>()
    for (const row of rows) {
      const list = byJob.get(row.job) ?? []
      list.push(row)
      byJob.set(row.job, list)
    }
    return byJob
  }, [rows])
  const [choice, setChoice] = useState<string>()
  const job = choice !== undefined && jobs.has(choice) ? choice : [...jobs.keys()][0]
  const records = jobs.get(job)!
  return <>
    <div className="fix-bar">
      <p><strong>{records.length} {job || 'untitled'} {records.length === 1 ? 'record needs' : 'records need'} a manager.</strong>{' '}
        {records.length === 1 ? 'Assign only if you can confirm the manager.' : 'Assign together only if you can confirm they share a manager.'}</p>
      {jobs.size > 1 && <select aria-label="Job to assign" value={job} onChange={e => setChoice(e.target.value)}>
        {[...jobs].map(([name, list]) => <option key={name} value={name}>{name || 'Job missing'} · {list.length} unassigned</option>)}
      </select>}
    </div>
    <Assignment key={job} rows={records} {...props} />
  </>
}

function AssignmentGuidance({ row, result }: { row: RecordRow; result: ReturnType<typeof predict> }) {
  const timing = row.flag === 'wait' && row.age !== null && row.wait !== undefined
    ? days(row.age - row.wait) + ' past wait'
    : row.flag === 'weekly' ? 'Weekly check' : row.age === null ? 'Date unknown' : result.outcome === 'below' ? result.label : 'Check details'
  return <>
    <span><span className="when" data-level={row.priority}>{PRIORITIES[row.priority ?? 'medium']}</span>
      <small>{timing}</small></span>
    <span>{result.outcome === 'included'
      ? <><strong>In draft after assignment</strong><small>{row.flag === 'weekly'
        ? 'Check progress and agreed timing.' : ruleFor(row.status)?.action}</small></>
      : result.outcome === 'below'
        ? <>Stays out of drafts<small>Assign now or wait until follow-up is due.</small></>
        : <>Still excluded<small>{row.age === null ? 'Confirm when this status began.' : result.label}</small></>}</span>
  </>
}

function Assignment({ rows, thresholds, managers, onCorrect }: Editor & { managers: string[] }) {
  const [selected, select] = useState(new Set<number>())
  const [owner, setOwner] = useState('')
  const [name, setName] = useState('')
  const { visible, pager, current } = usePage(rows)
  const chosen = rows.filter(r => selected.has(r.row))
  const all = chosen.length === rows.length
  const custom = owner === '\0'
  const entered = custom ? name.trim().replace(/\s+/g, ' ') : owner
  const manager = managers.find(m => normalizeText(m) === normalizeText(entered)) ?? entered
  const invalid = custom && hasApplicationMarkup(manager)
  const results = useMemo(() => new Map(rows.map(r => [r, predict(r, 'manager', thresholds)])), [rows, thresholds])
  const high = rows.filter(row => row.priority === 'high').length
  const low = rows.filter(row => row.priority === 'low').length
  const due = chosen.filter(r => results.get(r)?.outcome === 'included').length
  const waiting = chosen.filter(r => results.get(r)?.outcome === 'below').length
  return <>
    <label className="fix-select"><input type="checkbox" checked={all} data-testid="select-all-manager"
      ref={el => { if (el) el.indeterminate = !all && chosen.length > 0 }}
      onChange={() => select(new Set(all ? [] : rows.map(row => row.row)))} />
      Select all {rows.length} for {rows[0].job || 'this job'}{pager && ' across pages'}
      <span>{high} due now · {rows.length - high - low} to verify · {low} still waiting</span>
    </label>
    <div className="fix-list" key={current}>
      {visible.map(row => <label className="fix-row assign-row" key={row.row}>
        <input type="checkbox" aria-label={'Assign ' + row.name + ', row ' + row.row} checked={selected.has(row.row)}
          onChange={e => {
            const next = new Set(selected)
            if (e.target.checked) next.add(row.row)
            else next.delete(row.row)
            select(next)
          }} />
        <Identity row={row} />
        <span>{row.status || 'Status missing'}<small>{row.date || 'No status date'}{row.age !== null && ' · ' + days(row.age)}</small></span>
        <AssignmentGuidance row={row} result={results.get(row)!} />
      </label>)}
    </div>
    {pager}
    <div className="fix-bar fix-save">
      <label>Hiring manager<select data-testid="assign-manager" value={owner} onChange={e => setOwner(e.target.value)}>
        <option value="">Choose a manager</option>
        {managers.map(m => <option key={m}>{m}</option>)}
        <option value={'\0'}>New manager…</option>
      </select></label>
      {custom && <label>New manager’s name<input type="text" data-testid="new-manager" value={name}
        autoComplete="off" aria-invalid={invalid} onChange={e => setName(e.target.value)} /></label>}
      <p role="status" data-testid="assignment-preview">{invalid ? 'Use a plain name without HTML tags.' :
        !chosen.length ? 'Select records to preview changes to drafts.' :
        <>{manager && <strong>{manager} · </strong>}{due} added to draft · {waiting} still waiting · {chosen.length - due - waiting} still excluded</>}</p>
      <button type="button" className="btn btn-primary" data-testid="apply-manager" disabled={!manager || invalid || !chosen.length}
        onClick={() => onCorrect({ kind: 'manager', manager, rows: chosen.map(row => row.row) })}>
        {chosen.length ? 'Assign ' + chosen.length + ' selected' : 'Assign manager'}</button>
    </div>
  </>
}

const dateQuestions = {
  'Interview Requested': 'When was the interview requested?',
  'Interview Scheduled': 'When was the booking made?',
  'Send Assessment': 'When did this stage start?',
  'Offer Sent': 'When was the offer sent?',
  'New candidate': 'When did the application arrive?',
  'Assessment Completed': 'When was the assessment completed?',
}

function DateEditor({ rows, date, thresholds, onCorrect, values, setValues }: Editor & {
  date: string
  values: Record<number, string>
  setValues: (values: Record<number, string>) => void
}) {
  const { visible, pager, current } = usePage(rows)
  const dates: Record<number, string> = {}
  const invalid: number[] = []
  for (const row of rows) {
    const value = values[row.row]
    if (!value) continue
    if (verifiedAge(value, date) === null) invalid.push(row.row)
    else dates[row.row] = value
  }
  const count = Object.keys(dates).length
  return <>
    <p className="fix-help">When did each status begin? For Interview Requested, use the request date, even if the interview is later.
      Use {formatDate(date)} or earlier. Leave uncertain dates blank.</p>
    <div className="fix-list" key={current}>
      <table aria-label="Status dates" className="fix-dates">
        <thead><tr><th>Candidate</th><th>Current status</th><th>Status date</th><th>After saving</th></tr></thead>
        <tbody>{visible.map(row => {
          const value = values[row.row] ?? ''
          const age = verifiedAge(value, date)
          const error = !!value && age === null
          const rule = ruleFor(row.status)
          return <tr key={row.row}>
            <th scope="row"><Identity row={row} /></th>
            <td>{row.status || 'Status missing'}<small>{row.manager || 'No manager'}{rule && ' · ' + days(thresholds[rule.status]) + ' allowed'}</small></td>
            <td>
              <input type="date" max={date} aria-label={'Status date for ' + row.name + ', row ' + row.row}
                aria-describedby={'result-' + row.row} aria-invalid={error} data-testid={'date-' + row.row}
                defaultValue={value === 'incomplete' ? '' : value}
                onInput={e => {
                  const input = e.currentTarget
                  setValues({ ...values, [row.row]: input.validity.badInput ? 'incomplete' : input.value })
                }} />
              <small>{row.date.trim() ? (row.futureDate ? 'Future' : 'Invalid') + ' · ' + row.date : 'No date recorded'}</small>
            </td>
            <td id={'result-' + row.row} aria-live="polite" className={error ? 'fix-error' : ''}>
              {error ? 'Enter a real date on or before ' + formatDate(date) : value ? predict(row, 'dates', thresholds, age).label
                : rule ? dateQuestions[rule.status] : 'When did this stage begin?'}
            </td>
          </tr>
        })}</tbody>
      </table>
    </div>
    {pager}
    <div className="fix-bar fix-save">
      <p role="status">{invalid.length ? 'Check the date on row ' + invalid[0] + '.' : count + ' of ' + rows.length + ' dates entered'}</p>
      <button type="button" className="btn btn-primary" data-testid="save-dates" disabled={!count || !!invalid.length}
        onClick={() => onCorrect({ kind: 'dates', dates })}>Save {count ? plural(count, 'date') : 'dates'}</button>
    </div>
  </>
}

function Conflicts({ rows, all, hits, ...editor }: Editor & { all: RecordRow[]; hits: Set<RecordRow> }) {
  const groups = useMemo(() => {
    const byId = new Map<string, RecordRow[]>()
    for (const row of rows) byId.set(row.conflict!, [])
    for (const row of all) if (row.conflict && row.outcome === 'held') byId.get(row.conflict)?.push(row)
    return [...byId.values()]
  }, [rows, all])
  const [index, setIndex] = useState(0)
  const [skipped, setSkipped] = useState('')
  const current = Math.min(index, groups.length - 1)
  const versions = groups[current]
  const timingConflict = versions.some(r => r.status !== versions[0].status) && versions.some(r => r.date !== versions[0].date)
  return <>
    <div className="fix-bar">
      <p><strong>{plural(groups.length, 'application')} to verify.</strong>{' '}
        {timingConflict ? 'Which status and date are current? Skip if you can’t confirm both.'
          : 'Check the highlighted differences. Skip if you can’t confirm which record is current.'}</p>
      <select id="compare-picker" aria-label="Conflict to compare" value={current} onChange={e => {
        setIndex(Number(e.target.value))
        setSkipped('')
      }}>
        {groups.map(([first], i) => <option key={first.row} value={i}>{first.name || first.email} · {first.job} · Row {first.row}</option>)}
      </select>
    </div>
    <Comparison key={versions[0].conflict} rows={versions} hits={hits} {...editor} skipped={skipped} onSkip={() => {
      document.getElementById('compare-picker')?.focus()
      setSkipped('Skipped ' + (versions[0].name || versions[0].email) + ' · ' + versions[0].job + '. All versions remain excluded.')
      setIndex((current + 1) % groups.length)
    }} />
  </>
}

const fields = { name: 'Candidate', email: 'Email', job: 'Job', manager: 'Manager', status: 'Status', date: 'Status date' }
function Comparison({ rows, thresholds, hits, onCorrect, onSkip, skipped }: Editor & {
  hits: Set<RecordRow>; onSkip: () => void; skipped: string
}) {
  const [keep, setKeep] = useState<number>()
  const chosen = rows.find(row => row.row === keep)
  const { visible, pager, current } = usePage(rows)
  return <>
    <div className="fix-compare" role="region" aria-label="Compare matching records" tabIndex={0} key={current}>
      <table>
        <thead><tr><th scope="col">Source</th>{visible.map(row => <th key={row.row} scope="col">
          <label><input type="radio" name="current-record" checked={keep === row.row} data-testid={'keep-' + row.row}
            onChange={() => setKeep(row.row)} /> Keep row {row.row}</label>
          {!hits.has(row) && <small>Outside filters</small>}
        </th>)}</tr></thead>
        <tbody>{(Object.keys(fields) as (keyof typeof fields)[]).map(field => {
          const different = rows.some(row => row[field] !== rows[0][field])
          return <tr key={field} className={different ? 'fix-different' : ''}>
            <th scope="row">{fields[field]}{different && <span className="sr-only"> differs</span>}</th>
            {visible.map(row => <td key={row.row}>{row[field].trim() || 'Missing'}</td>)}
          </tr>
        })}</tbody>
      </table>
    </div>
    {pager}
    <div className="fix-bar fix-save">
      <p role="status">{chosen ? 'Row ' + chosen.row + ' · ' + predict(chosen, 'conflict', thresholds).label + '. Other versions become superseded.'
        : skipped || 'Choose only a verified record. If unsure, leave all versions excluded.'}</p>
      <button type="button" className="btn btn-ghost" onClick={() => { setKeep(undefined); onSkip() }}>Skip for now</button>
      <button type="button" className="btn btn-primary" data-testid="save-conflict" disabled={!chosen}
        onClick={() => chosen && onCorrect({ kind: 'conflict', rows: rows.map(row => row.row), keep: chosen.row })}>Save choice</button>
    </div>
  </>
}

function OtherChecks({ rows }: Pick<Editor, 'rows'>) {
  const { visible, pager, current } = usePage(rows)
  return <>
    <p className="fix-help">These records stay excluded. Confirm the details with the source owner. These fields can’t be edited here.</p>
    <div className="fix-list" key={current}>
      {visible.map(row => <div className="fix-row" key={row.row}>
        {row.malformed ? <span><strong>Row {row.row}</strong><small>{row.reason}</small></span> : <Identity row={row} />}
        {row.malformed ? <code>{JSON.stringify(row.raw)}</code> :
          <span>{row.status || 'Status missing'} · {row.date || 'Date missing'}<small>{row.manager || 'No manager'} · {row.email || 'Email missing'}</small></span>}
        <div>{reviewIssues(row).filter(otherIssue).map(issue => <p key={issue}><strong>{ISSUES[issue]}</strong> · {otherCheck(issue)}</p>)}</div>
      </div>)}
    </div>
    {pager}
  </>
}
