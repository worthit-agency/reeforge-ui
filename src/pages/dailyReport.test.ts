import { describe, expect, it } from 'vitest'
import type { DailyReport } from '../api/types'
import { dayError, dayName, isEmptyDay, notIncluded, paymentLabel, reportAmount, vanuatuTime } from './dailyReport'
import { vanuatuDay } from './invoices'

describe('dayError', () => {
  it('takes a whole day up to today', () => {
    expect(dayError('2026-12-31', '2026-12-31')).toBeNull()
    expect(dayError('2020-01-01', '2026-12-31')).toBeNull()
    expect(dayError('2027-01-01', '2026-12-31')).toContain('not started')
  })
  it('refuses an empty or half-typed date', () => {
    expect(dayError('', '2026-12-31')).toBe('Choose a day.')
    expect(dayError('0002-12-30', '2026-12-31')).toContain('from 2020')
    expect(dayError('2019-12-31', '2026-12-31')).toContain('from 2020')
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
  const day = (sales: number, refunds: number) => ({ invoices: [{ invoice_type: 'Copy', sale: { count: sales, total: null }, refund: { count: refunds, total: null } }] }) as unknown as DailyReport
  expect(isEmptyDay(day(0, 0))).toBe(true)
  expect(isEmptyDay(day(1, 0))).toBe(false)
  // Only cancellations, for example.
  expect(isEmptyDay(day(0, 1))).toBe(false)
})

it('names a day without moving it', () => {
  expect(dayName('2026-12-29')).toBe('29 Dec 2026')
})

it('writes the payment types in words', () => {
  expect(paymentLabel('WireTransfer')).toBe('Wire transfer')
  expect(paymentLabel('MobileMoney')).toBe('Mobile money')
  expect(paymentLabel('Cash')).toBe('Cash')
})
