import type { AuditEntry } from '../api/types'
import { CANCELLATION_PREFIX } from './invoices'

// What each audit action means, in words. The backend lists its actions in Swagger
// (AuditLog::ACTIONS); one it adds before this list knows it still shows readably.
const ACTIONS: Record<string, string> = {
  'auth.login': 'Signed in',
  'auth.login_failed': 'Failed sign-in on this account',
  'auth.login_failed_unknown': 'Failed sign-ins with unknown emails',
  'auth.password_reset': 'Password reset',
  'auth.invitation_accepted': 'Invitation accepted',
  'company.created': 'Company created',
  'company.renamed': 'Company renamed',
  'company.channel_changed': 'Channel changed',
  'company.archived': 'Company archived',
  'company.unarchived': 'Company reactivated',
  'company.deleted': 'Company deleted',
  'certificate.uploaded': 'Certificate uploaded',
  'certificate.revoked': 'Certificate revoked',
  'certificate.deleted': 'Certificate deleted',
  'invoice.fiscalized': 'Invoice fiscalized',
  'invoice.refund_fiscalized': 'Refund fiscalized',
  'invoice.cancelled': 'Invoice cancelled',
  'invoice.rejected': 'Invoice rejected by TaxCore',
  'invoice.deleted': 'Rejected invoice deleted',
  'user.invited': 'User invited',
  'user.invitation_resent': 'Invitation resent',
  'user.invitation_cancelled': 'Invitation cancelled',
  'user.joined': 'User joined',
  'user.role_changed': 'Role changed',
  'user.removed': 'User removed',
  'xero.link_created': 'Xero connect link created',
  'xero.connected': 'Xero connected',
  'xero.settings_changed': 'Xero mapping changed',
  'xero.synced': 'Synced with Xero',
  'xero.already_declared': 'Xero document marked as already declared',
  'xero.fiscalize_chosen': 'Xero document chosen to be fiscalized',
  'xero.disconnected': 'Xero disconnected',
  'platform.token_created': 'Platform token created',
}

/** The action in words; an unknown one becomes readable: "invoice.voided" → "Invoice voided". */
export function actionLabel(action: string): string {
  if (Object.hasOwn(ACTIONS, action)) return ACTIONS[action]
  const words = action.replace(/[._]+/g, ' ').trim()
  return words ? words[0].toUpperCase() + words.slice(1) : 'Unknown action'
}

/** The known actions, for the filter list. */
export const ACTION_OPTIONS = Object.entries(ACTIONS).map(([value, label]) => ({ value, label }))

/** Who acted, in words. */
export function actorLabel(actor: AuditEntry['actor']): string {
  if (actor.type === 'support') return 'Worth It support'
  if (actor.type === 'system') return 'Reeforge (automatic)'
  if (actor.type === 'console') return 'Server console'
  if (actor.type === 'anonymous') return 'Not signed in'
  return actor.name ?? `User #${actor.id ?? '?'}`
}

/** The details worth showing, as "key: value" pairs (ids, numbers, from → to). */
export function detailText(entry: Pick<AuditEntry, 'details'>): string {
  const d = entry.details ?? {}
  if ('from' in d && 'to' in d) return `${String(d.from)} → ${String(d.to)}`
  return Object.entries(d)
    .filter(([, v]) => v !== null && v !== '' && typeof v !== 'object')
    // The internal id of a signed cancellation says nothing: its number is there. A rejected one has nothing else.
    .filter(([, v]) => !(d.invoice_number && String(v).startsWith(CANCELLATION_PREFIX)))
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`)
    .join(' · ')
}
