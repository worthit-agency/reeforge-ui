import { useArchiveCompany, useXeroPending } from '../api/hooks'
import type { Company } from '../api/types'
import { ErrorAlert, Modal } from '../components/ui'
import { switchRefusal } from './channels'
import { lostOnDisconnect } from './xeroDecision'

/**
 * Archive or reactivate a company (Super Admin, G-07). Archiving keeps every record
 * but stops fiscalizing, hides the company from its users and disconnects Xero; the
 * API refuses (409) while invoices may still get signed, and lists them.
 */
export function ArchiveCompanyModal({ company, onClose, onDone }: { company: Company; onClose: () => void; onDone: (message: string) => void }) {
  const archiving = company.archived_at === null
  const waiting = useXeroPending(company.id, archiving && company.channel === 'xero').data?.length ?? 0
  const mutation = useArchiveCompany(company.id)
  // Same 409 shape as a refused channel switch: a message and, if any, the invoices to resend.
  const refusal = switchRefusal(mutation.error)

  return (
    <Modal
      title={archiving ? `Archive ${company.business_name}?` : `Reactivate ${company.business_name}?`}
      onClose={onClose}
      foot={
        <>
          <button type="button" className="rf-btn rf-btn--secondary" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className={archiving ? 'rf-btn rf-btn--danger' : 'rf-btn rf-btn--primary'}
            disabled={mutation.isPending}
            aria-busy={mutation.isPending}
            onClick={() =>
              mutation.mutate(archiving, {
                onSuccess: () => {
                  onDone(archiving ? `${company.business_name} archived` : `${company.business_name} reactivated`)
                  onClose()
                },
              })
            }
          >
            {mutation.isPending ? (archiving ? 'Archiving…' : 'Reactivating…') : archiving ? 'Archive company' : 'Reactivate company'}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 12 }}>
        {archiving ? (
          <>
            <p style={{ margin: 0 }}>
              Its invoices, certificates and activity are kept for an audit, but the company stops fiscalizing and its users lose access to it. Only Worth It can see it while it is archived.
            </p>
            {company.channel === 'xero' && <p style={{ margin: 0 }}>Its Xero connection is removed. After reactivating, the company Admin connects Xero again.</p>}
            {waiting > 0 && <div className="rf-alert rf-alert--warning"><div>{lostOnDisconnect(waiting)}</div></div>}
            <p className="rf-muted rf-sm" style={{ margin: 0 }}>Invoices still pending, or failed with a retryable error, must be resent before it can be archived.</p>
          </>
        ) : (
          <p style={{ margin: 0 }}>
            Its users see it again and it can fiscalize. {company.channel === 'xero' && 'Xero stays disconnected until the company Admin connects it again.'}
          </p>
        )}
        {refusal ? (
          <div className="rf-alert rf-alert--warning" role="alert">
            <div>
              {refusal.message}
              {refusal.externalIds.length > 0 && (
                <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                  {refusal.externalIds.map((id) => <li key={id} className="rf-input--mono">{id}</li>)}
                </ul>
              )}
            </div>
          </div>
        ) : (
          mutation.isError && <ErrorAlert error={mutation.error} />
        )}
      </div>
    </Modal>
  )
}
