import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RegionSelector } from './RegionSelector.jsx'
import '../theme/tokens.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RegionSelector api={window.phcaptureOverlay} />
  </StrictMode>
)
