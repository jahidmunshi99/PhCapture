import { useId } from 'react'

const BUTTON_VARIANTS = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed font-semibold',
  record: 'bg-record text-white hover:brightness-110 font-semibold',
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

export function Card({ id, title, actions, children, className = '', bodyClassName = 'p-4' }) {
  return (
    <section id={id} className={`rounded-[14px] border border-subtle bg-surface ${className}`}>
      {title && (
        <div className="flex items-center justify-between border-b border-subtle px-4 py-3">
          <h2 className="m-0 text-[15px] font-semibold">{title}</h2>
          {actions}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}

export function Badge({ tone = 'neutral', children }) {
  const tones = {
    neutral: 'bg-elevated text-secondary',
    accent: 'bg-accent/15 text-accent',
    warning: 'bg-warning/15 text-warning'
  }
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h1 className="m-0 text-2xl font-semibold">{title}</h1>
        {subtitle && <p className="m-0 mt-1.5 text-secondary">{subtitle}</p>}
      </div>
      {actions}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-elevated text-secondary">
          <Icon size={22} aria-hidden="true" />
        </div>
      )}
      <h3 className="m-0 text-[15px] font-semibold">{title}</h3>
      <p className="m-0 max-w-[420px] text-[13px] text-secondary">{children}</p>
      {action}
    </div>
  )
}

// Accessible single-choice control (a radio group styled as segments).
export function SegmentedControl({ label, value, options, onChange }) {
  const name = useId()
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="sr-only">{label}</legend>
      <div className="inline-flex rounded-lg bg-sidebar p-[3px]">
        {options.map((option) => {
          const checked = option.value === value
          return (
            <label
              key={option.value}
              className={`relative flex h-8 cursor-pointer items-center rounded-md px-4 text-[13px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus ${
                checked ? 'bg-elevated font-semibold text-primary' : 'text-secondary hover:text-primary'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function Toggle({ label, checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150 disabled:opacity-50 ${checked ? 'bg-accent' : 'bg-muted/60'}`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] duration-150 ${checked ? 'left-[18px]' : 'left-0.5'}`}
      />
    </button>
  )
}

export function SettingsRow({ title, description, children }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-subtle py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {description && <div className="mt-1 text-[13px] text-secondary">{description}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}
