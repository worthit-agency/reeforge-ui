import { ApiError, errorMessage } from '../api/client'
import type { XeroPending } from '../api/types'

/** "3 of them need a decision…", for the notice on the company page; '' when none does. */
export function decisionHint(pending: Pick<XeroPending, 'needs_decision'>[]): string {
  const waiting = pending.filter((p) => p.needs_decision).length
  if (waiting === 0) return ''
  const who = waiting === pending.length ? (waiting === 1 ? 'It needs' : 'They need') : waiting === 1 ? '1 of them needs' : `${waiting} of them need`
  return `${who} a decision: dated before Xero was connected.`
}

/** What disconnecting Xero does to the waiting documents, for the windows that disconnect it; '' when none waits. */
export function lostOnDisconnect(count: number): string {
  if (count === 0) return ''
  const [docs, they, change] = count === 1 ? ['1 waiting document is', 'it comes', 'it changes'] : [`${count} waiting documents are`, 'they come', 'they change']
  return `${docs} removed from the list without being sent to TaxCore. After connecting again, ${they} back only if ${change} in Xero, so write down the numbers first.`
}

/**
 * Why a decision was not saved. 409 and 404 are final: the document is no longer waiting for one.
 * Anything else can be tried again safely, because the API never saves two decisions.
 */
export function decisionFailure(error: unknown): { final: boolean; text: string } {
  if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
    return { final: true, text: 'This document is no longer waiting for a decision. Someone may have decided already, or it changed in Xero.' }
  }
  return { final: false, text: errorMessage(error) }
}
