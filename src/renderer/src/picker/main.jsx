import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ColorPicker } from './ColorPicker.jsx'
import '../theme/tokens.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ColorPicker api={window.phcaptureOverlay} />
  </StrictMode>
)
