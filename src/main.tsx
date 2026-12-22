import '@fontsource-variable/manrope'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { registerApp } from './components/registerApp'
import { showToast } from './components/Toast'
import { addStarterActivities } from './db/sport'
import { addStarterFoods } from './db/starterFoods'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

registerApp()
Promise.all([addStarterFoods(), addStarterActivities()])
  .catch(() => showToast("Couldn't add the starter lists. Reopen the app to try again."))

// Ask the browser not to clear our data when the phone runs low on space. It may say no.
void navigator.storage?.persist?.().catch(() => false)
