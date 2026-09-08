import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from '@/app/App'
import { applyStoredFormat } from '@/hooks/useFormatPreferences'
import { applyStoredTheme } from '@/hooks/useTheme'

// This browser's copy of the preferences (theme default: follow the OS); Layout keeps them in sync.
applyStoredTheme()
applyStoredFormat()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
