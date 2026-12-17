import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Hud } from './Hud.jsx'
import '../theme/tokens.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Hud api={window.phcaptureHud} />
  </StrictMode>
)
