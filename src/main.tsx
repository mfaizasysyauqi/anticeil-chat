import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import '@excalidraw/excalidraw'
import App from './App.tsx'
import { deepLink } from './shared/utils/deep-link'
import { isOverlayWindowMode } from './shared/utils/overlay-window'
import { installNativeThemeSync } from './shared/native/native-theme'

deepLink.restoreParams()
installNativeThemeSync()

if (isOverlayWindowMode()) {
  document.documentElement.classList.add('overlay-window-mode')
  document.body.classList.add('overlay-window-mode')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
