import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// fonts are bundled with the site (SIL Open Font License, see node_modules/@fontsource/*/LICENSE)
import '@fontsource/mansalva/400.css'
import '@fontsource/cormorant-upright/500.css'
import '@fontsource/cormorant-upright/600.css'
import '@fontsource/gaegu/700.css'
import '@fontsource/gowun-batang/400.css'
import '@fontsource/gowun-batang/700.css'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
