import { useState } from 'react'
import { useCertificates } from '../api/hooks'
import type { Ability, Certificate } from '../api/types'
import { IconBan, IconMore, IconTrash } from '../components/icons'
import { Menu } from '../components/Menu'
import { Badge, Empty, ErrorAlert, Skeleton } from '../components/ui'
import { daysUntil, formatDate } from '../format'
import { certificateActions, isLastUsable } from './certificates'
import { DeleteCertificateModal } from './DeleteCertificateModal'
import { RevokeCertificateModal } from './RevokeCertificateModal'

function certBadge(c: Certificate) {
  if (c.revoked_at) return <Badge cls="rf-badge--danger">Revoked</Badge>
  const days = daysUntil(c.valid_to)
  if (days < 0) return <Badge cls="rf-badge--neutral">Expired</Badge>
  if (days <= 30) return <Badge cls="rf-badge--warning">Expires in {days} days</Badge>
  return <Badge cls="rf-badge--success">Valid</Badge>
}

/** Only the actions this user may take on this certificate; no menu at all if none. */
function RowMenu({ certificate, abilities, onRevoke, onDelete }: { certificate: Certificate; abilities: Ability[]; onRevoke: () => void; onDelete: () => void }) {
  const { revoke, remove } = certificateActions(certificate, abilities)
  if (!revoke && !remove) return null

  return (
    <Menu label={`Actions for certificate ${certificate.uid}`} buttonClass="rf-btn rf-btn--ghost rf-icon-btn rf-btn--sm" trigger={<IconMore />}>
      {(close) => (
        <>
          {revoke && (
            <button type="button" className="rf-menu__item rf-menu__item--danger" role="menuitem" onClick={() => { close(); onRevoke() }}>
              <IconBan />Revoke certificate
            </button>
          )}
          {remove && (
            <button type="button" className="rf-menu__item rf-menu__item--danger" role="menuitem" onClick={() => { close(); onDelete() }}>
              <IconTrash />Delete certificate
            </button>
          )}
        </>
      )}
    </Menu>
  )
}

/** The upload form lives in a modal owned by the company page; this tab only asks to open it. */
export function CertificatesTab({
  companyId,
  onUpload,
  onDone,
  abilities,
}: {
  companyId: number
  onUpload: () => void
  /** A certificate was deleted or revoked. */
  onDone: (message: string) => void
  abilities: Ability[]
}) {
  // Upload and delete: the company Admin only.
  const canManage = abilities.includes('manageCertificates')
  const q = useCertificates(companyId)
  const [deleting, setDeleting] = useState<Certificate | null>(null)
  const [revoking, setRevoking] = useState<Certificate | null>(null)

  return (
    <div className="stack">
      {q.isError && <ErrorAlert error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && <Skeleton />}
      {q.data && q.data.length === 0 && (
        <Empty
          compact
          title="No certificates"
          text={canManage ? 'Upload the .p12 file TaxCore gave you.' : 'The company Admin uploads the .p12 file TaxCore gave the company.'}
          action={canManage ? <button className="rf-btn rf-btn--primary" onClick={onUpload}>Upload certificate</button> : undefined}
        />
      )}
      {q.data && q.data.length > 0 && (
        <>
          {canManage && (
            <div className="row row--end">
              <button className="rf-btn rf-btn--secondary" onClick={onUpload}>Upload certificate</button>
            </div>
          )}
          <div className="rf-table-wrap rf-table-wrap--menus">
            <table className="rf-table rf-table--stack">
              <thead>
                <tr>
                  <th>Location</th><th>UID</th><th>Environment</th><th>Status</th><th>Valid until</th>
                  <th style={{ width: 48 }}><span className="rf-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {q.data.map((c) => (
                  <tr key={c.id}>
                    <td className="rf-cell-title">{c.common_name}</td>
                    <td className="rf-col-id" data-label="UID">{c.uid}</td>
                    <td data-label="Environment">{c.environment}</td>
                    <td data-label="Status">{certBadge(c)}</td>
                    <td data-label="Valid until">{formatDate(c.valid_to)}</td>
                    <td className="rf-col-num rf-cell-actions">
                      <RowMenu certificate={c} abilities={abilities} onRevoke={() => setRevoking(c)} onDelete={() => setDeleting(c)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {deleting && q.data && (
        <DeleteCertificateModal
          companyId={companyId}
          certificate={deleting}
          lastUsable={isLastUsable(q.data, deleting.id)}
          onClose={() => setDeleting(null)}
          onDeleted={onDone}
        />
      )}
      {revoking && q.data && (
        <RevokeCertificateModal
          companyId={companyId}
          certificate={revoking}
          lastUsable={isLastUsable(q.data, revoking.id)}
          onClose={() => setRevoking(null)}
          onRevoked={onDone}
        />
      )}
    </div>
  )
}
