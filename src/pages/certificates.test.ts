import { describe, expect, it } from 'vitest'
import type { Certificate } from '../api/types'
import { certificateActions, isLastUsable } from './certificates'

const cert = (id: number, usable: boolean): Certificate => ({
  id,
  uid: `UID${id}`,
  environment: 'sandbox',
  common_name: 'Test',
  organization: null,
  vsdc_url: 'https://vsdc.example',
  valid_from: '2026-01-01T00:00:00Z',
  valid_to: '2029-01-01T00:00:00Z',
  revoked_at: null,
  usable,
})

describe('certificateActions', () => {
  const revoked = { ...cert(1, false), revoked_at: '2026-12-22T15:18:31Z' }

  it('lets the company Admin revoke and delete', () => {
    expect(certificateActions(cert(1, true), ['manageCertificates', 'revokeCertificates'])).toEqual({ revoke: true, remove: true })
  })
  it('lets the Super Admin revoke, not delete', () => {
    expect(certificateActions(cert(1, true), ['revokeCertificates'])).toEqual({ revoke: true, remove: false })
  })
  it('gives nothing to the accountant or in an archived company', () => {
    expect(certificateActions(cert(1, true), ['fiscalize'])).toEqual({ revoke: false, remove: false })
    expect(certificateActions(cert(1, true), [])).toEqual({ revoke: false, remove: false })
  })
  it('does not offer to revoke twice', () => {
    expect(certificateActions(revoked, ['manageCertificates', 'revokeCertificates'])).toEqual({ revoke: false, remove: true })
    expect(certificateActions(revoked, ['revokeCertificates'])).toEqual({ revoke: false, remove: false })
  })
  it('offers to revoke an expired certificate', () => {
    expect(certificateActions(cert(1, false), ['revokeCertificates']).revoke).toBe(true)
  })
})

describe('isLastUsable', () => {
  it('is true for the only valid certificate', () => {
    expect(isLastUsable([cert(1, true), cert(2, false)], 1)).toBe(true)
  })
  it('is false when another valid certificate remains', () => {
    expect(isLastUsable([cert(1, true), cert(2, true)], 1)).toBe(false)
  })
  it('is false for an expired or revoked certificate, and for an unknown id', () => {
    expect(isLastUsable([cert(1, true), cert(2, false)], 2)).toBe(false)
    expect(isLastUsable([cert(1, true)], 99)).toBe(false)
  })
})
