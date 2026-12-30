import { useState } from 'react'
import { useDailyReport, useDownloadDailyReport } from '../api/hooks'
import type { DailyReport } from '../api/types'
import { ErrorAlert, Field, Modal, Skeleton } from '../components/ui'
import { FIRST_DAY, isEmptyDay, isReportDay, notIncluded, paymentLabel, reportAmount, vanuatuTime } from './dailyReport'
import { vanuatuDay } from './invoices'

/** What the company fiscalized in one day (A5): counts, totals and payment types, on screen and as a PDF. */
export function DailyReportModal({ companyId, onClose }: { companyId: number; onClose: () => void }) {
  const today = vanuatuDay(new Date())
  const [date, setDate] = useState(today)
  const valid = isReportDay(date, today)
  const q = useDailyReport(companyId, date, valid)
  const pdf = useDownloadDailyReport(companyId)

  return (
    <Modal
      wide
      title="Daily report"
      onClose={onClose}
      foot={
        <>
          <button type="button" className="rf-btn rf-btn--secondary" onClick={onClose}>Close</button>
          <button type="button" className="rf-btn rf-btn--primary" disabled={!q.data || pdf.isPending} aria-busy={pdf.isPending} onClick={() => pdf.mutate(date)}>
            {pdf.isPending ? 'Preparing PDF…' : 'Download PDF'}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 16 }}>
        <div style={{ maxWidth: 220 }}>
          <Field label="Day" help="By the date in Vanuatu" error={valid ? undefined : 'Choose a day up to today.'}>
            <input className="rf-input" type="date" value={date} min={FIRST_DAY} max={today} onChange={(e) => { setDate(e.target.value); pdf.reset() }} />
          </Field>
        </div>
        {pdf.isError && <ErrorAlert error={pdf.error} />}
        {valid && q.isError && <ErrorAlert error={q.error} onRetry={() => q.refetch()} />}
        {valid && q.isLoading && <Skeleton rows={6} />}
        {valid && q.data && <Report report={q.data} />}
      </div>
    </Modal>
  )
}

function Report({ report }: { report: DailyReport }) {
  const missing = notIncluded(report.not_included)
  const { cancellations, totals } = report
  return (
    <>
      {report.in_progress && (
        <div className="rf-alert rf-alert--info"><div><strong>The day is not over.</strong> These are the invoices up to {vanuatuTime(report.generated_at)} in Vanuatu.</div></div>
      )}
      {missing && (
        <div className="rf-alert rf-alert--warning"><div><strong>Not everything is included.</strong> Of the documents received on this day, these are not fiscalized: {missing}.</div></div>
      )}
      {isEmptyDay(report) ? (
        <p className="rf-muted" style={{ margin: 0 }}>No invoices were fiscalized on this day.</p>
      ) : (
        <>
          <div className="rf-table-wrap">
            <table className="rf-table rf-table--stack">
              <thead>
                <tr><th>Invoice type</th><th className="rf-col-num">Sales</th><th className="rf-col-num">Sales total</th><th className="rf-col-num">Refunds</th><th className="rf-col-num">Refunds total</th></tr>
              </thead>
              <tbody>
                {report.invoices.map((row) => (
                  <tr key={row.invoice_type}>
                    <td className="rf-cell-title">{row.invoice_type}</td>
                    <td className="rf-col-num" data-label="Sales">{row.sale.count}</td>
                    <td className="rf-col-num" data-label="Sales total">{reportAmount(row.sale.total)}</td>
                    <td className="rf-col-num" data-label="Refunds">{row.refund.count}</td>
                    <td className="rf-col-num" data-label="Refunds total">{reportAmount(row.refund.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="report-totals">
            <div><dt>Sales</dt><dd>{reportAmount(totals.sales)}</dd></div>
            <div><dt>Refunds</dt><dd>{reportAmount(totals.refunds)}</dd></div>
            <div><dt>Sales less refunds</dt><dd>{reportAmount(totals.net)}</dd></div>
          </dl>
          {report.payments.length > 0 && (
            <div className="rf-table-wrap">
              <table className="rf-table rf-table--stack">
                <thead>
                  <tr><th>Payment type</th><th className="rf-col-num">Received</th><th className="rf-col-num">Returned</th><th className="rf-col-num">Net</th></tr>
                </thead>
                <tbody>
                  {report.payments.map((row) => (
                    <tr key={row.payment_type}>
                      <td className="rf-cell-title">{paymentLabel(row.payment_type)}</td>
                      <td className="rf-col-num" data-label="Received">{reportAmount(row.received)}</td>
                      <td className="rf-col-num" data-label="Returned">{reportAmount(row.returned)}</td>
                      <td className="rf-col-num" data-label="Net">{reportAmount(row.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="rf-muted rf-sm stack" style={{ gap: 4 }}>
            <p style={{ margin: 0 }}>Totals and payment types count Normal and Advance invoices only: the others move no money.</p>
            {cancellations.count > 0 && (
              <p style={{ margin: 0 }}>
                Includes {cancellations.count} cancellation{cancellations.count === 1 ? '' : 's'} of an unpaid invoice ({reportAmount(cancellations.refunds)} in refunds and {reportAmount(cancellations.sales)} in sales): no money changed hands for {cancellations.count === 1 ? 'it' : 'them'}.
              </p>
            )}
          </div>
        </>
      )}
    </>
  )
}
