import { useState, type FormEvent } from 'react'
import { useChangeRole, useCompanyUsers, useInviteUser, useMe, useRemoveUser, useRoles } from '../api/hooks'
import type { Company, CompanyUser, Role } from '../api/types'
import { Badge, Empty, Field, Modal, Skeleton } from '../components/ui'
import { IconMore, IconTrash } from '../components/icons'
import { Menu } from '../components/Menu'
import { can, canRemove, inviteRoles } from '../permissions'
import { sortUsers, userErrorMessage } from './users'

/**
 * The people of a company. The Super Admin invites the company Admin and changes roles;
 * the company Admin invites and removes Accountants. Invited people stay pending until
 * they accept from the email, and only then get access.
 */
export function UsersTab({ company, onDone }: { company: Company; onDone: (message: string) => void }) {
  const q = useCompanyUsers(company.id)
  const me = useMe().data
  const [inviting, setInviting] = useState(false)
  const [removing, setRemoving] = useState<CompanyUser | null>(null)
  const mayInvite = can(company, 'manageUsers')

  return (
    <div className="stack">
      {mayInvite && (
        <div className="row row--end">
          <button className="rf-btn rf-btn--primary" onClick={() => setInviting(true)}>Invite user</button>
        </div>
      )}
      {q.isError && <div className="rf-alert rf-alert--danger" role="alert"><div>{userErrorMessage(q.error)}</div></div>}
      {q.isLoading && <Skeleton rows={3} />}
      {q.data && q.data.length === 0 && (
        <Empty compact title="No users yet" text={mayInvite ? 'Invite the company Admin or an accountant.' : 'Nobody has been invited to this company yet.'} />
      )}
      {q.data && q.data.length > 0 && (
        <div className="rf-table-wrap rf-table-wrap--menus">
          <table className="rf-table rf-table--stack">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th style={{ width: 48 }}><span className="rf-sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {sortUsers(q.data).map((u) => (
                <tr key={u.id}>
                  <td className="rf-cell-title">{u.name}</td>
                  <td data-label="Email">{u.email}</td>
                  <td data-label="Role">
                    {can(company, 'changeRoles') ? <RolePicker company={company} user={u} onDone={onDone} /> : u.role.name}
                  </td>
                  <td data-label="Status">
                    {u.status === 'accepted' ? <Badge cls="rf-badge--success">Active</Badge> : <Badge cls="rf-badge--warning">Invitation pending</Badge>}
                  </td>
                  <td className="rf-col-num rf-cell-actions">
                    {canRemove(u, me, company) && (
                      <Menu label={`Actions for ${u.email}`} buttonClass="rf-btn rf-btn--ghost rf-icon-btn rf-btn--sm" trigger={<IconMore />}>
                        {(close) => (
                          <button type="button" className="rf-menu__item rf-menu__item--danger" role="menuitem" onClick={() => { close(); setRemoving(u) }}>
                            <IconTrash />{u.status === 'pending' ? 'Cancel invitation' : 'Remove from company'}
                          </button>
                        )}
                      </Menu>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {inviting && <InviteModal company={company} onClose={() => setInviting(false)} onInvited={(email) => { setInviting(false); onDone(`Invitation sent to ${email}`) }} />}
      {removing && <RemoveModal company={company} user={removing} onClose={() => setRemoving(null)} onRemoved={(m) => { setRemoving(null); onDone(m) }} />}
    </div>
  )
}

export function InviteModal({ company, suggestedRole, onClose, onInvited }: {
  company: Company
  /** Role preselected when the invitation comes from a setup step; it can still be changed. */
  suggestedRole?: Role['key']
  onClose: () => void
  onInvited: (email: string) => void
}) {
  const me = useMe().data
  const roles = inviteRoles(useRoles().data ?? [], me)
  const invite = useInviteUser(company.id)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [roleId, setRoleId] = useState<number | ''>('')
  // A company Admin can only invite Accountants: preselect it when it is the only choice.
  const role: Role | undefined = roles.find((r) => r.id === roleId) ?? (roles.length === 1 ? roles[0] : roles.find((r) => r.key === suggestedRole))

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!role) return
    invite.mutate({ email: email.trim(), name: name.trim(), role }, { onSuccess: () => onInvited(email.trim()) })
  }

  return (
    <Modal
      title={`Invite to ${company.business_name}`}
      onClose={onClose}
      locked={invite.isPending}
      foot={
        <>
          <button className="rf-btn rf-btn--secondary" onClick={onClose} disabled={invite.isPending}>Cancel</button>
          <button className="rf-btn rf-btn--primary" form="invite-form" disabled={invite.isPending || !role || !email.trim() || !name.trim()} aria-busy={invite.isPending}>
            {invite.isPending ? 'Sending…' : 'Send invitation'}
          </button>
        </>
      }
    >
      <form id="invite-form" className="form" onSubmit={submit}>
        <p className="rf-muted rf-sm" style={{ margin: 0 }}>
          They get an email to accept. Until then the invitation is pending and they have no access.
        </p>
        <Field label="Email">
          <input className="rf-input" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Name">
          <input className="rf-input" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Role" help={role?.description}>
          <select className="rf-select" required value={role?.id ?? ''} onChange={(e) => setRoleId(Number(e.target.value))} disabled={roles.length <= 1}>
            {roles.length > 1 && <option value="" disabled>Choose a role</option>}
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
        {invite.isError && <div className="rf-alert rf-alert--danger" role="alert"><div>{userErrorMessage(invite.error)}</div></div>}
      </form>
    </Modal>
  )
}

/** The Super Admin changes a role in place; the API refuses to leave the company without an Admin (409). */
function RolePicker({ company, user, onDone }: { company: Company; user: CompanyUser; onDone: (message: string) => void }) {
  const roles = useRoles().data ?? []
  const change = useChangeRole(company.id)
  const [error, setError] = useState('')

  return (
    <span className="stack" style={{ gap: 4 }}>
      <select
        className="rf-select"
        aria-label={`Role of ${user.email}`}
        value={user.role.id}
        disabled={change.isPending}
        onChange={(e) => {
          const role = roles.find((r) => r.id === Number(e.target.value))
          if (!role) return
          setError('')
          change.mutate({ userId: user.id, role }, { onSuccess: () => onDone(`${user.email} is now ${role.name}`), onError: (err) => setError(userErrorMessage(err)) })
        }}
      >
        {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      {error && <span className="rf-error-text">{error}</span>}
    </span>
  )
}

function RemoveModal({ company, user, onClose, onRemoved }: { company: Company; user: CompanyUser; onClose: () => void; onRemoved: (message: string) => void }) {
  const remove = useRemoveUser(company.id)
  const pending = user.status === 'pending'

  return (
    <Modal
      title={pending ? `Cancel the invitation to ${user.email}?` : `Remove ${user.name} from ${company.business_name}?`}
      onClose={onClose}
      locked={remove.isPending}
      foot={
        <>
          <button className="rf-btn rf-btn--secondary" onClick={onClose} disabled={remove.isPending}>Keep</button>
          <button
            className="rf-btn rf-btn--danger"
            disabled={remove.isPending}
            onClick={() => remove.mutate(user.id, { onSuccess: () => onRemoved(pending ? `Invitation to ${user.email} cancelled` : `${user.email} removed`) })}
          >
            {remove.isPending ? 'Removing…' : pending ? 'Cancel invitation' : 'Remove'}
          </button>
        </>
      }
    >
      <p>{pending ? 'The link in the email stops working.' : 'They lose access to this company. Their account and other companies stay as they are.'}</p>
      {remove.isError && <div className="rf-alert rf-alert--danger" role="alert"><div>{userErrorMessage(remove.error)}</div></div>}
    </Modal>
  )
}
