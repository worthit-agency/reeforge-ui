import type { DailyReport } from '../api/types'
import { formatVT } from '../format'

/** The API takes no earlier day: there was no fiscal invoice before. */
export const FIRST_DAY = '2020-01-01'

/** A whole date, not one half typed (year 0002) nor in the future of Vanuatu. */
export const isReportDay = (date: string, today: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= FIRST_DAY && date <= today

/** Like every amount, but with its decimals if it has any: rounded figures would not add up. */
export function reportAmount(amount: number | null): string {
  if (amount === null || Number.isInteger(amount)) return formatVT(amount)
  const [whole, decimals] = Math.abs(amount).toFixed(2).split('.')
  return `VT ${amount < 0 ? '-' : ''}${formatVT(Number(whole)).slice(3)}.${decimals}`
}

const PAYMENT_LABELS: Record<string, string> = { WireTransfer: 'Wire transfer', MobileMoney: 'Mobile money' }
export const paymentLabel = (type: string) => PAYMENT_LABELS[type] ?? type

/** "1 pending and 2 held from Xero", or null when everything of the day is in the report. */
export function notIncluded({ pending, failed, xero_held }: DailyReport['not_included']): string | null {
  const parts = [pending && `${pending} pending`, failed && `${failed} failed`, xero_held && `${xero_held} held from Xero`].filter(Boolean)
  if (parts.length === 0) return null
  return parts.length === 1 ? String(parts[0]) : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}

export const isEmptyDay = (report: DailyReport) => report.invoices.every((r) => r.sale.count + r.refund.count === 0)

/** "14:30" in Vanuatu, wherever the browser is. */
export const vanuatuTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Pacific/Efate', hour: '2-digit', minute: '2-digit' })
