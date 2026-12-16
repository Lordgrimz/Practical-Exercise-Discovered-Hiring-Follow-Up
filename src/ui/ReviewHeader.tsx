import { useMemo, useState } from 'react'
import { ChartNoAxesColumn, Download } from 'lucide-react'
import Papa from 'papaparse'
import type { RecordRow } from '../model'
import { normalizeText } from '../rules'
import { PRIORITIES } from './candidateFilters'
import { plural } from './format'
import { tally } from './Report'
import { reviewIssues, reviewIssueSummary } from './reviewIssues'
import './ReviewHeader.css'

function unresolvedCsv(rows: RecordRow[]) {
  return Papa.unparse([
    ['CSV row', 'Candidate', 'Job', 'Manager', 'Stage', 'Status date', 'Priority', 'Issue', 'What to check'],
    ...rows.filter(row => row.outcome === 'held').map(row => [
      row.row, row.name, row.job, row.manager, row.status, row.date, PRIORITIES[row.priority ?? 'medium'],
      reviewIssueSummary(row, reviewIssues(row)), row.action,
    ]),
  ], { escapeFormulae: /^[\s\uFEFF]*[=+@\-\t\r\n]/ })
}

function progress(rows: RecordRow[], baseline: RecordRow[]) {
  const original = new Set(baseline.filter(row => row.outcome === 'held').map(row => row.row))
  const cleared = tally(rows.filter(row => original.has(row.row) && row.outcome !== 'held'))
  const included = rows.filter(row => row.outcome === 'included')
  return {
    total: original.size, cleared, applications: included.length,
    managers: new Set(included.map(row => normalizeText(row.manager))).size,
    before: baseline.filter(row => row.outcome === 'included').length,
    remaining: rows.filter(row => row.outcome === 'held').length,
  }
}

type Props = { rows: RecordRow[]; baseline: RecordRow[]; onAll: () => void }

export function ReviewHeader({ rows, baseline, onAll }: Props) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const { total, cleared, applications, managers, before, remaining } =
    useMemo(() => progress(rows, baseline), [rows, baseline])
  function download() {
    try {
      const link = document.createElement('a')
      link.download = 'unresolved-records.csv'
      link.href = URL.createObjectURL(new Blob([unresolvedCsv(rows)], { type: 'text/csv;charset=utf-8' }))
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      link.click()
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  return <>
    <div className="candidate-review-context">
      <h2 id="candidate-review-title" tabIndex={-1}>Needs review</h2>
      <div className="review-actions">
        <button className="btn btn-ghost" type="button" onClick={onAll}>All candidates</button>
        <button className="btn btn-secondary" type="button" disabled={!remaining} onClick={download}
          title="Download all unresolved records, including those outside the current filters"
          data-testid="download-unresolved"><Download size={15} aria-hidden />Download unresolved CSV</button>
      </div>
    </div>
    {failed && <p role="alert">Could not prepare the unresolved CSV. Try downloading again.</p>}
    <div className="panel progress-panel" data-testid="review-progress">
      <div className="progress-line" aria-live="polite">
        <strong>{total ? `${cleared.records} of ${total} resolved` : 'No corrections needed'}</strong>
        <span>{remaining} remaining</span>
        <span>{cleared.included} added for follow-up</span>
        <button className="link-btn" type="button" aria-expanded={open} aria-controls="review-summary"
          onClick={() => setOpen(!open)}><ChartNoAxesColumn size={16} aria-hidden />{open ? 'Hide summary' : 'Review summary'}</button>
      </div>
      <div className="progress-track" aria-hidden><div style={{ width: (total ? 100 * cleared.records / total : 100) + '%' }} /></div>
      <div className="review-summary" id="review-summary" hidden={!open}>
        <h3>Resolution summary</h3>
        <p>Follow-up now covers <strong>{plural(applications, 'application')}</strong> across {plural(managers, 'manager')}. Before review, follow-up covered {before}.</p>
        <div className="summary-counts">
          <span><strong>{cleared.included}</strong>Added for follow-up</span>
          <span><strong>{cleared.below}</strong>Still within wait</span>
          <span><strong>{cleared.superseded}</strong>Superseded</span>
          {cleared.closed > 0 && <span><strong>{cleared.closed}</strong>Closed</span>}
          {cleared.duplicate > 0 && <span><strong>{cleared.duplicate}</strong>Duplicates</span>}
          <span><strong>{remaining}</strong>Unresolved</span>
        </div>
        <p>{remaining
          ? 'Download the unresolved CSV to check what’s missing with the team. It includes ' +
            (remaining === 1 ? 'the outstanding record' : 'all ' + remaining + ' outstanding records') + ', even when filters are active.'
          : total ? 'All records reviewed. Download the corrected CSV and check the updated emails in Managers.'
            : 'There are no excluded records in this file.'}</p>
      </div>
    </div>
  </>
}
