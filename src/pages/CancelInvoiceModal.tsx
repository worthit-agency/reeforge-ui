import { useState } from 'react'
import { useCancelInvoice } from '../api/hooks'
import type { Channel, Invoice } from '../api/types'
import { Modal } from '../components/ui'
import { formatDate, formatVT } from '../format'
import { canFiscalizeByHand } from './channels'
import { cancelFailure, cancellationState, fiscalizedToday } from './invoices'

/**
 * Cancels a signed invoice that has an error and nobody paid (A4): TaxCore signs the opposite
 * operation. The API cannot know whether it was paid, so the person has to say so. It does not say
 * whether the invoice is a sale or a refund either, so the texts are true for both.
 */
export function CancelInvoiceModal({
  companyId,
  channel,
  invoice,
  onClose,
  onCancelled,
}: {
  companyId: number
  /** How the company fiscalizes now: where a paid invoice is corrected, wherever this one was born. */
  channel: Channel
  invoice: Invoice
  onClose: () => void
  onCancelled: (message: string) => void
}) {
  const cancel = useCancelInvoice(companyId)
  const [notPaid, setNotPaid] = useState(false)
  const unfinished = cancellationState(invoice) === 'unfinished'
  const [inDoubt, setInDoubt] = useState(unfinished)
  const failure = cancel.isError ? cancelFailure(cancel.error, inDoubt) : null
  const fromXero = invoice.external_id.startsWith('xero:')
  const retrying = cancel.isError || unfinished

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
                onError: (e) => setInDoubt(cancelFailure(e, inDoubt).inDoubt),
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
          Do this when it has an error and no money was received or returned for it. TaxCore signs the opposite operation for the full amount, {formatVT(invoice.total_amount)}. <strong>It cannot be undone.</strong>
        </p>
        <p style={{ margin: 0 }}>
          If money already changed hands, do not cancel it. {canFiscalizeByHand(channel)
            ? 'Correct a sale the customer paid with a refund, and a refund you already returned with a new sale.'
            : 'Correct it in Xero: a sale the customer paid with a credit note, and a refund you already returned with a new invoice.'}
        </p>
        {!fiscalizedToday(invoice) && (
          <div className="rf-alert rf-alert--warning">
            <div><strong>This invoice is not from today.</strong> It was fiscalized on {formatDate(invoice.fiscalized_at)}. Check that no money changed hands since.</div>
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
