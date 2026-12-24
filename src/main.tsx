import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import './index.css'
import '@excalidraw/excalidraw'
import App from './App.tsx'
import { deepLink } from './shared/utils/deep-link'
import { isOverlayWindowMode } from './shared/utils/overlay-window'
import { installNativeThemeSync } from './shared/native/native-theme'
import { installNativeDeepLinkHandler } from './shared/native/native-deeplink'

deepLink.restoreParams()

if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('capacitor-native')
}

installNativeThemeSync()
installNativeDeepLinkHandler()

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => undefined)
  })
}

if (isOverlayWindowMode()) {
  document.documentElement.classList.add('overlay-window-mode')
  document.body.classList.add('overlay-window-mode')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
