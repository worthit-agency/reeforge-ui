import { ApiError, errorMessage } from '../api/client'
import type { XeroPending } from '../api/types'

/** "3 of them need a decision…", for the notice on the company page; '' when none does. */
export function decisionHint(pending: Pick<XeroPending, 'needs_decision'>[]): string {
  const waiting = pending.filter((p) => p.needs_decision).length
  if (waiting === 0) return ''
  const who = waiting === pending.length ? (waiting === 1 ? 'It needs' : 'They need') : waiting === 1 ? '1 of them needs' : `${waiting} of them need`
  return `${who} a decision before Reeforge sends ${waiting === 1 ? 'it' : 'them'} to TaxCore.`
}

/** What disconnecting Xero does to the waiting documents, for the windows that disconnect it; '' when none waits. */
export function lostOnDisconnect(count: number): string {
  if (count === 0) return ''
  const [docs, they, change] = count === 1 ? ['1 waiting document is', 'it comes', 'it changes'] : [`${count} waiting documents are`, 'they come', 'they change']
  return `${docs} removed from the list without being sent to TaxCore. After connecting again, ${they} back only if ${change} in Xero, so write down the numbers first.`
}

/** What the waiting documents mean for the connection window: the API refuses another organisation while there are any; '' when none waits. */
export function keepsOrganisation(count: number): string {
  if (count === 0) return ''
  const [docs, they] = count === 1 ? ['1 Xero document is', 'it is'] : [`${count} Xero documents are`, 'they are']
  return `${docs} waiting, so you can only renew the same organisation. To connect another one, wait until ${they} resolved, or disconnect Xero first.`
}

/**
 * Why a decision was not saved. 409 and 404 are final: it can no longer be chosen for this document.
 * Anything else can be tried again safely, because the API never saves two decisions.
 */
export function decisionFailure(error: unknown): { final: boolean; text: string } {
  if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
    return { final: true, text: 'This can no longer be chosen for this document. Someone may have decided already, it is being sent to TaxCore, or it changed in Xero.' }
  }
  return { final: false, text: errorMessage(error) }
}
