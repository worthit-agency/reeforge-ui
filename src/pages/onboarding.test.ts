import { describe, expect, it } from 'vitest'
import type { Ability, CompanyUser, Onboarding, OnboardingStep } from '../api/types'
import { nextKey, setupSteps } from './onboarding'

const ADMIN: Ability[] = ['manageCertificates', 'connectXero', 'manageXero', 'manageUsers', 'viewUsers', 'viewOnboarding']
const SUPER: Ability[] = ['manageUsers', 'changeRoles', 'viewUsers', 'viewOnboarding']

/** A xero company with the given steps done. */
const xero = (done: OnboardingStep['key'][] = [], accountants: Partial<OnboardingStep> = {}): Onboarding => {
  const step = (key: OnboardingStep['key'], extra: Partial<OnboardingStep> = {}): OnboardingStep => ({ key, status: done.includes(key) ? 'done' : 'pending', required: true, ...extra })
  return {
    complete: false,
    next_step: null,
    steps: [
      step('certificate'),
      step('channel', { status: 'done', value: 'xero' }),
      step('xero_connection', { organisation: done.includes('xero_connection') ? 'Acme NZ' : null }),
      step('xero_mapping'),
      step('accountants', { required: false, accepted: 0, pending: 0, ...accountants }),
    ],
  }
}
const actions = (steps: ReturnType<typeof setupSteps>) => Object.fromEntries(steps.filter((s) => s.action).map((s) => [s.key, s.action!.do]))
const user = (key: 'admin' | 'accountant', status: CompanyUser['status']): CompanyUser => ({ id: 1, name: 'Jane', email: 'jane@a.test', role: { id: 1, key, name: key }, password_set: true, status })

describe('setup steps', () => {
  it('gives the company Admin a button on each step that can be done now', () => {
    const steps = setupSteps(xero(), { abilities: ADMIN })
    // The mapping waits for the connection.
    expect(actions(steps)).toEqual({ certificate: 'upload', xero_connection: 'connect', accountants: 'inviteAccountant' })
    expect(steps.find((s) => s.key === 'xero_mapping')!.text).toBe('Available once Xero is connected.')
    expect(nextKey(steps)).toBe('certificate')
  })

  it('moves on to the mapping once Xero is connected', () => {
    const steps = setupSteps(xero(['certificate', 'xero_connection']), { abilities: ADMIN })
    expect(nextKey(steps)).toBe('xero_mapping')
    expect(steps.find((s) => s.key === 'xero_connection')).toMatchObject({ text: 'Connected to Acme NZ.', action: undefined })
  })

  it('never offers the Super Admin what only the company does', () => {
    const steps = setupSteps(xero(['xero_connection']), { abilities: SUPER }, [user('admin', 'accepted')])
    expect(actions(steps)).toEqual({ accountants: 'inviteAccountant' })
    expect(steps.find((s) => s.key === 'certificate')!.text).toBe('The company Admin uploads it.')
    // Accountants are only recommended, so nothing is the primary action.
    expect(nextKey(steps)).toBeUndefined()
  })

  it('asks the Super Admin for an Admin first when there is none', () => {
    const first = (users: CompanyUser[]) => setupSteps(xero(), { abilities: SUPER }, users)[0]
    expect(first([])).toMatchObject({ key: 'admin', status: 'pending', action: { do: 'inviteAdmin' } })
    expect(first([user('accountant', 'accepted')]).status).toBe('pending')
    const invited = first([user('admin', 'pending')])
    expect(invited).toMatchObject({ status: 'in_progress', text: '1 invitation waiting to be accepted.' })
    expect(invited.action).toBeUndefined()
    expect(first([user('admin', 'accepted')]).status).toBe('done')
  })

  it('counts pending accountants without asking for more', () => {
    const steps = setupSteps(xero([], { status: 'in_progress', pending: 2 }), { abilities: ADMIN })
    expect(steps.find((s) => s.key === 'accountants')).toMatchObject({ text: '2 invitations waiting to be accepted.', action: undefined })
  })
})
