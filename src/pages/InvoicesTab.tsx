import { useEffect, useRef, useState } from 'react'
import { useDownloadInvoicePdf, useInvoice, useInvoiceCounts, useInvoices } from '../api/hooks'
import type { Channel, Invoice, InvoiceStatus, LinkedInvoice } from '../api/types'
import { IconBan, IconMore, IconTrash } from '../components/icons'
import { Menu } from '../components/Menu'
import { Badge, Empty, ErrorAlert, Field, Modal, Pager, Skeleton } from '../components/ui'
import { STATUS_BADGE } from '../components/status'
import { formatDate, formatVT } from '../format'
import { CancelInvoiceModal } from './CancelInvoiceModal'
import { DailyReportModal } from './DailyReportModal'
import { DeleteInvoiceModal } from './DeleteInvoiceModal'
import { InvoiceFormModal } from './InvoiceFormModal'
import { canFiscalizeByHand } from './channels'
import { FIRST_DAY } from './dailyReport'
import { isFiltered, matchText, NO_FILTERS, rangeError, type InvoiceFilters } from './invoiceFilters'
import { canDeleteInvoice, cancellationState, invoiceName, isFromXero } from './invoices'

const FILTERS: Array<{ value: '' | InvoiceStatus; label: string }> = [
  { value: '', label: 'All' },
  { value: 'fiscalized', label: 'Fiscalized' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
]

export function InvoicesTab({
  companyId,
  channel,
  onDone,
  canFiscalize,
  canDelete,
  canCancel,
}: {
  companyId: number
  channel: Channel
  onDone: (message: string) => void
  /** The company Admin and its accountants; never the Super Admin. */
  canFiscalize: boolean
  canDelete: boolean
  canCancel: boolean
}) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<'' | InvoiceStatus>('')
  const [open, setOpen] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [reporting, setReporting] = useState(false)
  const [deleting, setDeleting] = useState<Invoice | null>(null)
  const [cancelling, setCancelling] = useState<Invoice | null>(null)
  // What is typed, and what is asked for: a request once the typing stops, not one per letter.
  const [text, setText] = useState('')
  const [filters, setFilters] = useState<InvoiceFilters>(NO_FILTERS)
  const narrow = (change: Partial<InvoiceFilters>) => { setFilters((f) => ({ ...f, ...change })); setPage(1) }
  useEffect(() => {
    if (text.trim() === filters.search) return
    const timer = setTimeout(() => { setFilters((f) => ({ ...f, search: text.trim() })); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [text, filters.search])
  // A date half typed or that does not exist reads as '' (no limit), but the box still shows it.
  const [unfinished, setUnfinished] = useState({ from: false, to: false })
  const checkDate = (field: 'from' | 'to', input: HTMLInputElement) => setUnfinished((u) => ({ ...u, [field]: input.validity.badInput }))
  // A new key empties those boxes: React sees no change from '' to ''.
  const [round, setRound] = useState(0)
  const searchBox = useRef<HTMLInputElement>(null)
  const showAll = () => {
    setText(''); setFilters(NO_FILTERS); setStatus(''); setPage(1)
    setUnfinished({ from: false, to: false }); setRound((r) => r + 1)
    // The button goes away: without this the keyboard would start from the top of the page.
    searchBox.current?.focus()
  }
  const badRange = unfinished.from || unfinished.to ? 'Finish or clear the date.' : rangeError(filters)
  const filtered = isFiltered(filters)
  const q = useInvoices(companyId, page, status, filters, !badRange)
  const counts = useInvoiceCounts(companyId, filters, !badRange)
  // The last invoice of the last page was deleted.
  if (q.data && page > q.data.meta.last_page) setPage(q.data.meta.last_page)

  return (
    <div className="stack">
      <div className="rf-toolbar">
        <div className="rf-segmented" role="group" aria-label="Filter by status">
          {FILTERS.map((f) => (
            <button key={f.value} aria-pressed={status === f.value} onClick={() => { setStatus(f.value); setPage(1) }}>
              {f.label}
              <span className={`rf-segmented__count${f.value === 'failed' ? ' rf-segmented__count--danger' : ''}`}>
                {badRange ? '–' : counts[f.value] ?? '–'}
              </span>
            </button>
          ))}
        </div>
        <span className="rf-toolbar__spacer" />
        <button className="rf-btn rf-btn--secondary" onClick={() => setReporting(true)}>Daily report</button>
        {canFiscalizeByHand(channel) ? (
          canFiscalize && <button className="rf-btn rf-btn--secondary" onClick={() => setCreating(true)}>Fiscalize invoice</button>
        ) : (
          <span className="rf-muted rf-sm">Invoices come from Xero: approve them there.</span>
        )}
      </div>

      <form className="invoice-filters" role="search" onSubmit={(e) => { e.preventDefault(); narrow({ search: text.trim() }) }}>
        <Field label="Search" help="All or part of it. Brings its refunds, copies and cancellation too.">
          <input ref={searchBox} className="rf-input" type="search" maxLength={100} placeholder="Invoice number or buyer TIN" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Field key={`from-${round}`} label="From" help="Day fiscalized, in Vanuatu">
          <input className="rf-input" type="date" min={FIRST_DAY} max="9999-12-31" value={filters.from} aria-invalid={!!badRange} onChange={(e) => { checkDate('from', e.target); narrow({ from: e.target.value }) }} onBlur={(e) => checkDate('from', e.target)} />
        </Field>
        <Field key={`to-${round}`} label="To" error={badRange ?? undefined}>
          <input className="rf-input" type="date" min={FIRST_DAY} max="9999-12-31" value={filters.to} aria-invalid={!!badRange} onChange={(e) => { checkDate('to', e.target); narrow({ to: e.target.value }) }} onBlur={(e) => checkDate('to', e.target)} />
        </Field>
      </form>
      {/* Always there, so a screen reader hears it change. */}
      <div className="row rf-sm" role="status">
        {/* The button goes first, so it does not move under the pointer when leaving a date changes the text. */}
        {(badRange || (filtered && !!q.data?.data.length)) && <button type="button" className="rf-link" onClick={showAll}>Show all invoices</button>}
        {badRange && <span className="rf-sr-only">{badRange}</span>}
        {filtered && !badRange && q.data && <span className={q.data.data.length ? undefined : 'rf-sr-only'}>{matchText(q.data.meta.total)}.</span>}
      </div>

      {!badRange && q.isError && <ErrorAlert error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading && <Skeleton />}
      {/* A disabled query still gives what the cache has: a list that ignores the date on screen. */}
      {!badRange && q.data && q.data.data.length === 0 && (
        filtered || status ? (
          <Empty
            title="No invoices match"
            text={`Nothing found with these filters.${channel === 'xero' ? ' Documents held before TaxCore are in the Xero tab.' : ''}`}
            action={<button type="button" className="rf-btn rf-btn--secondary" onClick={showAll}>Show all invoices</button>}
          />
        ) : <Empty title="No invoices" text={channel === 'xero' ? 'Invoices appear here when you approve them in Xero.' : 'Invoices appear here when you fiscalize them.'} />
      )}
      {!badRange && q.data && q.data.data.length > 0 && (
        <div className="rf-table-wrap rf-table-wrap--menus">
          <table className="rf-table rf-table--stack">
            <thead>
              <tr>
                <th>Invoice</th><th>TaxCore number</th><th>Status</th><th className="rf-col-num">Total</th><th>Created</th>
                <th style={{ width: 48 }}><span className="rf-sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {q.data.data.map((i) => (
                <tr key={i.id} onClick={() => setOpen(i.id)} style={{ cursor: 'pointer' }}>
                  <td className="rf-col-id trunc rf-cell-title" title={invoiceName(i)}>{invoiceName(i)}</td>
                  <td className="rf-col-id" data-label="TaxCore number">{i.invoice_number ?? '—'}</td>
                  <td data-label="Status">
                    <Badge cls={STATUS_BADGE[i.status].cls}>{STATUS_BADGE[i.status].label}</Badge>
                    <CancellationBadge invoice={i} />
                    {i.warning && <span title={i.warning}> ⚠</span>}
                  </td>
                  <td className="rf-col-num" data-label="Total">{formatVT(i.total_amount)}</td>
                  <td data-label="Created">{formatDate(i.created_at)}</td>
                  {/* A signed invoice can be cancelled and one TaxCore rejected for good deleted, never both; the rest gets no menu. */}
                  <td className="rf-col-num rf-cell-actions" onClick={(e) => e.stopPropagation()}>
                    {canCancel && i.can_cancel && (
                      <Menu label={`Actions for invoice ${invoiceName(i)}`} buttonClass="rf-btn rf-btn--ghost rf-icon-btn rf-btn--sm" trigger={<IconMore />}>
                        {(close) => (
                          <button type="button" className="rf-menu__item rf-menu__item--danger" role="menuitem" onClick={() => { close(); setCancelling(i) }}>
                            <IconBan />{cancelLabel(i)}
                          </button>
                        )}
                      </Menu>
                    )}
                    {canDelete && canDeleteInvoice(i) && (
                      <Menu label={`Actions for invoice ${invoiceName(i)}`} buttonClass="rf-btn rf-btn--ghost rf-icon-btn rf-btn--sm" trigger={<IconMore />}>
                        {(close) => (
                          <button type="button" className="rf-menu__item rf-menu__item--danger" role="menuitem" onClick={() => { close(); setDeleting(i) }}>
                            <IconTrash />Delete invoice
                          </button>
                        )}
                      </Menu>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pager page={q.data.meta.current_page} last={q.data.meta.last_page} total={q.data.meta.total} onPage={setPage} />
        </div>
      )}

      {open !== null && <InvoiceDetail key={open} companyId={companyId} id={open} onOpen={setOpen} onCancel={canCancel ? (i) => { setOpen(null); setCancelling(i) } : undefined} onClose={() => setOpen(null)} />}
      {reporting && <DailyReportModal companyId={companyId} onClose={() => setReporting(false)} />}
      {creating && <InvoiceFormModal companyId={companyId} onClose={() => setCreating(false)} />}
      {deleting && <DeleteInvoiceModal companyId={companyId} invoice={deleting} onClose={() => setDeleting(null)} onDeleted={onDone} />}
      {cancelling && <CancelInvoiceModal companyId={companyId} channel={channel} invoice={cancelling} onClose={() => setCancelling(null)} onCancelled={onDone} />}
    </div>
  )
}

const cancelLabel = (invoice: Invoice) => (cancellationState(invoice) === 'unfinished' ? 'Finish cancellation' : 'Cancel invoice')

/** Next to the status: a cancelled invoice stays fiscalized, because what was signed never changes. */
function CancellationBadge({ invoice }: { invoice: Invoice }) {
  const state = cancellationState(invoice)
  if (state === 'none') return null
  return <>{' '}{state === 'cancelled' ? <Badge cls="rf-badge--neutral">Cancelled</Badge> : <Badge cls="rf-badge--warning">Cancellation unfinished</Badge>}</>
}

function LinkedNumber({ invoice, onOpen }: { invoice: LinkedInvoice; onOpen: (id: string) => void }) {
  return <button type="button" className="rf-link rf-mono" onClick={() => onOpen(invoice.id)}>{invoice.invoice_number ?? 'View it'}</button>
}

function InvoiceDetail({
  companyId,
  id,
  onOpen,
  onCancel,
  onClose,
}: {
  companyId: number
  id: string
  onOpen: (id: string) => void
  /** Missing when the role may not cancel. Also here: a failed cancellation leads to its invoice through this window. */
  onCancel?: (invoice: Invoice) => void
  onClose: () => void
}) {
  const q = useInvoice(companyId, id)
  const pdf = useDownloadInvoicePdf(companyId)
  const i = q.data
  return (
    <Modal
      title={i ? (i.cancels ? invoiceName(i) : `Invoice ${invoiceName(i)}`) : 'Invoice'}
      onClose={onClose}
      foot={
        <>
          <button className="rf-btn rf-btn--secondary" onClick={onClose}>Close</button>
          {i?.can_cancel && onCancel && <button className="rf-btn rf-btn--danger-ghost" onClick={() => onCancel(i)}>{cancelLabel(i)}</button>}
          {i?.status === 'fiscalized' && (
            <button className="rf-btn rf-btn--primary" disabled={pdf.isPending} aria-busy={pdf.isPending} onClick={() => pdf.mutate(i)}>
              {pdf.isPending ? 'Preparing PDF…' : 'Download PDF'}
            </button>
          )}
        </>
      }
    >
      {pdf.isError && <ErrorAlert error={pdf.error} />}
      {q.isLoading && <Skeleton rows={3} />}
      {q.isError && <ErrorAlert error={q.error} />}
      {i && (
        <div className="stack" style={{ gap: 12 }}>
          <div className="row">
            <Badge cls={STATUS_BADGE[i.status].cls}>{STATUS_BADGE[i.status].label}</Badge>
            <CancellationBadge invoice={i} />
            <span className="rf-num">{formatVT(i.total_amount)}</span>
            <span className="rf-muted">· {i.attempts} attempt{i.attempts === 1 ? '' : 's'}</span>
          </div>
          {i.warning && <div className="rf-alert rf-alert--warning">{i.warning}</div>}
          {i.error && <div className="rf-alert rf-alert--danger">{i.error.message ?? 'TaxCore rejected the invoice.'}{i.error.retryable ? (i.cancels ? ' Open the invoice it cancels to try again.' : ' Resending the same data may work.') : ''}</div>}
          <dl className="rf-sm" style={{ margin: 0 }}>
            <dt className="rf-muted">TaxCore number</dt><dd className="rf-mono">{i.invoice_number ?? '—'}</dd>
            {i.cancels && <><dt className="rf-muted">Cancels</dt><dd><LinkedNumber invoice={i.cancels} onOpen={onOpen} /></dd></>}
            {i.cancelled_by && <><dt className="rf-muted">{cancellationState(i) === 'cancelled' ? 'Cancelled by' : 'Unfinished cancellation'}</dt><dd><LinkedNumber invoice={i.cancelled_by} onOpen={onOpen} /></dd></>}
            {i.source_number && <><dt className="rf-muted">{isFromXero(i) ? 'Number in Xero' : 'Own number'}</dt><dd className="rf-mono">{i.source_number}</dd></>}
            {i.buyer_tin && <><dt className="rf-muted">Buyer TIN</dt><dd className="rf-mono">{i.buyer_tin}</dd></>}
            {/* Other windows name an unresolved invoice by it. */}
            {isFromXero(i) && <><dt className="rf-muted">External ID</dt><dd className="rf-mono">{i.external_id}</dd></>}
            <dt className="rf-muted">Request ID</dt><dd className="rf-mono">{i.request_id ?? '—'}</dd>
            <dt className="rf-muted">Location</dt><dd>{i.certificate?.location ?? '—'}</dd>
            <dt className="rf-muted">Fiscalized</dt><dd>{formatDate(i.fiscalized_at)}</dd>
          </dl>
          {i.verification_url && <a className="rf-link" href={i.verification_url} target="_blank" rel="noreferrer">Open verification page</a>}
          {i.verification_qr && <img src={i.verification_qr} alt="Verification QR code" width={140} height={140} />}
          {i.journal && <pre className="journal">{i.journal}</pre>}
        </div>
      )}
    </Modal>
  )
}
