import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/red-hat-mono'
import '@fontsource-variable/red-hat-text'
import { App } from './app/App'
import './app/gaya.css'
import './app/cetak.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
