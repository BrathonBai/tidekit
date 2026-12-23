import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/jetbrains-mono'
import './styles-v2.css'
import './admin.css'
import AdminPage from './pages/AdminPage'

document.documentElement.dataset.theme = 'light'
document.documentElement.style.background = 'var(--bg)'

createRoot(document.getElementById('admin-root')!).render(
  <StrictMode>
    <AdminPage />
  </StrictMode>,
)
