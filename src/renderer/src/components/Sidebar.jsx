import { Crop, FolderOpen, House, Settings } from 'lucide-react'
import { Logo } from './Logo.jsx'
import { PermissionsCard } from './PermissionsCard.jsx'

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'capture', label: 'Capture', icon: Crop },
  { id: 'recordings', label: 'Recordings', icon: FolderOpen },
  { id: 'settings', label: 'Settings', icon: Settings }
]

export const APP_CREATOR = 'Progive'

export function Sidebar({ page, onNavigate, permissions, platform, version, updateAvailable = false, onScreenHelp }) {
  return (
    <nav aria-label="Main" className="flex w-[264px] shrink-0 flex-col gap-1 border-r border-subtle bg-sidebar px-4 pb-4 pt-5">
      <div className="flex items-center gap-2.5 px-2 pb-5">
        <Logo />
        <span className="text-[17px] font-bold tracking-tight">PhCapture</span>
      </div>
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
        const active = id === page
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            aria-label={id === 'settings' && updateAvailable ? `${label}, update available` : undefined}
            onClick={() => onNavigate(id)}
            className={`flex h-11 items-center gap-3 rounded-lg px-3.5 text-left text-sm transition-colors duration-150 ${
              active ? 'bg-elevated font-semibold text-primary' : 'font-medium text-secondary hover:bg-elevated/60 hover:text-primary'
            }`}
          >
            <Icon size={18} className={active ? 'text-accent' : ''} aria-hidden="true" />
            {label}
            {id === 'settings' && updateAvailable && (
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
                Update
              </span>
            )}
          </button>
        )
      })}
      <div className="mt-auto flex flex-col gap-3">
        <PermissionsCard permissions={permissions} platform={platform} onScreenHelp={onScreenHelp} />
        <footer aria-label="About PhCapture" className="flex items-center justify-between gap-2 border-t border-subtle px-1 pt-3 text-xs">
          <span className="text-secondary">
            Version <span className="font-semibold text-primary">{version ?? '…'}</span>
          </span>
          <span className="text-muted">
            by <span className="font-semibold text-secondary">{APP_CREATOR}</span>
          </span>
        </footer>
      </div>
    </nav>
  )
}
