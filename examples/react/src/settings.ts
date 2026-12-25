export const settings = [
  { key: 'backgroundMusic', label: 'Background Music', disabled: false },
  { key: 'soundEffects', label: 'Sound Effects', disabled: false },
  { key: 'notifications', label: 'Notifications', disabled: false },
  // Display-only examples do not add preferences to the saved settings.
  { label: 'Auto Save', checked: true, disabled: true },
  { label: 'Cloud Sync', checked: false, disabled: true },
  { key: 'developerMode', label: 'Developer Mode', disabled: true },
] as const

type Setting = Extract<(typeof settings)[number], { key: string }>
export type Settings = Record<Setting['key'], boolean> & {
  profileName: string
  email: boolean
  sms: boolean
  mono: boolean
  volume: number
  balance: number
  rangeStart: number
  rangeEnd: number
  timerMinutes: number
  timerSeconds: number
}

export const defaults: Settings = {
  profileName: 'Player 1',
  email: true,
  sms: false,
  mono: false,
  volume: 60,
  balance: -20,
  rangeStart: 20,
  rangeEnd: 80,
  timerMinutes: 0,
  timerSeconds: 0,
  backgroundMusic: true,
  soundEffects: true,
  notifications: false,
  developerMode: false,
}
