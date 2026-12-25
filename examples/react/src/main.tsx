import { createRoot } from 'react-dom/client'
import { SettingsPanel } from './SettingsPanel'
import type { Settings } from './settings'
import './main.css'

function saveSettings(values: Settings) {
  console.info('Settings saved', values)
}

createRoot(document.getElementById('root')!).render(<SettingsPanel onSave={saveSettings} />)
