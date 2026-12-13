import type { Report, RecordRow } from '../model'
import { formatDate, plural } from './format'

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


export function RecordBreakdown({ report, t }: {report: Report; t: Tally}) {
  return (
    <details className="breakdown">
      <summary>Record breakdown</summary>
      <div>
        <p>{t.included} in emails · {t.held} excluded · {t.below} waiting · {t.closed} closed · {plural(t.duplicate,'duplicate')}</p>
        <p>Latest valid status date · {report.latest ? formatDate(report.latest) : 'None'}</p>
        {report.notices.map(note => <p key={note}>{note}</p>)}
        {t.warned > 0 && <p>{plural(t.warned, 'record')} with warnings. See candidate details for the original issues.</p>}
      </div>
    </details>
  )
}
