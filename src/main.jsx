import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { boot, place } from './api'
import { start } from './router'
import { installSprings } from './fx'
installSprings()
document.addEventListener('touchstart', () => {}, { passive: true }) // iOS Safari only applies :active when a touch listener exists

// Load the catalog (seed today, Supabase later), read the starting route, then render.
boot().then(() => {
  start(id => !!place(id))
  createRoot(document.getElementById('root')).render(<App />)
})
