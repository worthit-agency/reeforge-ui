import { useAuth } from '../authContext'
import { useMe } from '../api/hooks'
import { describeMe, initials } from '../permissions'
import { setPref, useThemePref, type ThemePref } from '../theme'
import { IconLogout } from './icons'
import { LangSwitch } from './LangSwitch'
import { Menu } from './Menu'

const THEMES: Array<{ value: ThemePref; label: string }> = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

/** Avatar button with the account menu: who is signed in (name and role), theme (Light / Dark / System) and Sign out. */
export function UserMenu() {
  const { signOut } = useAuth()
  const pref = useThemePref()
  const me = useMe().data

  return (
    <Menu label="Account menu" buttonClass="rf-avatar-btn" trigger={<span className="rf-avatar" title={me?.name}>{initials(me?.name)}</span>}>
      {(close) => (
        <>
          <div className="rf-menu__label">
            Signed in as <strong>{me?.name ?? '…'}</strong>
            {me && <><br /><span className="rf-muted">{describeMe(me)}</span></>}
          </div>
          <div className="rf-menu__sep" role="separator" />
          {/* Under 900px the top bar hides the language switcher, so it lives here. */}
          <div className="menu-only-mobile">
            <div className="rf-menu__label">Language</div>
            <div className="rf-menu__section"><LangSwitch /></div>
          </div>
          <div className="rf-menu__label">Theme</div>
          <div className="rf-menu__section">
            <div className="rf-segmented" role="group" aria-label="Theme">
              {THEMES.map((t) => (
                <button key={t.value} type="button" aria-pressed={pref === t.value} onClick={() => setPref(t.value)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="rf-menu__sep" role="separator" />
          <button type="button" className="rf-menu__item" role="menuitem" onClick={() => { close(); void signOut() }}>
            <IconLogout />Sign out
          </button>
          {me?.product && (
            <>
              <div className="rf-menu__sep" role="separator" />
              {/* Required by the VSMS accreditation: manufacturer, serial number and version within easy reach. */}
              <div className="rf-menu__label">
                {me.product.name} {me.product.version}<br />
                Manufacturer: {me.product.manufacturer}<br />
                Serial number: <span className="rf-mono">{__BUILD_ID__}</span>
              </div>
            </>
          )}
        </>
      )}
    </Menu>
  )
}
