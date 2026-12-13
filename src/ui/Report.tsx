import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import type { Report, RecordRow } from '../model'
import { countWord, formatDate, plural } from './format'

export function tally(rows: RecordRow[]) {
  const t = { records: 0, included: 0, held: 0, below: 0, closed: 0, duplicate: 0, empty: 0, warned: 0, urgentUnassigned: 0, urgentAssigned: 0 }
  for (const r of rows) {
    t[r.outcome]++
    if (r.outcome !== 'empty') t.records++
    if (r.warnings.length) t.warned++
    if (r.outcome === 'held' && r.priority === 'high') {
      if (r.manager.trim()) t.urgentAssigned++
      else t.urgentUnassigned++
    }
  }
  return t
}

export type Tally = ReturnType<typeof tally>

export function RunSummary({ t, latest }: { t: Tally; latest: string | null }) {
  const stats: [string, number, string?][] = [
    ['Source records', t.records],
    ['In emails', t.included, 'accent'],
    ['Held for review', t.held, t.held ? 'warn' : undefined],
    ['Within waiting period', t.below],
    ['Closed', t.closed],
    ['Extra copies', t.duplicate],
  ]
  return (
    <section className="summary" aria-labelledby="summary-title">
      <div className="summary-head">
        <h2 id="summary-title">Based on this CSV</h2>
        <p className="muted">Latest valid status date: {latest ? formatDate(latest) : 'none found'}</p>
      </div>
      <dl className="stats">
        {stats.map(([label, value, tone]) => (
          <div key={label} className={tone ? `stat stat-${tone}` : 'stat'}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function readyText(ready: number): string {
  if (ready === 0) return 'No emails are ready to copy.'
  if (ready === 1) return 'You can copy the prepared email now.'
  if (ready === 2) return 'You can copy both prepared emails now.'
  return `You can copy all ${ready} prepared emails now.`
}

export function noticeText(t: Tally, ready: number): string {
  if (t.held === 0) return `No records need review. ${readyText(ready)}`
  const parts = [t.held === 1 ? '1 record needs review.' : `${t.held} records need review.`]
  if (t.urgentUnassigned === 1) parts.push('One is past its waiting period and has no hiring manager.')
  else if (t.urgentUnassigned > 1) parts.push(`${countWord(t.urgentUnassigned)} are past their waiting period and have no hiring manager.`)
  if (t.urgentAssigned > 0) {
    const lead = t.urgentUnassigned > 0 ? `${countWord(t.urgentAssigned)} more` : countWord(t.urgentAssigned)
    parts.push(`${lead} ${t.urgentAssigned === 1 ? 'is' : 'are'} past the waiting period but missing other details.`)
  }
  parts.push(readyText(ready))
  return parts.join(' ')
}

export function ReviewNotice({ t, ready, onReview }: { t: Tally; ready: number; onReview: () => void }) {
  const urgent = t.urgentUnassigned + t.urgentAssigned > 0
  const tone = t.held === 0 ? 'ok' : urgent ? 'warn' : 'info'
  const Icon = tone === 'ok' ? CheckCircle2 : tone === 'warn' ? AlertTriangle : Info
  return (
    <div className={`notice notice-${tone}`} role="status">
      <Icon size={18} aria-hidden className="notice-icon" />
      <div>
        <p className="notice-title">{t.held === 0 ? 'No records held' : 'Records excluded from emails'}</p>
        <p>{noticeText(t, ready)} {t.held > 0 && <button type="button" className="link-btn" onClick={onReview}>Review excluded records</button>}</p>
        {t.held > 0 && <p className="muted small">Held records never appear in copied text. To correct one, update it in Discovered and import a fresh export.</p>}
      </div>
    </div>
  )
}

const ISSUE_LIMIT = 100

export function QualitySummary({ report, t }: { report: Report; t: Tally }) {
  const warned = report.rows.filter((r) => r.warnings.length > 0)
  const items: string[] = []
  if (t.below) items.push(`${plural(t.below, 'application')} ${t.below === 1 ? 'is' : 'are'} still within the waiting period.`)
  if (t.closed) items.push(`${plural(t.closed, 'closed record')} need${t.closed === 1 ? 's' : ''} no hiring action.`)
  if (t.duplicate) items.push(`${plural(t.duplicate, 'extra copy', 'extra copies')} of identical records ${t.duplicate === 1 ? 'was' : 'were'} counted once.`)
  if (t.records === 0) items.push('No applications found. Choose an export that includes application rows.')
  if (t.empty) items.push(`${plural(t.empty, 'empty record')} contained no values.`)
  if (report.blanks) items.push(`${plural(report.blanks, 'blank line')} skipped.`)
  return (
    <section className="quality" aria-labelledby="quality-title">
      <h2 id="quality-title">Data quality summary</h2>
      {items.length === 0 && report.notices.length === 0 && warned.length === 0
        ? <p className="muted">No data quality issues found.</p>
        : (
          <>
            {(items.length > 0 || report.notices.length > 0) && (
              <ul className="quality-list">
                {report.notices.map((n) => <li key={`n-${n}`}>{n}</li>)}
                {items.map((n) => <li key={n}>{n}</li>)}
              </ul>
            )}
            {warned.length > 0 && (
              <details className="warnings">
                <summary>{plural(warned.length, 'row')} with warnings</summary>
                <ul className="warning-list">
                  {warned.slice(0, ISSUE_LIMIT).map((r) => (
                    <li key={r.row}><span className="num">Row {r.row}</span> {r.warnings.join(' ')}</li>
                  ))}
                </ul>
                {warned.length > ISSUE_LIMIT && <p className="muted small">Showing the first {ISSUE_LIMIT}. The table of all rows by outcome lists every warning.</p>}
              </details>
            )}
          </>
        )}
    </section>
  )
}
