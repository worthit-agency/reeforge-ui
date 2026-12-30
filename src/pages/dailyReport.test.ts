import { describe, expect, it } from 'vitest'
import type { DailyReport } from '../api/types'
import { isEmptyDay, isReportDay, notIncluded, paymentLabel, reportAmount, vanuatuTime } from './dailyReport'
import { vanuatuDay } from './invoices'

describe('isReportDay', () => {
  it('takes a whole day up to today', () => {
    expect(isReportDay('2026-12-31', '2026-12-31')).toBe(true)
    expect(isReportDay('2027-01-01', '2026-12-31')).toBe(false)
  })
  it('refuses an empty or half-typed date', () => {
    expect(isReportDay('', '2026-12-31')).toBe(false)
    expect(isReportDay('0002-12-30', '2026-12-31')).toBe(false)
    expect(isReportDay('2019-12-31', '2026-12-31')).toBe(false)
  })
})

describe('the day in Vanuatu', () => {
  it('does not depend on the browser', () => {
    expect(vanuatuDay(new Date('2026-12-30T12:59:59Z'))).toBe('2026-12-30')
    expect(vanuatuDay(new Date('2026-12-30T13:00:00Z'))).toBe('2026-12-31')
    expect(vanuatuTime('2026-12-30T13:05:00Z')).toBe('00:05')
  })
})

describe('reportAmount', () => {
  it('shows whole vatu like the rest of the app', () => {
    expect(reportAmount(48300)).toBe('VT 48 300')
    expect(reportAmount(0)).toBe('VT 0')
    expect(reportAmount(-21500)).toBe('VT -21 500')
    expect(reportAmount(null)).toBe('—')
  })
  it('keeps the decimals when there are any', () => {
    expect(reportAmount(1374.5)).toBe('VT 1 374.50')
    expect(reportAmount(-0.1)).toBe('VT -0.10')
  })
})

describe('notIncluded', () => {
  it('names only what is missing', () => {
    expect(notIncluded({ pending: 0, failed: 0, xero_held: 0 })).toBeNull()
    expect(notIncluded({ pending: 0, failed: 1, xero_held: 0 })).toBe('1 failed')
    expect(notIncluded({ pending: 2, failed: 1, xero_held: 3 })).toBe('2 pending, 1 failed and 3 held from Xero')
  })
})

it('knows a day without invoices, whatever their type', () => {
  const day = (count: number) => ({ invoices: [{ invoice_type: 'Copy', sale: { count, total: null }, refund: { count: 0, total: null } }] }) as unknown as DailyReport
  expect(isEmptyDay(day(0))).toBe(true)
  expect(isEmptyDay(day(1))).toBe(false)
})

it('writes the payment types in words', () => {
  expect(paymentLabel('WireTransfer')).toBe('Wire transfer')
  expect(paymentLabel('Cash')).toBe('Cash')
})
