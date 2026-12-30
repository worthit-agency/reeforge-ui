import { FIRST_DAY } from './dailyReport'

/** What the invoice list is narrowed to, besides its status. Days are YYYY-MM-DD in Vanuatu, both included; '' is no limit. */
export interface InvoiceFilters {
  search: string
  from: string
  to: string
}

export const NO_FILTERS: InvoiceFilters = { search: '', from: '', to: '' }

export const isFiltered = ({ search, from, to }: InvoiceFilters) => !!(search.trim() || from || to)

/** Why those days cannot be searched (a year half typed as 0002 counts as before 2020), or null. */
export function rangeError({ from, to }: Pick<InvoiceFilters, 'from' | 'to'>): string | null {
  if ((from && from < FIRST_DAY) || (to && to < FIRST_DAY)) return 'Choose days from 2020 on.'
  return from && to && to < from ? '“To” is before “From”.' : null
}

/** Query string of the list and of its counters. */
export function invoiceQuery(filters: InvoiceFilters, status: string, page: { page?: number; per_page: number }): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries({ ...page, status, ...filters, search: filters.search.trim() })) {
    if (value !== '' && value !== undefined) params.set(key, String(value))
  }
  return params.toString()
}

/** "1 invoice matches", so a narrowed list never looks like all of them. */
export const matchText = (total: number) => (total === 1 ? '1 invoice matches' : `${total} invoices match`)
