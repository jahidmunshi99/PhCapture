import { AppWindow, AudioLines, ClipboardList, Gauge, Mic, Webcam } from 'lucide-react'
import { StatusBadge } from './ui.jsx'

export const PAGES = [
  { id: 'overview', label: 'Overview', icon: Gauge },
  { id: 'screen', label: 'Screen capture', icon: AppWindow },
  { id: 'microphone', label: 'Microphone', icon: Mic },
  { id: 'system-audio', label: 'System audio', icon: AudioLines },
  { id: 'webcam', label: 'Webcam overlay', icon: Webcam },
  { id: 'report', label: 'Report', icon: ClipboardList }
]

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M4 11V6a2 2 0 0 1 2-2h5M21 4h5a2 2 0 0 1 2 2v5M28 21v5a2 2 0 0 1-2 2h-5M11 28H6a2 2 0 0 1-2-2v-5"
        stroke="#33B6EF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="5" fill="#EF4444" />
    </svg>
  )
}

export function Sidebar({ page, onNavigate, results }) {
  return (
    <nav aria-label="Lab sections" className="flex w-[232px] shrink-0 flex-col gap-1 border-r border-subtle bg-sidebar px-3.5 py-5">
      <div className="flex items-center gap-2.5 px-2 pb-5">
        <Logo />
        <div>
          <div className="text-[17px] font-bold">PhCapture</div>
          <div className="text-xs text-muted">Capture Lab · Phase 0</div>
        </div>
      </div>
      {PAGES.map(({ id, label, icon: Icon }) => {
        const active = id === page
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onNavigate(id)}
            className={`flex h-10 items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors duration-150 ${
              active ? 'bg-elevated font-semibold text-primary' : 'font-medium text-secondary hover:bg-elevated/60'
            }`}
          >
            <Icon size={18} className={active ? 'text-accent' : ''} aria-hidden="true" />
            {label}
          </button>
        )
      })}
      <div className="mt-auto flex flex-col gap-2.5 rounded-xl border border-subtle bg-surface p-3.5">
        <div className="text-xs font-semibold text-secondary">Results</div>
        {PAGES.filter((p) => results[p.id]).map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
            <span className="text-secondary">{p.label}</span>
            <StatusBadge status={results[p.id].status} />
          </div>
        ))}
      </div>
    </nav>
  )
}
