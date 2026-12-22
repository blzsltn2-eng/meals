import '@fontsource-variable/manrope'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { showToast } from './components/Toast'
import { addStarterFoods } from './db/starterFoods'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

addStarterFoods().catch(() => showToast("Couldn't add the starter foods. Reopen the app to try again."))
