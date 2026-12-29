import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App, createQueryClient } from './App'
import './styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

createRoot(root).render(
  <StrictMode>
    {/* Move at once: a delayed move lets sign-out reach a protected screen first. */}
    <BrowserRouter useTransitions={false}>
      <App queryClient={createQueryClient()} />
    </BrowserRouter>
  </StrictMode>,
)
