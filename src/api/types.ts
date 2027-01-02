// Shapes returned by nexo-bk (app/Http/Resources/*).

export interface NewToken {
  id: number
  token: string
  name: string
  abilities: string[]
  expires_at: string | null
}

/** How a company fiscalizes. Exclusive in nexo-bk, so a sale cannot be signed twice. */
export type Channel = 'taxcore' | 'xero'

export const CHANNELS: { value: Channel; label: string; help: string }[] = [
  { value: 'taxcore', label: 'TaxCore API', help: 'Invoices are sent to Reeforge (POST /invoices) and fiscalized right away.' },
  { value: 'xero', label: 'Xero', help: 'Invoices approved in the company’s Xero organisation are fiscalized automatically.' },
]

/** A role of the catalog (GET /roles). Requests send {id, key}; responses add name. */
export interface Role {
  id: number
  key: 'admin' | 'accountant'
  name: string
  description?: string
}

/** What the signed-in user can do in a company (CompanyPolicy::MATRIX in nexo-bk). */
export type Ability =
  | 'update'
  | 'changeChannel'
  | 'delete'
  | 'archive'
  | 'manageCertificates'
  | 'revokeCertificates'
  | 'fiscalize'
  | 'deleteInvoice'
  | 'cancelInvoice'
  | 'manageXero'
  | 'connectXero'
  | 'disconnectXero'
  | 'reconcileXero'
  | 'viewUsers'
  | 'manageUsers'
  | 'changeRoles'
  | 'viewAudit'

export interface Company {
  id: number
  business_name: string
  channel: Channel
  has_usable_certificate: boolean
  created_at: string
  /** When the Super Admin archived it; null if active. Archived = read-only, no fiscalizing, only the Super Admin sees it. */
  archived_at: string | null
  /** Your role here; null for the Super Admin, who is not a member. */
  role: Role | null
  abilities: Ability[]
}

/** The signed-in user (GET /auth/me). The Super Admin (Worth It) sees every company and is a member of none. */
export interface Me {
  id: number
  name: string
  email: string
  is_platform_admin: boolean
  companies: Array<{ id: number; business_name: string; channel: Channel; role: Role }>
  /** What the app shows about itself (VSMS accreditation). Missing until the API with it is deployed. */
  product?: { name: string; manufacturer: string; version: string }
}

/** A person of a company: pending until they accept the invitation, and only then with access. */
export interface CompanyUser {
  id: number
  name: string
  email: string
  role: Role
  password_set: boolean
  status: 'pending' | 'accepted'
}

/** A tax label TaxCore accepts for a company, as nexo-bk reads it from the V-SDC. */
export interface TaxRate {
  label: string
  category: string
  rate: number
}

export interface Certificate {
  id: number
  uid: string
  environment: string
  common_name: string
  organization: string | null
  vsdc_url: string
  valid_from: string
  valid_to: string
  revoked_at: string | null
  usable: boolean
}

export interface DeleteCertificateResult {
  message: string
  usable_certificates: number
  warning: string | null
}

export interface RevokeCertificateResult {
  data: Certificate
  usable_certificates: number
  /** external_id of the invoices tried with it that may still get signed: resending signs them with another certificate. */
  unresolved_invoices: string[]
  warning: string | null
}

export type InvoiceStatus = 'pending' | 'fiscalized' | 'failed'

/** The other half of a cancellation, as each of the two invoices names it. */
export interface LinkedInvoice {
  id: string
  invoice_number: string | null
  status: InvoiceStatus
}

export interface Invoice {
  id: string
  external_id: string
  /** Its number in Xero or in the client's system. */
  source_number: string | null
  /** Null without one, and in a cancellation. */
  buyer_tin: string | null
  company_id: number
  certificate_id: number | null
  certificate: { uid: string; location: string; environment: string } | null
  status: InvoiceStatus
  attempts: number
  request_id: string | null
  invoice_number: string | null
  sdc_date_time: string | null
  total_amount: number | null
  verification_url: string | null
  journal?: string | null
  verification_qr?: string | null
  error: { message?: string; retryable?: boolean; [k: string]: unknown } | null
  /** The invoice this one cancels. */
  cancels: LinkedInvoice | null
  /** Its cancellation, signed or not: only a fiscalized one cancels it. */
  cancelled_by: LinkedInvoice | null
  /** Whether to offer it. The API may still refuse (409), e.g. a sale with a refund. */
  can_cancel: boolean
  warning: string | null
  xero_synced_at: string | null
  fiscalized_at: string | null
  created_at: string
}

export interface XeroConnection {
  company_id: number
  tenant_id: string
  tenant_name: string | null
  tax_labels: Record<string, string>
  payment_type: string | null
  configured: boolean
  reconciled_at: string | null
  /** Day it was connected, in Vanuatu (YYYY-MM-DD): documents dated before it wait for a decision. */
  start_date: string
  connected_at: string
}

export interface XeroPending {
  xero_type: string
  xero_id: string
  number: string | null
  reason: string
  /** It may already be declared (dated before Xero was connected, or refund of a declared sale): it is not sent until a person decides. */
  needs_decision: boolean
  /** What can be chosen now: both; only already_declared (that refund, or a fiscalize not sent yet); or nothing. */
  decisions: XeroDecision[]
  last_attempt_at: string
  first_seen_at: string
}

export type XeroDecision = 'already_declared' | 'fiscalize'

export interface Paginated<T> {
  data: T[]
  meta: { current_page: number; last_page: number; total: number; per_page: number }
}

/** TaxCore payment types: the invoice form and the Xero setting for unpaid invoices share them. */
export const PAYMENT_TYPES = ['Other', 'Cash', 'Card', 'Check', 'WireTransfer', 'Voucher', 'MobileMoney'] as const
export const XERO_PAYMENT_TYPES = PAYMENT_TYPES

/** What was fiscalized in one day (GET /companies/{company}/invoices/daily-report). */
export interface DailyReport {
  /** YYYY-MM-DD, by TaxCore's date in Vanuatu. */
  date: string
  generated_at: string
  /** The day is not over in Vanuatu. */
  in_progress: boolean
  /** Always the five types; total is null for those that move no money. */
  invoices: Array<{ invoice_type: string; sale: DailyReportSide; refund: DailyReportSide }>
  /** Normal and Advance only, like payments. */
  totals: { sales: number; refunds: number; net: number }
  payments: Array<{ payment_type: string; received: number; returned: number; net: number }>
  /** The part of the totals that cancels another invoice. */
  cancellations: { count: number; sales: number; refunds: number }
  /** Received that day but not fiscalized. */
  not_included: { pending: number; failed: number; xero_held: number }
}
export interface DailyReportSide { count: number; total: number | null }

/** One audit record (GET /companies/{company}/audit, GET /audit). */
export interface AuditEntry {
  id: number
  occurred_at: string
  /** support = a Worth It operator, as a company Admin sees it (no email or IP). */
  actor: { type: 'user' | 'system' | 'console' | 'anonymous' | 'support'; id: number | null; name: string | null }
  company: { id: number; name: string } | null
  action: string
  subject: { type: string; id: string } | null
  details: Record<string, unknown>
  ip: string | null
}

export interface AuditFilters {
  action?: string
  from?: string
  to?: string
  company_id?: number
}
