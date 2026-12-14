import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { boot, place } from './api'
import { start } from './router'

// Load the catalog (seed today, Supabase later), read the starting route, then render.
boot().then(() => {
  start(id => !!place(id))
  createRoot(document.getElementById('root')).render(<App />)
})
