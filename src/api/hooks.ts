import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, apiFile, ApiError } from './client'
import type {
  DailyReport,
  Certificate,
  Channel,
  AuditEntry,
  AuditFilters,
  Company,
  CompanyUser,
  Me,
  Role,
  TaxRate,
  DeleteCertificateResult,
  RevokeCertificateResult,
  Invoice,
  NewToken,
  Paginated,
  XeroConnection,
  XeroDecision,
  XeroPending,
} from './types'
import { invoiceQuery, NO_FILTERS, type InvoiceFilters } from '../pages/invoiceFilters'

// ---- Auth
export const login = (email: string, password: string) =>
  api<{ data: NewToken }>('/auth/login', { method: 'POST', body: { email, password }, auth: false })

export const logout = () => api('/auth/token', { method: 'DELETE' })

/** The signed-in user and their companies with the role in each. */
export const useMe = (enabled = true) =>
  useQuery({ queryKey: ['me'], queryFn: () => api<{ data: Me }>('/auth/me').then((r) => r.data), enabled, staleTime: 60_000 })

/** Asks for a link to set a new password; answers the same whether the email has an account or not. */
export const forgotPassword = (email: string) =>
  api<{ message: string }>('/auth/password/forgot', { method: 'POST', body: { email }, auth: false })

/** An existing account joins a company it was invited to (token from the email). */
export const joinCompany = (companyId: number, token: string) =>
  api<{ data: { id: number; business_name: string; role: Role } }>(`/invitations/${companyId}/accept`, { method: 'POST', body: { token } })

// ---- Audit (G-06)
const auditQuery = (page: number, f: AuditFilters) =>
  new URLSearchParams(Object.entries({ page, ...f }).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString()

/** The activity of a company (Super Admin and company Admin). */
export const useCompanyAudit = (companyId: number, page: number, filters: AuditFilters, enabled = true) =>
  useQuery({ queryKey: ['audit', companyId, page, filters], queryFn: () => api<Paginated<AuditEntry>>(`/companies/${companyId}/audit?${auditQuery(page, filters)}`), enabled })

/** Everything, including logins (Super Admin only). */
export const useAudit = (page: number, filters: AuditFilters, enabled = true) =>
  useQuery({ queryKey: ['audit', 'all', page, filters], queryFn: () => api<Paginated<AuditEntry>>(`/audit?${auditQuery(page, filters)}`), enabled })

// ---- Roles and users of a company
export const useRoles = () =>
  useQuery({ queryKey: ['roles'], queryFn: () => api<{ data: Role[] }>('/roles').then((r) => r.data), staleTime: Infinity })

export const useCompanyUsers = (companyId: number, enabled = true) =>
  useQuery({ queryKey: ['company-users', companyId], queryFn: () => api<{ data: CompanyUser[] }>(`/companies/${companyId}/users`).then((r) => r.data), enabled })

export function useInviteUser(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ email, name, role }: { email: string; name: string; role: Pick<Role, 'id' | 'key'> }) =>
      api<{ data: CompanyUser }>(`/companies/${companyId}/users`, { method: 'POST', body: { email, name, role: { id: role.id, key: role.key } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['company-users', companyId] }),
  })
}

export function useChangeRole(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: Pick<Role, 'id' | 'key'> }) =>
      api<{ data: CompanyUser }>(`/companies/${companyId}/users/${userId}`, { method: 'PATCH', body: { role: { id: role.id, key: role.key } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['company-users', companyId] }),
  })
}

export function useRemoveUser(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (userId: number) => api(`/companies/${companyId}/users/${userId}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['company-users', companyId] }),
  })
}

// ---- Companies
export const useCompanies = (page = 1) =>
  useQuery({ queryKey: ['companies', page], queryFn: () => api<Paginated<Company>>(`/companies?page=${page}`) })

export const useCompany = (id: number) =>
  useQuery({ queryKey: ['company', id], queryFn: () => api<{ data: Company }>(`/companies/${id}`).then((r) => r.data) })

export function useSaveCompany(id?: number) {
  const qc = useQueryClient()
  return useMutation({
    // The channel is chosen once, when the company is created; renaming sends only the name.
    mutationFn: ({ business_name, channel }: { business_name: string; channel?: Channel }) =>
      id
        ? api<{ data: Company }>(`/companies/${id}`, { method: 'PATCH', body: { business_name } })
        : api<{ data: Company }>('/companies', { method: 'POST', body: { business_name, channel } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company'] })
    },
  })
}

export function useChangeChannel(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (channel: Channel) => api<{ data: Company }>(`/companies/${id}`, { method: 'PATCH', body: { channel } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company', id] })
      qc.invalidateQueries({ queryKey: ['xero', id] })
      qc.invalidateQueries({ queryKey: ['xero-pending', id] })
    },
  })
}

export function useDeleteCompany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api(`/companies/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['companies'] }),
  })
}

/** Archive (true) or reactivate (false) a company; Super Admin only (G-07). Archiving also disconnects Xero. */
export function useArchiveCompany(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (archive: boolean) => api<{ data: Company }>(`/companies/${id}/${archive ? 'archive' : 'unarchive'}`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company', id] })
      qc.invalidateQueries({ queryKey: ['xero', id] })
    },
  })
}

// ---- Certificates
export const useCertificates = (companyId: number) =>
  useQuery({
    queryKey: ['certificates', companyId],
    queryFn: () => api<{ data: Certificate[] }>(`/companies/${companyId}/certificates`).then((r) => r.data),
  })

/** The tax labels TaxCore accepts for the company; nexo-bk keeps them for 10 minutes, so this is cheap to ask on every open. */
export const useTaxRates = (companyId: number) =>
  useQuery({
    queryKey: ['tax-rates', companyId],
    retry: false,
    staleTime: 10 * 60_000,
    queryFn: () => api<{ data: TaxRate[] }>(`/companies/${companyId}/tax-rates`).then((r) => r.data),
  })

export function useUploadCertificate(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (form: FormData) =>
      api<{ data: Certificate }>(`/companies/${companyId}/certificates`, { method: 'POST', form }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['certificates', companyId] })
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company', companyId] })
    },
  })
}

/** nexo-bk only deletes a certificate that never signed an invoice (409 otherwise). */
export function useDeleteCertificate(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (certificateId: number) =>
      api<DeleteCertificateResult>(`/companies/${companyId}/certificates/${certificateId}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['certificates', companyId] })
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company', companyId] })
    },
  })
}

// ---- Invoices
async function downloadFile(path: string, name: string) {
  const url = URL.createObjectURL(await apiFile(path))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // Later: some browsers start reading the file only after this handler returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Downloads the fiscal PDF of a fiscalized invoice: the document given to the customer. */
export const useDownloadInvoicePdf = (companyId: number) =>
  useMutation({
    mutationFn: (invoice: Pick<Invoice, 'id' | 'invoice_number'>) =>
      downloadFile(`/companies/${companyId}/invoices/${invoice.id}/pdf`, `${invoice.invoice_number ?? invoice.id}.pdf`),
  })

/**
 * What was fiscalized in one day. Never from the cache: more invoices may have come since. `today` is in
 * the key so a report left open is read again when the day ends.
 */
export const useDailyReport = (companyId: number, date: string, today: string, enabled: boolean) =>
  useQuery({
    queryKey: ['daily-report', companyId, date, today],
    queryFn: () => api<{ data: DailyReport }>(`/companies/${companyId}/invoices/daily-report?date=${date}`).then((r) => r.data),
    enabled,
    staleTime: 0,
    gcTime: 0,
  })

export function useDownloadDailyReport(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (date: string) => downloadFile(`/companies/${companyId}/invoices/daily-report/pdf?date=${date}`, `daily-report-${date}.pdf`),
    // The PDF is calculated again: the screen must not stay with older figures.
    onSuccess: (_, date) => qc.invalidateQueries({ queryKey: ['daily-report', companyId, date] }),
  })
}

export const useInvoices = (companyId: number, page: number, status: string, filters: InvoiceFilters = NO_FILTERS, enabled = true) =>
  useQuery({
    queryKey: ['invoices', companyId, page, status, filters],
    queryFn: () => api<Paginated<Invoice>>(`/companies/${companyId}/invoices?${invoiceQuery(filters, status, { page, per_page: 20 })}`),
    enabled,
  })

/** Totals per status for the filter counters: one single-row request each, read from meta.total. */
export const INVOICE_COUNT_STATUSES = ['', 'fiscalized', 'pending', 'failed'] as const

export const useInvoiceCounts = (companyId: number, filters: InvoiceFilters, enabled = true) =>
  useQueries({
    queries: INVOICE_COUNT_STATUSES.map((status) => ({
      queryKey: ['invoices', companyId, 'count', status, filters],
      queryFn: () =>
        api<Paginated<Invoice>>(`/companies/${companyId}/invoices?${invoiceQuery(filters, status, { per_page: 1 })}`).then((r) => r.meta.total),
      enabled,
    })),
    combine: (results) =>
      Object.fromEntries(INVOICE_COUNT_STATUSES.map((s, i) => [s, results[i].data])) as Record<
        (typeof INVOICE_COUNT_STATUSES)[number],
        number | undefined
      >,
  })

/** Final (G-20): the company Admin or the Super Admin. 409 if it was already revoked, so the list is refreshed on failure too. */
export function useRevokeCertificate(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ certificateId, reason }: { certificateId: number; reason: string }) =>
      api<RevokeCertificateResult>(`/companies/${companyId}/certificates/${certificateId}/revoke`, { method: 'POST', body: { reason: reason.trim() || null } }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['certificates', companyId] })
      qc.invalidateQueries({ queryKey: ['companies'] })
      qc.invalidateQueries({ queryKey: ['company', companyId] })
      qc.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

/** nexo-bk only deletes an invoice TaxCore rejected for good: it was never signed (409 otherwise). */
export function useDeleteInvoice(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (invoiceId: string) => api(`/companies/${companyId}/invoices/${invoiceId}`, { method: 'DELETE' }),
    // The list and the status counters share the ['invoices', companyId] prefix. The details too:
    // the invoice a deleted cancellation was for still links to it.
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices', companyId] })
      qc.invalidateQueries({ queryKey: ['invoice', companyId] })
    },
  })
}

/**
 * Signs the opposite operation (A4). Repeating it never signs twice. The lists are refreshed on
 * failure too: an unfinished cancellation is saved and must show on its invoice.
 */
export function useCancelInvoice(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (invoiceId: string) =>
      api<{ data: Invoice }>(`/companies/${companyId}/invoices/${invoiceId}/cancel`, { method: 'POST', body: { confirm_not_paid: true } }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['invoices', companyId] })
      qc.invalidateQueries({ queryKey: ['invoice', companyId] })
      qc.invalidateQueries({ queryKey: ['audit'] })
    },
  })
}

export const useInvoice = (companyId: number, id: string | null) =>
  useQuery({
    queryKey: ['invoice', companyId, id],
    enabled: id !== null,
    queryFn: () => api<{ data: Invoice }>(`/companies/${companyId}/invoices/${id}`).then((r) => r.data),
  })

export function useCreateInvoice(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: unknown) =>
      api<{ data: Invoice }>(`/companies/${companyId}/invoices`, { method: 'POST', body }),
    // Also after a failure: a rejected invoice is saved as Failed and must show up in the list.
    onSettled: () => qc.invalidateQueries({ queryKey: ['invoices', companyId] }),
  })
}

// ---- Xero
export const useXero = (companyId: number) =>
  useQuery({
    queryKey: ['xero', companyId],
    retry: false,
    queryFn: async () => {
      try {
        return (await api<{ data: XeroConnection }>(`/companies/${companyId}/xero`)).data
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null // not connected yet
        throw e
      }
    },
  })

export const useXeroPending = (companyId: number, enabled: boolean) =>
  useQuery({
    queryKey: ['xero-pending', companyId],
    enabled,
    retry: false,
    // They leave the list in the background, once TaxCore signs them.
    refetchInterval: (q) => (q.state.data?.length ? 30_000 : false),
    queryFn: async () => {
      try {
        return (await api<{ data: XeroPending[] }>(`/companies/${companyId}/xero/pending`)).data
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return [] // no Xero connection: nothing can be waiting
        throw e
      }
    },
  })

export const useXeroLink = (companyId: number) =>
  useMutation({
    mutationFn: () => api<{ url: string; expires_at?: string }>(`/companies/${companyId}/xero/connect-link`, { method: 'POST' }),
  })

export function useXeroSettings(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { tax_labels: Record<string, string>; payment_type: string }) =>
      api(`/companies/${companyId}/xero/settings`, { method: 'PUT', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['xero', companyId] }),
  })
}

/** "Sync now" (G-19): looks in Xero for documents not fiscalized yet; they are fiscalized in the background. */
export function useXeroSync(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api<{ data: { queued: number } }>(`/companies/${companyId}/xero/sync`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['xero', companyId] }) // last reconciled
      qc.invalidateQueries({ queryKey: ['xero-pending', companyId] })
    },
  })
}

/** Decides about a waiting document (XeroPending.decisions). The API refuses (409) what can no longer be chosen. */
export function useXeroDecision(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ xeroId, decision }: { xeroId: string; decision: XeroDecision }) =>
      api(`/companies/${companyId}/xero/pending/${encodeURIComponent(xeroId)}/decision`, { method: 'POST', body: { decision } }),
    // Also after a failure: someone else may have decided, or the answer was lost.
    onSettled: () => qc.invalidateQueries({ queryKey: ['xero-pending', companyId] }),
  })
}

export function useXeroDisconnect(companyId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api(`/companies/${companyId}/xero`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['xero', companyId] })
      qc.invalidateQueries({ queryKey: ['xero-pending', companyId] })
    },
  })
}
