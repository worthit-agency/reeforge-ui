import { describe, expect, it } from 'vitest'
import { ACTION_OPTIONS, actionLabel, actorLabel, detailText } from './activity'

describe('activity', () => {
  it('names known actions and keeps unknown ones readable', () => {
    expect(actionLabel('invoice.fiscalized')).toBe('Invoice fiscalized')
    expect(actionLabel('user.role_changed')).toBe('Role changed')
    expect(actionLabel('invoice.cancelled')).toBe('Invoice cancelled')
    expect(actionLabel('certificate.revoked')).toBe('Certificate revoked')
    expect(ACTION_OPTIONS).toContainEqual({ value: 'certificate.revoked', label: 'Certificate revoked' })
    expect(actionLabel('xero.already_declared')).toBe('Xero document marked as already declared')
    expect(actionLabel('xero.fiscalize_chosen')).toBe('Xero document chosen to be fiscalized')
    expect(actionLabel('company.archived')).toBe('Company archived')
    expect(actionLabel('company.unarchived')).toBe('Company reactivated')
    expect(actionLabel('invoice.voided_by_admin')).toBe('Invoice voided by admin')
    expect(actionLabel('constructor')).toBe('Constructor')
    expect(actionLabel('')).toBe('Unknown action')
  })

  it('says who acted, hiding Worth It operators as support', () => {
    expect(actorLabel({ type: 'support', id: null, name: 'Worth It support' })).toBe('Worth It support')
    expect(actorLabel({ type: 'user', id: 3, name: 'jane@acme.test' })).toBe('jane@acme.test')
    expect(actorLabel({ type: 'system', id: null, name: null })).toBe('Reeforge (automatic)')
    expect(actorLabel({ type: 'anonymous', id: null, name: null })).toBe('Not signed in')
  })

  it('shows from → to, or the plain details', () => {
    expect(detailText({ details: { from: 'Acme Ltd', to: 'Acme Limited' } })).toBe('Acme Ltd → Acme Limited')
    expect(detailText({ details: { external_id: 'ORD-1', invoice_number: 'A-B-1', total: 100 } })).toBe('external id: ORD-1 · invoice number: A-B-1 · total: 100')
    expect(detailText({ details: { tax_labels: { OUTPUT: 'A' }, payment_type: 'Other' } })).toBe('payment type: Other')
    expect(detailText({ details: { external_id: 'nexo-cancel:01m7', invoice_number: 'A-B-49', referent: 'A-B-46' } })).toBe('invoice number: A-B-49 · referent: A-B-46')
    expect(detailText({ details: { external_id: 'nexo-cancel:01m7', code: 'taxcore_http_400' } })).toBe('external id: nexo-cancel:01m7 · code: taxcore_http_400')
    expect(detailText({ details: {} })).toBe('')
  })
})
