import { AlertTriangle, CheckCircle2, CircleDashed, XCircle } from 'lucide-react'

const BUTTON_VARIANTS = {
  primary: 'bg-accent text-app hover:bg-accent-hover active:bg-accent-pressed font-semibold',
  record: 'bg-danger text-white hover:brightness-110 font-semibold',
  secondary: 'border border-subtle bg-transparent text-primary hover:bg-elevated font-medium',
  ghost: 'bg-transparent text-secondary hover:bg-elevated hover:text-primary font-medium'
}

export function Button({ variant = 'secondary', className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-[13px] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

const STATUS_STYLES = {
  'not-run': { label: 'Not run', icon: CircleDashed, className: 'text-muted bg-elevated' },
  pass: { label: 'Passed', icon: CheckCircle2, className: 'text-success bg-success/10' },
  warn: { label: 'Needs a look', icon: AlertTriangle, className: 'text-warning bg-warning/10' },
  fail: { label: 'Failed', icon: XCircle, className: 'text-danger bg-danger/10' }
}

// Status is always shown with an icon and words, never color alone.
export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] ?? STATUS_STYLES['not-run']
  const Icon = style.icon
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${style.className}`}>
      <Icon size={14} aria-hidden="true" />
      {style.label}
    </span>
  )
}

export function Card({ title, actions, children, className = '' }) {
  return (
    <section className={`rounded-[14px] border border-subtle bg-surface ${className}`}>
      {title && (
        <div className="flex items-center justify-between border-b border-subtle px-5 py-3.5">
          <h2 className="m-0 text-[15px] font-semibold">{title}</h2>
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

export function LevelMeter({ level, peak, label }) {
  const color = level > 85 ? 'bg-danger' : level > 65 ? 'bg-warning' : 'bg-success'
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={level}
        className="relative h-2.5 w-full overflow-hidden rounded-full bg-subtle"
      >
        <div className={`h-full ${color}`} style={{ width: `${level}%` }} />
        <div className="absolute top-0 h-full w-0.5 bg-primary" style={{ left: `${peak}%` }} />
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>{label}</span>
        <span>Level {level} · Peak {peak}</span>
      </div>
    </div>
  )
}

export function Select({ label, value, onChange, options, disabled }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-medium text-secondary">
      {label}
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 rounded-lg border border-subtle bg-sidebar px-3 text-[13px] text-primary"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Notes({ notes }) {
  if (!notes?.length) return null
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[13px] text-secondary">
      {notes.map((note) => (
        <li key={note}>• {note}</li>
      ))}
    </ul>
  )
}

export function Progress({ value, max, label }) {
  return (
    <div className="flex items-center gap-3 text-xs text-secondary">
      <progress value={value} max={max} className="h-2 flex-1 accent-danger" aria-label={label} />
      <span className="tabular-nums">{(value / 1000).toFixed(1)} s</span>
    </div>
  )
}
