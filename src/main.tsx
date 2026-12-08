import { createRoot } from 'react-dom/client'
import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import './styles/shell.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<App />)
