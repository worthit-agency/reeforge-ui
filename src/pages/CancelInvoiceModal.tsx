import { useState } from 'react'
import { useCancelInvoice } from '../api/hooks'
import type { Invoice } from '../api/types'
import { Modal } from '../components/ui'
import { formatDate, formatVT } from '../format'
import { cancelFailure, cancellationState, fiscalizedToday } from './invoices'

/**
 * Cancels a signed invoice that has an error and nobody paid (A4): TaxCore signs the opposite
 * operation. The API cannot know whether it was paid, so the person has to say so.
 */
export function CancelInvoiceModal({
  companyId,
  invoice,
  onClose,
  onCancelled,
}: {
  companyId: number
  invoice: Invoice
  onClose: () => void
  onCancelled: (message: string) => void
}) {
  const cancel = useCancelInvoice(companyId)
  const [notPaid, setNotPaid] = useState(false)
  const failure = cancel.isError ? cancelFailure(cancel.error) : null
  const fromXero = invoice.external_id.startsWith('xero:')
  const retrying = cancel.isError || cancellationState(invoice) === 'unfinished'

  return (
    <Modal
      title={`Cancel invoice ${invoice.invoice_number}?`}
      onClose={onClose}
      locked={cancel.isPending}
      foot={
        <>
          {/* Not "Cancel": next to "Cancel invoice" it would read as the same thing. */}
          <button type="button" className="rf-btn rf-btn--secondary" disabled={cancel.isPending} onClick={onClose}>{retrying ? 'Close' : 'Keep invoice'}</button>
          <button
            type="button"
            className="rf-btn rf-btn--danger"
            disabled={!notPaid || cancel.isPending}
            aria-busy={cancel.isPending}
            onClick={() =>
              cancel.mutate(invoice.id, {
                onSuccess: () => {
                  onCancelled(`Invoice ${invoice.invoice_number} cancelled${fromXero ? '. Now void it in Xero' : ''}`)
                  onClose()
                },
              })
            }
          >
            {cancel.isPending ? 'Sending to TaxCore…' : retrying ? 'Try again' : 'Cancel invoice'}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 12 }}>
        <p style={{ margin: 0 }}>
          Do this when the invoice has an error and was not paid. TaxCore signs the opposite operation for the full amount, {formatVT(invoice.total_amount)}. <strong>It cannot be undone.</strong>
        </p>
        <p style={{ margin: 0 }}>If the customer already paid, do not cancel it: {fromXero ? 'create a credit note in Xero' : 'issue a refund'} instead.</p>
        {!fiscalizedToday(invoice) && (
          <div className="rf-alert rf-alert--warning">
            <div><strong>This invoice is not from today.</strong> It was fiscalized on {formatDate(invoice.fiscalized_at)}. Check that it was not paid since.</div>
          </div>
        )}
        {fromXero && (
          <div className="rf-alert rf-alert--info">
            <div><strong>It comes from Xero.</strong> Once it is cancelled here, void the document in Xero too.</div>
          </div>
        )}
        <label className="rf-check">
          <input type="checkbox" checked={notPaid} disabled={cancel.isPending} onChange={(e) => setNotPaid(e.target.checked)} />
          <span>I confirm that no money was received or returned for this invoice.</span>
        </label>
        {failure && (
          <div className={`rf-alert rf-alert--${failure.tone}`} role="alert"><div><strong>{failure.title}</strong> {failure.text}</div></div>
        )}
      </div>
    </Modal>
  )
}
