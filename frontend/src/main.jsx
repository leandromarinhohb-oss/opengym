import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { MOBILE } from './lib/mobile.js'
import { setLang } from './lib/i18n.js'
import { useStore } from './store/useStore.js'
import './index.css'

// Load the saved language before the first paint, so the app doesn't flash English first.
const render = () => createRoot(document.getElementById('root')).render(
  <StrictMode><App /></StrictMode>
)
setLang(useStore.getState().S.lang || 'en').then(render, render)

// Not in the mobile build: the native shell already serves everything from disk.
if (!MOBILE && 'serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {})
}
