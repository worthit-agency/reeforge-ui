import { IconCheck } from '../components/icons'
import { Badge } from '../components/ui'
import { nextKey, type SetupAction, type SetupStep } from './onboarding'

const STATUS: Record<SetupStep['status'], string> = { done: 'Done', in_progress: 'In progress', pending: 'Not done' }

/** What is left before the company can fiscalize (G-11). It goes away by itself once every required step is done. */
export function SetupPanel({ steps, onAction }: { steps: SetupStep[]; onAction: (action: SetupAction) => void }) {
  const required = steps.filter((s) => s.required)
  const next = nextKey(steps)

  return (
    <section className="rf-panel" aria-labelledby="setup-title">
      <div className="rf-panel__head">
        <div>
          <h2 id="setup-title" className="setup__title">Finish setting up</h2>
          <p className="rf-muted rf-sm" style={{ margin: 0 }}>Invoices cannot be fiscalized until the required steps are done.</p>
        </div>
        <span className="rf-muted rf-sm setup__count">{required.filter((s) => s.status === 'done').length} of {required.length} done</span>
      </div>
      <ol className="setup">
        {steps.map((s) => (
          <li key={s.key} className={`setup__step setup__step--${s.status}`}>
            <span className="setup__mark">
              {s.status === 'done' && <IconCheck />}
              <span className="rf-sr-only">{STATUS[s.status]}</span>
            </span>
            <div className="grow">
              <div className="row">
                <strong>{s.title}</strong>
                {!s.required && <Badge cls="rf-badge--neutral">Recommended</Badge>}
                {s.status === 'in_progress' && <Badge cls="rf-badge--warning">Invitation pending</Badge>}
              </div>
              <div className="rf-muted rf-sm">{s.text}</div>
            </div>
            {s.action && (
              <button type="button" className={`rf-btn rf-btn--sm ${s.key === next ? 'rf-btn--primary' : 'rf-btn--secondary'}`} onClick={() => onAction(s.action!.do)}>
                {s.action.label}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
