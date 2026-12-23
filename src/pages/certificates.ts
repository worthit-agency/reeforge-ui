import type { Ability, Certificate } from '../api/types'

/**
 * What the user can do with a certificate. Deleting is the company Admin's; revoking also the
 * Super Admin's, and only once. An archived company grants neither (the API leaves them out of abilities).
 */
export function certificateActions(certificate: Certificate, abilities: Ability[]): { revoke: boolean; remove: boolean } {
  return {
    revoke: abilities.includes('revokeCertificates') && certificate.revoked_at === null,
    remove: abilities.includes('manageCertificates'),
  }
}

/** True when deleting or revoking this certificate leaves the company without any valid one. */
export function isLastUsable(certificates: Certificate[], id: number): boolean {
  const target = certificates.find((c) => c.id === id)
  if (!target?.usable) return false
  return certificates.filter((c) => c.usable).length === 1
}
