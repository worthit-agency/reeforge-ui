import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useCompany, useCompanyUsers, useOnboarding, useXeroPending } from '../api/hooks'
import { ActivityTable } from './ActivityTable'
import { Badge, ErrorAlert, Skeleton } from '../components/ui'
import { formatDate, pendingHeadline } from '../format'
import { CompanyForm } from './CompaniesPage'
import { InvoicesTab } from './InvoicesTab'
import { CertificatesTab } from './CertificatesTab'
import { ChannelModal } from './ChannelModal'
import { tabsFor, visibleTab, type CompanyTab } from './channels'
import { UploadCertificateModal } from './UploadCertificateModal'
import { CHANNELS, type Role } from '../api/types'
import { XeroTab } from './XeroTab'
import { InviteModal, UsersTab } from './UsersTab'
import { ConnectXeroModal } from './ConnectXeroModal'
import { SetupPanel } from './SetupPanel'
import { setupSteps, type SetupAction } from './onboarding'
import { ArchiveCompanyModal } from './ArchiveCompanyModal'
import { can } from '../permissions'

type Tab = CompanyTab
const LABEL: Record<Tab, string> = { invoices: 'Invoices', certificates: 'Certificates', xero: 'Xero', users: 'Users', activity: 'Activity' }

export function CompanyPage() {
  const id = Number(useParams().id)
  const q = useCompany(id)
  // Xero endpoints answer 409 for a taxcore company, so they are only asked for once the channel is known to be xero.
  const isXero = q.data?.channel === 'xero'
  const pendingCount = useXeroPending(id, isXero).data?.length ?? 0
  // The setup steps (G-11): the Super Admin and the company Admin of a company that is not archived.
  const withSetup = can(q.data, 'viewOnboarding') && q.data?.archived_at === null
  const setup = useOnboarding(id, withSetup)
  const settingUp = withSetup && setup.data?.complete === false
  // The API does not count a missing Admin as a step; only the Super Admin can fix it, so only they need the list.
  const users = useCompanyUsers(id, settingUp && can(q.data, 'changeRoles'))
  const params = useSearchParams()[0]
  const requested = params.get('tab')
  const [picked, setTab] = useState<Tab | null>(params.get('upload') && !requested ? 'certificates' : (requested as Tab | null))
  const [renaming, setRenaming] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [uploading, setUploading] = useState(params.get('upload') === '1')
  const [archiving, setArchiving] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [focusMapping, setFocusMapping] = useState(false)
  const [inviting, setInviting] = useState<Role['key'] | null>(null)
  const [toast, setToast] = useState('')

  // A finished action is confirmed with a toast that disappears after 5 seconds.
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 5000)
    return () => clearTimeout(t)
  }, [toast])

  if (q.isLoading) return <Skeleton />
  if (q.isError || !q.data) return <ErrorAlert error={q.error} onRetry={() => q.refetch()} />

  const company = q.data
  const archived = company.archived_at !== null
  // An archived company does not fiscalize: a missing certificate is not something to fix.
  const needsCertificate = !company.has_usable_certificate && !archived
  const withUsers = can(company, 'viewUsers')
  const withActivity = can(company, 'viewAudit')
  const tabs = tabsFor(company.channel, withUsers, withActivity)
  const tab = visibleTab(picked, company.channel, withUsers, withActivity)
  const channelLabel = CHANNELS.find((c) => c.value === company.channel)?.label

  const showSetup = settingUp && !users.isLoading
  // The setup panel already says the certificate is missing; without it (accountants, or its request failed) the alert does.
  const showCertificateAlert = needsCertificate && !(withSetup && (setup.isLoading || setup.data))

  function startStep(action: SetupAction) {
    if (action === 'upload') setUploading(true)
    else if (action === 'connect') setConnecting(true)
    else if (action === 'inviteAdmin') setInviting('admin')
    else if (action === 'inviteAccountant') setInviting('accountant')
    else {
      setTab('xero')
      setFocusMapping(true)
    }
  }

  return (
    <div className="stack">
      <div className="rf-page-head">
        <div>
          <Link className="rf-link rf-sm" to="/">← Companies</Link>
          <h1 style={{ margin: 0 }}>{company.business_name}</h1>
          <p className="row rf-muted rf-sm" style={{ margin: 0 }}>
            {needsCertificate ? <Badge cls="rf-badge--warning">Certificate: needs setup</Badge> : <Badge cls="rf-badge--success">Certificate: valid</Badge>}
            <Badge cls="rf-badge--neutral">Channel: {channelLabel}</Badge>
            {archived && <Badge cls="rf-badge--neutral">Archived</Badge>}
            <span>Created {formatDate(company.created_at)}</span>
          </p>
        </div>
        {/* One primary action, and it follows the situation. */}
        <div className="row">
          {can(company, 'changeChannel') && <button className="rf-btn rf-btn--secondary" onClick={() => setSwitching(true)}>Change channel</button>}
          {can(company, 'update') && <button className="rf-btn rf-btn--secondary" onClick={() => setRenaming(true)}>Rename company</button>}
          {showCertificateAlert && can(company, 'manageCertificates') && <button className="rf-btn rf-btn--primary" onClick={() => setUploading(true)}>Upload certificate</button>}
          {can(company, 'archive') && (
            <button className={archived ? 'rf-btn rf-btn--primary' : 'rf-btn rf-btn--secondary'} onClick={() => setArchiving(true)}>
              {archived ? 'Reactivate company' : 'Archive company'}
            </button>
          )}
        </div>
      </div>

      {archived && (
        <div className="rf-alert rf-alert--info" role="status">
          <div><strong>Archived {formatDate(company.archived_at!)}.</strong> Read-only: it does not fiscalize and its users no longer see it. Its records are kept for an audit.</div>
        </div>
      )}

      {showSetup && <SetupPanel steps={setupSteps(setup.data!, company, users.data)} onAction={startStep} />}

      {showCertificateAlert && (
        <div className="rf-alert rf-alert--warning">
          <div><strong>No usable certificate.</strong> {can(company, 'manageCertificates') ? 'Upload a valid TaxCore certificate before invoices can be fiscalized.' : 'The company Admin must upload a valid TaxCore certificate before invoices can be fiscalized.'}</div>
        </div>
      )}

      {isXero && pendingCount > 0 && tab !== 'xero' && (
        <div className="rf-alert rf-alert--warning" role="status">
          <div>
            <strong>{pendingHeadline(pendingCount)}</strong> They are not fiscalized until the cause is fixed.{' '}
            <button type="button" className="rf-link" onClick={() => setTab('xero')}>Review pending documents</button>
          </div>
        </div>
      )}

      <div className="rf-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            aria-label={t === 'xero' && pendingCount > 0 ? `Xero, ${pendingCount} pending` : undefined}
            className="rf-tab"
            onClick={() => setTab(t)}
          >
            {LABEL[t]}
            {t === 'xero' && pendingCount > 0 && <span className="rf-tab__count" aria-hidden="true">{pendingCount}</span>}
          </button>
        ))}
      </div>

      {tab === 'invoices' && <InvoicesTab companyId={id} channel={company.channel} onDeleted={setToast} canFiscalize={can(company, 'fiscalize')} canDelete={can(company, 'deleteInvoice')} />}
      {tab === 'certificates' && <CertificatesTab companyId={id} onUpload={() => setUploading(true)} onDeleted={setToast} canManage={can(company, 'manageCertificates')} />}
      {tab === 'xero' && <XeroTab companyId={id} canConnect={can(company, 'connectXero')} canConfigure={can(company, 'manageXero')} canDisconnect={can(company, 'disconnectXero')} canSync={can(company, 'reconcileXero')} focusMapping={focusMapping} onMappingFocused={() => setFocusMapping(false)} />}
      {tab === 'users' && <UsersTab company={company} onDone={setToast} />}
      {tab === 'activity' && <ActivityTable companyId={id} />}

      {switching && <ChannelModal company={company} onClose={() => setSwitching(false)} onChanged={setToast} />}
      {renaming && <CompanyForm company={company} onClose={() => setRenaming(false)} />}
      {archiving && <ArchiveCompanyModal company={company} onClose={() => setArchiving(false)} onDone={setToast} />}
      {uploading && <UploadCertificateModal companyId={id} onClose={() => setUploading(false)} onUploaded={() => { setToast('Certificate uploaded'); setTab('certificates') }} />}
      {connecting && <ConnectXeroModal companyId={id} onClose={() => setConnecting(false)} />}
      {inviting && <InviteModal company={company} suggestedRole={inviting} onClose={() => setInviting(null)} onInvited={(email) => { setInviting(null); setToast(`Invitation sent to ${email}`) }} />}
      {toast && <div className="rf-toast toast-fixed" role="status">{toast}</div>}
    </div>
  )
}
