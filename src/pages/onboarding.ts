import { CHANNELS, type Company, type CompanyUser, type Onboarding, type OnboardingStep } from '../api/types'
import { can } from '../permissions'

/** What the button of a step does; the company page opens the matching form. */
export type SetupAction = 'upload' | 'connect' | 'map' | 'inviteAdmin' | 'inviteAccountant'

export interface SetupStep {
  key: OnboardingStep['key'] | 'admin'
  title: string
  text: string
  status: OnboardingStep['status']
  required: boolean
  /** Only for a step that is open, can be done now and by this user. */
  action?: { do: SetupAction; label: string }
}

type CompanyAccess = Pick<Company, 'abilities'>

const invitations = (n: number) => `${n} invitation${n === 1 ? '' : 's'} waiting to be accepted.`

/**
 * The setup steps in words, with a button on the ones this user can do. `users` is only passed for the
 * Super Admin: a company without an Admin is stuck, and the API does not count that as a step.
 */
export function setupSteps(onboarding: Onboarding, company: CompanyAccess, users?: CompanyUser[]): SetupStep[] {
  const connected = onboarding.steps.some((s) => s.key === 'xero_connection' && s.status === 'done')
  const steps = onboarding.steps.map((s) => describe(s, company, connected))
  return users ? [adminStep(users, company), ...steps] : steps
}

/** The first required step this user can do now: the one primary button of the panel. */
export const nextKey = (steps: SetupStep[]) => steps.find((s) => s.required && s.action)?.key

function adminStep(users: CompanyUser[], company: CompanyAccess): SetupStep {
  const admins = users.filter((u) => u.role.key === 'admin')
  const base = { key: 'admin' as const, title: 'Company Admin', required: true }
  if (admins.some((u) => u.status === 'accepted')) return { ...base, status: 'done', text: 'The company has an Admin.' }
  if (admins.length > 0) return { ...base, status: 'in_progress', text: invitations(admins.length) }
  return {
    ...base,
    status: 'pending',
    text: 'The Admin uploads the certificate and connects Xero. Invite them first.',
    action: can(company, 'manageUsers') ? { do: 'inviteAdmin', label: 'Invite Admin' } : undefined,
  }
}

function describe(step: OnboardingStep, company: CompanyAccess, connected: boolean): SetupStep {
  const base = { key: step.key, status: step.status, required: step.required }
  const done = step.status === 'done'

  switch (step.key) {
    case 'certificate': {
      const mine = can(company, 'manageCertificates')
      return {
        ...base,
        title: 'TaxCore certificate',
        text: done ? 'A valid certificate is in place.' : mine ? 'Upload the .p12 file TaxCore gave you.' : 'The company Admin uploads it.',
        action: !done && mine ? { do: 'upload', label: 'Upload certificate' } : undefined,
      }
    }
    case 'channel':
      return { ...base, title: 'Channel', text: `Invoices come from ${step.value === 'xero' ? 'Xero' : 'the ' + CHANNELS[0].label}.` }
    case 'xero_connection': {
      const mine = can(company, 'connectXero')
      return {
        ...base,
        title: 'Xero organisation',
        text: done ? `Connected to ${step.organisation ?? 'Xero'}.` : mine ? 'Connect the organisation your invoices are in.' : 'The company Admin connects it.',
        action: !done && mine ? { do: 'connect', label: 'Connect Xero' } : undefined,
      }
    }
    case 'xero_mapping': {
      const mine = can(company, 'manageXero')
      return {
        ...base,
        title: 'Invoice mapping',
        text: done
          ? 'Xero taxes are matched to TaxCore labels.'
          : !connected
            ? 'Available once Xero is connected.'
            : mine
              ? 'Match each Xero tax to its TaxCore label.'
              : 'The company Admin or an accountant does it.',
        action: !done && connected && mine ? { do: 'map', label: 'Set up mapping' } : undefined,
      }
    }
    case 'accountants': {
      const accepted = step.accepted ?? 0
      return {
        ...base,
        title: 'Accountants',
        text: done
          ? `${accepted} accountant${accepted === 1 ? '' : 's'} with access.`
          : step.status === 'in_progress'
            ? invitations(step.pending ?? 0)
            : 'Invite the people who will fiscalize invoices.',
        action: step.status === 'pending' && can(company, 'manageUsers') ? { do: 'inviteAccountant', label: 'Invite accountant' } : undefined,
      }
    }
  }
}
