import { StatusBadge } from '../components/ui.jsx'

export function TestPage({ title, description, status, children }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-2xl font-semibold">{title}</h1>
          <p className="m-0 mt-1.5 max-w-[720px] text-secondary">{description}</p>
        </div>
        {status && <StatusBadge status={status} />}
      </div>
      {children}
    </div>
  )
}
