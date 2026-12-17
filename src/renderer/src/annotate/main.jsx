import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AnnotationOverlay } from './AnnotationOverlay.jsx'
import '../theme/tokens.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AnnotationOverlay api={window.phcaptureAnnotate} />
  </StrictMode>
)
