import { useEffect, useRef } from 'react'
import { Ban, ImagePlus } from 'lucide-react'
import { BUILT_IN_BACKGROUNDS, paintBuiltIn } from '@shared/cameraBackground.js'

const THUMB = { width: 72, height: 44 }

function Thumbnail({ id }) {
  const ref = useRef(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) paintBuiltIn(ctx, id, THUMB.width, THUMB.height)
  }, [id])
  return <canvas ref={ref} width={THUMB.width} height={THUMB.height} aria-hidden="true" className="h-full w-full rounded-[5px]" />
}

function Tile({ label, selected, onClick, children, disabled }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex flex-col items-center gap-1 rounded-lg border p-1 text-[11px] disabled:opacity-50 ${
        selected ? 'border-accent bg-accent/10 font-medium text-primary' : 'border-subtle text-secondary hover:text-primary'
      }`}
    >
      <span className="flex h-[44px] w-[72px] items-center justify-center overflow-hidden rounded-[5px] bg-elevated">{children}</span>
      <span className="max-w-[72px] truncate">{label}</span>
    </button>
  )
}

// Camera background choice (CAM-09): none, two blurs, built-in backgrounds and
// the user's own picture.
export function CameraBackgroundPicker({ value, picture, hasCustom, onChange, onChooseCustom, error, disabled }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="text-[13px] text-secondary">Background</div>
      <div role="group" aria-label="Camera background" className="flex flex-wrap gap-1.5">
        <Tile label="None" selected={value === 'none'} onClick={() => onChange('none')} disabled={disabled}>
          <Ban size={18} aria-hidden="true" />
        </Tile>
        <Tile label="Blur" selected={value === 'blur'} onClick={() => onChange('blur')} disabled={disabled}>
          <span className="h-full w-full bg-gradient-to-br from-slate-500 to-slate-700 blur-[2px]" />
        </Tile>
        <Tile label="Strong blur" selected={value === 'blur-strong'} onClick={() => onChange('blur-strong')} disabled={disabled}>
          <span className="h-full w-full bg-gradient-to-br from-slate-400 to-slate-800 blur-[5px]" />
        </Tile>
        {BUILT_IN_BACKGROUNDS.map((b) => (
          <Tile key={b.id} label={b.label} selected={value === b.id} onClick={() => onChange(b.id)} disabled={disabled}>
            <Thumbnail id={b.id} />
          </Tile>
        ))}
        <Tile
          label={hasCustom ? 'Your picture' : 'Add picture'}
          selected={value === 'custom'}
          onClick={() => (hasCustom ? onChange('custom') : onChooseCustom())}
          disabled={disabled}
        >
          {picture ? <img src={picture} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={18} aria-hidden="true" />}
        </Tile>
      </div>
      {hasCustom && (
        <button type="button" onClick={onChooseCustom} disabled={disabled} className="self-start text-[12px] text-accent hover:underline">
          Choose a different picture…
        </button>
      )}
      {error && <p className="m-0 text-[12px] text-warning">! {error}</p>}
      {value !== 'none' && !error && (
        <p className="m-0 text-[12px] text-muted">Works on this computer only; nothing is uploaded. Uses more processor time while recording.</p>
      )}
    </div>
  )
}
