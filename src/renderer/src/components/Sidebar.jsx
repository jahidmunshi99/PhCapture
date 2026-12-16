import { Crop, FolderOpen, House, Settings } from 'lucide-react'
import { Logo } from './Logo.jsx'
import { PermissionsCard } from './PermissionsCard.jsx'

export const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'capture', label: 'Capture', icon: Crop },
  { id: 'recordings', label: 'Recordings', icon: FolderOpen },
  { id: 'settings', label: 'Settings', icon: Settings }
]

export function Sidebar({ page, onNavigate, permissions, platform }) {
  return (
    <nav aria-label="Main" className="flex w-[232px] shrink-0 flex-col gap-1 border-r border-subtle bg-sidebar px-3.5 py-5">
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
            onClick={() => onNavigate(id)}
            className={`flex h-10 items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors duration-150 ${
              active ? 'bg-elevated font-semibold text-primary' : 'font-medium text-secondary hover:bg-elevated/60 hover:text-primary'
            }`}
          >
            <Icon size={18} className={active ? 'text-accent' : ''} aria-hidden="true" />
            {label}
          </button>
        )
      })}
      <div className="mt-auto">
        <PermissionsCard permissions={permissions} platform={platform} />
      </div>
    </nav>
  )
}
