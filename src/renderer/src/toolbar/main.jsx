import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toolbar } from './Toolbar.jsx'
import '../theme/tokens.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Toolbar api={window.phcaptureToolbar} />
  </StrictMode>
)
