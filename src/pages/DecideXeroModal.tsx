import { useXeroDecision } from '../api/hooks'
import type { XeroDecision, XeroPending } from '../api/types'
import { ErrorAlert, Modal } from '../components/ui'
import { decisionFailure } from './xeroDecision'

/**
 * Confirms what to do with a Xero document that TaxCore may already have. "Already declared" is final: it is
 * never sent. "Fiscalize" waits 5 minutes before it is sent; once signed, a sale signed twice cannot be undone.
 */
export function DecideXeroModal({
  companyId,
  document,
  decision,
  onClose,
  onDecided,
}: {
  companyId: number
  document: XeroPending
  decision: XeroDecision
  onClose: () => void
  onDecided: (message: string) => void
}) {
  const decide = useXeroDecision(companyId)
  const name = document.number ?? 'this document'
  const declared = decision === 'already_declared'
  const failure = decide.isError ? decisionFailure(decide.error) : null

  return (
    <Modal
      title={declared ? `Mark ${name} as already declared?` : `Fiscalize ${name}?`}
      onClose={onClose}
      locked={decide.isPending}
      foot={
        <>
          <button type="button" className="rf-btn rf-btn--secondary" disabled={decide.isPending} onClick={onClose}>{failure?.final ? 'Close' : 'Cancel'}</button>
          {!failure?.final && (
            <button
              type="button"
              className="rf-btn rf-btn--primary"
              disabled={decide.isPending}
              aria-busy={decide.isPending}
              onClick={() =>
                decide.mutate({ xeroId: document.xero_id, decision }, {
                  onSuccess: () => {
                    onDecided(declared ? `${document.number ?? 'Document'} marked as already declared` : `${document.number ?? 'Document'} queued for TaxCore`)
                    onClose()
                  },
                })
              }
            >
              {decide.isPending ? 'Saving…' : declared ? 'Mark as declared' : 'Fiscalize document'}
            </button>
          )}
        </>
      }
    >
      <div className="stack" style={{ gap: 12 }}>
        <p style={{ margin: 0 }}>
          {declared
            ? 'Choose this only when TaxCore already has it, for example from the system you used before. It leaves this list and Reeforge never sends it, even if you pay or edit it in Xero.'
            : 'Choose this only when it was never declared to TaxCore. Reeforge sends it in about 5 minutes; if something is missing, it stays in this list with the reason. If TaxCore already has it, it is declared twice.'}
        </p>
        <p style={{ margin: 0 }}><strong>{declared ? 'It cannot be undone.' : 'Until it is sent you can still change it to already declared. After that, it cannot be undone.'}</strong></p>
        {failure && (failure.final
          ? <div className="rf-alert rf-alert--warning" role="alert"><div>{failure.text}</div></div>
          : <ErrorAlert error={decide.error} />)}
      </div>
    </Modal>
  )
}
