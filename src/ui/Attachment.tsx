import Papa from 'papaparse'
import { Download } from 'lucide-react'
import type { ManagerDraft, RecordRow } from '../model'
import { WEEKLY_REASON } from '../rules'

const columns = ['Candidate', 'Job', 'Status', 'Days in status', 'Configured wait (days)', 'Reason flagged', 'Next action']
// Escape formula-like cells before rendering the preview or serializing the download.
const formula = /^\s*[=+@-]|^[\t\r\n]/
const cells = (row: RecordRow) => [
  row.name, row.job, row.status, row.age, row.wait,
  row.flag === 'weekly' ? WEEKLY_REASON : 'Configured wait exceeded.', row.action,
].map(cell => typeof cell === 'string' && formula.test(cell) ? "'" + cell : cell)

function download(filename: string, rows: RecordRow[]) {
  const csv = Papa.unparse([columns, ...rows.map(cells)])
  const link = document.createElement('a')
  link.download = filename
  link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function Attachment({ draft, date }: { draft: ManagerDraft; date: string }) {
  const name = draft.manager.replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-').slice(0, 70).replace(/^-+|-+$/g, '')
  const filename = `${name || 'Applications'}-${date}.csv`
  return (
    <section className="attachment" aria-label="Manager spreadsheet">
      <div className="attachment-head">
        <div>
          <strong>{filename}</strong>
          <p>Attach this file to {draft.manager}’s email before sending.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => download(filename, draft.included)}>
          <Download size={15} aria-hidden /> Download CSV
        </button>
      </div>
      <details key={filename}>
        <summary>Preview CSV · First 3 of {draft.included.length.toLocaleString('en-US')} applications</summary>
        <div className="attachment-table" tabIndex={0}>
          <table>
            <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>{draft.included.slice(0, 3).map(row => (
              <tr key={row.row}>{cells(row).map((cell, i) => <td key={columns[i]} data-label={columns[i]}>{cell}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
