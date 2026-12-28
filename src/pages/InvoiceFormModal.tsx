import { useMemo, useState, type FormEvent } from 'react'
import { errorMessage } from '../api/client'
import { useCreateInvoice, useInvoices, useMe, useTaxRates } from '../api/hooks'
import { asSentence, taxCoreRejection } from '../api/taxcore'
import { PAYMENT_TYPES } from '../api/types'
import { IconTrash } from '../components/icons'
import { useSlow } from '../useSlow'
import { Field, Modal } from '../components/ui'
import {
  INVOICE_TYPES,
  TRANSACTION_TYPES,
  buildInvoice,
  canAddLine,
  defaultTaxLabel,
  emptyForm,
  emptyLine,
  formFromJson,
  invoiceProblems,
  itemsTotal,
  lineTotal,
  needsReference,
  paymentsTotal,
  syncPayment,
  taxRateText,
  toJsonText,
  withKind,
  withTaxLabels,
  type InvoiceFormState,
  type LineForm,
  type PaymentForm,
} from './invoiceForm'

const money = (n: number) => n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const SHOWN_PROBLEMS = 3

const referenceHelp = (form: InvoiceFormState): string => {
  if (form.invoiceType === 'Copy') return 'The TaxCore number of the invoice being copied.'
  if (form.transactionType === 'Refund') return 'The TaxCore number of the invoice being refunded.'
  return 'If this sale follows an advance or a proforma, the TaxCore number of that invoice.'
}

/** TaxCore's sandbox sometimes takes 15 s or more; after this the modal says so instead of looking stuck. */
const SLOW_AFTER_MS = 8000

/**
 * Creates and fiscalizes an invoice for the company: items, payments and the sale or refund.
 * The JSON mode is the advanced way in: it sends exactly what is typed, including fields the form has no input for.
 */
export function InvoiceFormModal({ companyId, onClose }: { companyId: number; onClose: () => void }) {
  const create = useCreateInvoice(companyId)
  const slow = useSlow(create.isPending, SLOW_AFTER_MS)
  const rates = useTaxRates(companyId)
  const cashier = useMe().data?.name
  // The labels TaxCore offers this company; without them (still loading, or TaxCore did not answer) the label is typed.
  const offered = rates.data && rates.data.length > 0 ? rates.data : null
  const labels = offered ? offered.map((r) => r.label) : null
  const [draft, setForm] = useState<InvoiceFormState>(() => emptyForm())
  // What the user typed, with any line on a label TaxCore does not offer moved to the default one.
  const form = useMemo(() => withTaxLabels(draft, offered ? offered.map((r) => r.label) : null), [draft, offered])
  const [mode, setMode] = useState<'form' | 'json'>('form')
  const [jsonText, setJsonText] = useState('')
  const [dropped, setDropped] = useState<string[]>([])
  const [jsonError, setJsonError] = useState('')
  const problems = invoiceProblems(form)

  function showJson() {
    setJsonText(toJsonText(form))
    setJsonError('')
    setDropped([])
    create.reset()
    setMode('json')
  }

  function showForm() {
    const back = formFromJson(jsonText)
    if (!back) {
      setJsonError('This is not an invoice: it must be valid JSON with an "invoice" object.')
      return
    }
    setForm(back.form)
    setDropped(back.dropped)
    setJsonError('')
    create.reset()
    setMode('form')
  }

  const jsonBody = (): unknown => {
    try {
      return JSON.parse(jsonText)
    } catch {
      return undefined
    }
  }

  const set = (patch: Partial<InvoiceFormState>) => setForm((f) => ({ ...f, ...patch }))
  const setKind = (kind: Parameters<typeof withKind>[1]) => setForm((f) => withKind(f, kind))
  const setLine = (i: number, patch: Partial<LineForm>) =>
    setForm((f) => syncPayment({ ...f, lines: f.lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) }))
  const addLine = () => setForm((f) => (canAddLine(f) ? syncPayment({ ...f, lines: [...f.lines, emptyLine(defaultTaxLabel(labels))] }) : f))
  const removeLine = (i: number) => setForm((f) => (f.lines.length > 1 ? syncPayment({ ...f, lines: f.lines.filter((_, k) => k !== i) }) : f))
  const setPayment = (i: number, patch: Partial<PaymentForm>) =>
    setForm((f) => ({ ...f, paymentTouched: true, payments: f.payments.map((p, k) => (k === i ? { ...p, ...patch } : p)) }))
  const addPayment = () =>
    setForm((f) => {
      const rest = Math.max(0, Math.round((itemsTotal(f) - paymentsTotal(f)) * 100) / 100)
      return { ...f, paymentTouched: true, payments: [...f.payments, { paymentType: 'Card', amount: rest > 0 ? String(rest) : '' }] }
    })
  const removePayment = (i: number) =>
    setForm((f) => (f.payments.length > 1 ? syncPayment({ ...f, paymentTouched: f.payments.length - 1 > 1, payments: f.payments.filter((_, k) => k !== i) }) : f))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (mode === 'json') {
      const body = jsonBody()
      if (body === undefined) return setJsonError('This is not valid JSON.')
      return create.mutate(body, { onSuccess: onClose })
    }
    if (problems.length > 0) return
    create.mutate(buildInvoice(form), { onSuccess: onClose })
  }

  return (
    <Modal
      title="Fiscalize invoice"
      wide
      locked={create.isPending}
      onClose={onClose}
      foot={
        <>
          <button type="button" className="rf-btn rf-btn--secondary" disabled={create.isPending} onClick={onClose}>Cancel</button>
          <button
            type="submit"
            form="invoice-form"
            className="rf-btn rf-btn--primary"
            disabled={create.isPending || (mode === 'form' ? problems.length > 0 : !jsonText.trim())}
            aria-busy={create.isPending}
          >
            {create.isPending ? 'Sending to TaxCore…' : 'Fiscalize invoice'}
          </button>
        </>
      }
    >
      <form id="invoice-form" className="form" style={{ maxWidth: 'none' }} onSubmit={submit} noValidate>
        <p className="rf-muted rf-sm" style={{ margin: 0 }}>
          Sends a real invoice to TaxCore for this company. Resending the same external ID with the same data returns the saved invoice.
        </p>

        <div className="rf-segmented" role="group" aria-label="Invoice input">
          <button type="button" aria-pressed={mode === 'form'} onClick={() => (mode === 'json' ? showForm() : undefined)}>Form</button>
          <button type="button" aria-pressed={mode === 'json'} onClick={() => (mode === 'form' ? showJson() : undefined)}>JSON</button>
        </div>

        {mode === 'json' ? (
          <>
            <Field label="Invoice JSON" error={jsonError || undefined} help="Sent as typed: external_id plus the TaxCore invoice. Use it for fields the form has no input for.">
              <textarea className="rf-textarea rf-input--mono" rows={16} value={jsonText} onChange={(e) => { setJsonText(e.target.value); setJsonError('') }} spellCheck={false} aria-invalid={!!jsonError} />
            </Field>
            {create.isError && <CreateFailure error={create.error} />}
          </>
        ) : (
          <>
            {dropped.length > 0 && (
              <div className="rf-alert rf-alert--warning" role="status">
                <div>The form has no input for these fields, so they will not be sent: <span className="rf-mono">{dropped.join(', ')}</span>. Use the JSON mode to send them.</div>
              </div>
            )}

            <div className="inv-top">
              <Field label="External ID">
                <input className="rf-input rf-input--mono" value={form.externalId} onChange={(e) => set({ externalId: e.target.value })} />
              </Field>
              <Field label="Invoice type">
                <select className="rf-select" value={form.invoiceType} onChange={(e) => setKind({ invoiceType: e.target.value as InvoiceFormState['invoiceType'] })}>
                  {INVOICE_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Transaction">
                <select className="rf-select" value={form.transactionType} onChange={(e) => setKind({ transactionType: e.target.value as InvoiceFormState['transactionType'] })}>
                  {TRANSACTION_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Field>
            </div>

            <OriginalReference
              companyId={companyId}
              required={needsReference(form)}
              help={referenceHelp(form)}
              value={form.referentDocumentNumber}
              onChange={(referentDocumentNumber) => set({ referentDocumentNumber })}
            />

            <fieldset className="inv-section">
              <legend className="rf-label">Items</legend>
              <div className="inv-grid inv-head" aria-hidden="true">
                <span>Item</span><span>Qty</span><span>Unit price</span><span>Tax</span><span className="inv-num">Total</span><span />
              </div>
              {form.lines.map((l, i) => (
                <div className="inv-grid" key={i}>
                  <input className="rf-input" aria-label={`Line ${i + 1} item name`} placeholder="Item name" value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} />
                  <input className="rf-input" aria-label={`Line ${i + 1} quantity`} inputMode="decimal" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
                  <input className="rf-input" aria-label={`Line ${i + 1} unit price`} inputMode="decimal" placeholder="0" value={l.unitPrice} onChange={(e) => setLine(i, { unitPrice: e.target.value })} />
                  {offered ? (
                    <select
                      className="rf-select"
                      aria-label={`Line ${i + 1} tax label`}
                      title={offered.find((r) => r.label === l.label)?.category}
                      value={l.label}
                      onChange={(e) => setLine(i, { label: e.target.value })}
                    >
                      {offered.map((r) => <option key={r.label} value={r.label} title={r.category}>{taxRateText(r)}</option>)}
                    </select>
                  ) : (
                    <input className="rf-input rf-input--mono" aria-label={`Line ${i + 1} tax label`} maxLength={2} disabled={rates.isLoading} value={l.label} onChange={(e) => setLine(i, { label: e.target.value.toUpperCase() })} />
                  )}
                  <span className="inv-num inv-total" aria-label={`Line ${i + 1} total`}>{money(lineTotal(l))}</span>
                  <button type="button" className="rf-btn rf-btn--ghost rf-icon-btn rf-btn--sm" aria-label={`Remove line ${i + 1}`} disabled={form.lines.length === 1} onClick={() => removeLine(i)}>
                    <IconTrash />
                  </button>
                </div>
              ))}
              <div className="row">
            <button type="button" className="rf-btn rf-btn--secondary rf-btn--sm" disabled={!canAddLine(form)} aria-describedby="add-line-hint" onClick={addLine}>Add line</button>
            {!canAddLine(form) && (
              <span id="add-line-hint" className="rf-help">Complete the line above first: item name, quantity above 0 and a unit price (0 or more).</span>
            )}
          </div>
              {rates.isError && (
                <div className="rf-alert rf-alert--warning" role="status">
                  <div>
                    The tax labels could not be loaded from TaxCore, so each label is typed.{' '}
                    <button type="button" className="rf-link" onClick={() => rates.refetch()}>Try again</button>
                  </div>
                </div>
              )}
            </fieldset>

            <fieldset className="inv-section">
              <legend className="rf-label">Payments</legend>
              {form.payments.map((p, i) => (
                <div className="inv-grid inv-grid--payments" key={i}>
                  <select className="rf-select" aria-label={`Payment ${i + 1} type`} value={p.paymentType} onChange={(e) => setPayment(i, { paymentType: e.target.value })}>
                    {PAYMENT_TYPES.map((t) => <option key={t}>{t}</option>)}
                  </select>
                  <input className="rf-input" aria-label={`Payment ${i + 1} amount`} inputMode="decimal" placeholder="0" value={p.amount} onChange={(e) => setPayment(i, { amount: e.target.value })} />
                  <button type="button" className="rf-btn rf-btn--ghost rf-icon-btn rf-btn--sm" aria-label={`Remove payment ${i + 1}`} disabled={form.payments.length === 1} onClick={() => removePayment(i)}>
                    <IconTrash />
                  </button>
                </div>
              ))}
              <div><button type="button" className="rf-btn rf-btn--secondary rf-btn--sm" onClick={addPayment}>Add payment</button></div>
            </fieldset>

            <details>
              <summary className="rf-sm rf-muted" style={{ cursor: 'pointer' }}>More details (optional)</summary>
              <div className="inv-top" style={{ marginTop: 8 }}>
                <Field label="Buyer ID">
                  <input className="rf-input" value={form.buyerId} onChange={(e) => set({ buyerId: e.target.value })} />
                </Field>
              </div>
            </details>

            {cashier && (
              <p className="rf-help" style={{ margin: 0 }}>Cashier on the invoice: <strong>{cashier}</strong></p>
            )}

            <div className="inv-totals" role="status">
              <span>Items <strong>{money(itemsTotal(form))}</strong></span>
              <span>Payments <strong>{money(paymentsTotal(form))}</strong></span>
            </div>

            {problems.length > 0 && (
              <ul className="rf-sm rf-muted inv-problems" aria-label="To send this invoice">
                {problems.slice(0, SHOWN_PROBLEMS).map((p) => <li key={p}>{p}</li>)}
                {problems.length > SHOWN_PROBLEMS && <li>…and {problems.length - SHOWN_PROBLEMS} more.</li>}
              </ul>
            )}

            {create.isError && <CreateFailure error={create.error} />}
          </>
        )}

        {slow && (
          <div className="rf-alert rf-alert--info" role="status">
            <div><strong>TaxCore is taking longer than usual.</strong> Do not close this window or send the invoice again yet: it may still finish. If it fails, you will be told whether it is safe to retry.</div>
          </div>
        )}
      </form>
    </Modal>
  )
}

/** The invoice a refund, a copy or a follow-up sale refers to: any number can be typed; the fiscalized ones are suggested. */
function OriginalReference({
  companyId,
  required,
  help,
  value,
  onChange,
}: {
  companyId: number
  required: boolean
  help: string
  value: string
  onChange: (v: string) => void
}) {
  const fiscalized = useInvoices(companyId, 1, 'fiscalized')
  const numbers = (fiscalized.data?.data ?? []).map((i) => i.invoice_number).filter((n): n is string => !!n)
  return (
    <Field label={required ? 'Original invoice number' : 'Original invoice number (optional)'} help={help}>
      <input className="rf-input rf-input--mono" list="original-invoices" aria-required={required} value={value} onChange={(e) => onChange(e.target.value)} />
      <datalist id="original-invoices">{numbers.map((n) => <option key={n} value={n} />)}</datalist>
    </Field>
  )
}

/** Says why the invoice was not signed and what to do next. */
function CreateFailure({ error }: { error: unknown }) {
  const rejection = taxCoreRejection(error)

  if (!rejection) {
    return <div className="rf-alert rf-alert--danger" role="alert"><div>{errorMessage(error)}</div></div>
  }

  if (rejection.retryable) {
    return (
      <div className="rf-alert rf-alert--warning" role="alert">
        <div>
          <strong>TaxCore did not answer.</strong> {asSentence(rejection.message)} It may have been signed, so send the same data again to retry; do not change it.
        </div>
      </div>
    )
  }

  if (rejection.notSent) {
    return (
      <div className="rf-alert rf-alert--danger" role="alert">
        <div>
          <strong>This invoice was not sent to TaxCore.</strong> {asSentence(rejection.message)} Nothing was signed. Your data is fine: once this is solved, send it again.
        </div>
      </div>
    )
  }

  return (
    <div className="rf-alert rf-alert--danger" role="alert">
      <div>
        <strong>TaxCore rejected this invoice.</strong> {asSentence(rejection.message)} Nothing was signed. Fix the data and send it again, or delete it from the Failed list.
      </div>
    </div>
  )
}
