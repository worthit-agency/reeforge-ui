import { useId, useState } from 'react'
import { ApiError } from '../api/client'
import { useRevokeCertificate } from '../api/hooks'
import type { Certificate } from '../api/types'
import { ErrorAlert, Modal } from '../components/ui'

const MAX_REASON = 500

/**
 * Confirms that TaxCore revoked a certificate (G-20). It is final: the API never
 * brings it back. If invoices tried with it may still get signed, the modal stays
 * open to list them, because a toast would disappear before they are read.
 */
export function RevokeCertificateModal({
  companyId,
  certificate,
  lastUsable,
  onClose,
  onRevoked,
}: {
  companyId: number
  certificate: Certificate
  lastUsable: boolean
  onClose: () => void
  onRevoked: (message: string) => void
}) {
  const revoke = useRevokeCertificate(companyId)
  const [reason, setReason] = useState('')
  const reasonId = useId()

  if (revoke.data) {
    const { unresolved_invoices: unresolved, warning } = revoke.data
    return (
      <Modal
        title={`Certificate ${certificate.uid} revoked`}
        onClose={onClose}
        foot={<button type="button" className="rf-btn rf-btn--primary" onClick={onClose}>Done</button>}
      >
        <div className="stack" style={{ gap: 12 }}>
          {warning && <div className="rf-alert rf-alert--warning"><div>{warning}</div></div>}
          <div className="rf-alert rf-alert--warning" role="status">
            <div>
              <strong>Invoices to resend.</strong> These were tried with this certificate and are not resolved yet. When you resend them, they are signed with another valid certificate.
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, maxHeight: 200, overflowY: 'auto' }}>
                {unresolved.map((id) => <li key={id} className="rf-input--mono">{id}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      title={`Revoke certificate ${certificate.uid}?`}
      onClose={onClose}
      locked={revoke.isPending}
      foot={
        <>
          <button type="button" className="rf-btn rf-btn--secondary" disabled={revoke.isPending} onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="rf-btn rf-btn--danger"
            disabled={revoke.isPending}
            aria-busy={revoke.isPending}
            onClick={() =>
              revoke.mutate({ certificateId: certificate.id, reason }, {
                onSuccess: (r) => {
                  onRevoked(`Certificate ${certificate.uid} revoked`)
                  if (r.unresolved_invoices.length === 0) onClose()
                },
              })
            }
          >
            {revoke.isPending ? 'Revoking…' : 'Revoke certificate'}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 12 }}>
        <p style={{ margin: 0 }}>
          Do this when TaxCore has revoked the certificate: it was lost or stolen, or the location closed. Reeforge stops signing with it at once. <strong>It cannot be undone</strong>, and this certificate cannot be uploaded again. Invoices it already signed do not change.
        </p>
        {lastUsable && (
          <div className="rf-alert rf-alert--warning">
            <div><strong>This is the last valid certificate.</strong> Invoices cannot be fiscalized until a new one is uploaded.</div>
          </div>
        )}
        <div className="rf-field">
          <label className="rf-label" htmlFor={reasonId}>Reason (optional)</label>
          <textarea
            id={reasonId}
            className="rf-textarea"
            rows={3}
            maxLength={MAX_REASON}
            value={reason}
            disabled={revoke.isPending}
            aria-describedby={`${reasonId}-help`}
            onChange={(e) => setReason(e.target.value)}
          />
          <span id={`${reasonId}-help`} className="rf-help">Kept in the company activity.</span>
        </div>
        {/* A 409 is an expected refusal (someone else revoked it): say why, without the generic failure wording. */}
        {revoke.error instanceof ApiError && revoke.error.status === 409 ? (
          <div className="rf-alert rf-alert--danger" role="alert"><div>{revoke.error.message}</div></div>
        ) : (
          revoke.isError && <ErrorAlert error={revoke.error} />
        )}
      </div>
    </Modal>
  )
}
