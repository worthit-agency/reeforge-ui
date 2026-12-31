import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { decisionFailure, decisionHint } from './xeroDecision'

const yes = { needs_decision: true }
const no = { needs_decision: false }

describe('xero decisions', () => {
  it('says how many documents need a decision', () => {
    expect(decisionHint([])).toBe('')
    expect(decisionHint([no])).toBe('')
    expect(decisionHint([yes])).toBe('It needs a decision: dated before Xero was connected.')
    expect(decisionHint([yes, yes])).toBe('They need a decision: dated before Xero was connected.')
    expect(decisionHint([yes, no])).toBe('1 of them needs a decision: dated before Xero was connected.')
    expect(decisionHint([yes, yes, no])).toBe('2 of them need a decision: dated before Xero was connected.')
  })

  it('stops when the document is no longer waiting, and allows another try otherwise', () => {
    expect(decisionFailure(new ApiError(409, 'x')).final).toBe(true)
    // The API names its own model in a 404: never show that.
    expect(decisionFailure(new ApiError(404, 'No query results for model [App\\Models\\XeroPending].'))).toEqual(decisionFailure(new ApiError(409, 'x')))
    expect(decisionFailure(new ApiError(500, 'Server Error')).final).toBe(false)
    expect(decisionFailure(new TypeError('Failed to fetch')).final).toBe(false)
  })
})
