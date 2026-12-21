import { useId } from 'react'

// The PhCapture app icon (assets/brand/phcapture-icon.svg): a white P inside
// capture corners on a purple tile. Brand colours, the same in both themes.
export function Logo({ size = 30 }) {
  const gradient = `phc-logo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2E1247" />
          <stop offset="1" stopColor="#5B1F7E" />
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" rx="228" fill={`url(#${gradient})`} />
      <g transform="translate(512 512) scale(1.28) translate(-512 -512)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M300 380V320Q300 300 320 300H380M644 300H704Q724 300 724 320V380M724 644V704Q724 724 704 724H644M380 724H320Q300 724 300 704V644"
          stroke="#C9A5F0"
          strokeWidth="36"
        />
        <path d="M442 630V394H545A72 72 0 0 1 545 538H442" stroke="#FFFFFF" strokeWidth="50" />
        <circle cx="622" cy="622" r="26" fill="#C9A5F0" />
      </g>
    </svg>
  )
}
