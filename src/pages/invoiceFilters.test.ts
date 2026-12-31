import { describe, expect, it } from 'vitest'
import { invoiceQuery, isFiltered, matchText, NO_FILTERS, rangeError } from './invoiceFilters'

describe('rangeError', () => {
  it('accepts one day, an open range or none', () => {
    expect(rangeError({ from: '2026-12-31', to: '2026-12-31' })).toBeNull()
    expect(rangeError({ from: '2026-12-31', to: '' })).toBeNull()
    expect(rangeError({ from: '', to: '2020-01-01' })).toBeNull()
    expect(rangeError(NO_FILTERS)).toBeNull()
  })
  it('refuses a range the wrong way round and a year half typed', () => {
    expect(rangeError({ from: '2026-12-31', to: '2026-12-30' })).toContain('before')
    expect(rangeError({ from: '0002-12-30', to: '' })).toContain('2020')
    expect(rangeError({ from: '', to: '2019-12-31' })).toContain('2020')
  })
})

describe('invoiceQuery', () => {
  it('sends only what is set, escaped and without spaces around', () => {
    expect(invoiceQuery(NO_FILTERS, '', { page: 2, per_page: 20 })).toBe('page=2&per_page=20')
    expect(invoiceQuery({ search: ' A&B #1 ', from: '2026-12-01', to: '2026-12-31' }, 'failed', { per_page: 1 })).toBe(
      'per_page=1&status=failed&search=A%26B+%231&from=2026-12-01&to=2026-12-31',
    )
  })
})

it('knows when the list is not complete, and says how many match', () => {
  expect(isFiltered(NO_FILTERS)).toBe(false)
  expect(isFiltered({ ...NO_FILTERS, search: '  ' })).toBe(false)
  expect(isFiltered({ ...NO_FILTERS, search: 'a' })).toBe(true)
  expect(isFiltered({ ...NO_FILTERS, to: '2026-12-31' })).toBe(true)
  expect(matchText(1)).toBe('1 invoice matches')
  expect(matchText(0)).toBe('0 invoices match')
})
