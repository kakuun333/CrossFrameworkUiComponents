import { useState, useSyncExternalStore } from 'react'
import { BottomSheet } from './components/BottomSheet'
import { CoverGallery, CoverGrid } from './CoverGallery'
import { Button } from './components/Button'
import { ExtendedFab } from './components/ExtendedFab'
import { ProgressIndicator } from './components/ProgressIndicator'
import { DatePicker } from './components/DatePicker'
import { Lists } from './components/Lists'
import musicNote from '../../../skills/cross-framework-ui-components/assets/icons/music-note.svg'
import info from '../../../skills/cross-framework-ui-components/assets/icons/info.svg'
import { ScrollView } from './components/ScrollView'
import { Scrollbar } from './components/Scrollbar'
import { SplitButton } from './components/SplitButton'
import { IconButton } from './components/IconButton'
import { FabMenu } from './components/FabMenu'
import { FloatingActionButton } from './components/FloatingActionButton'
import { SideSheet } from './components/SideSheet'
import demosIcon from '../../../skills/cross-framework-ui-components/assets/icons/widgets.svg'
import linkIcon from '../../../skills/cross-framework-ui-components/assets/icons/link.svg'
import { Card } from './components/Card'
import { Checkbox } from './components/Checkbox'
import { Dialog } from './components/Dialog'
import { NavigationRail } from './components/NavigationRail'
import { RadioButton } from './components/RadioButton'
import { Slider } from './components/Slider'
import { Snackbar } from './components/Snackbar'
import { ScrollField } from './components/ScrollField'
import { TimePicker } from './components/TimePicker'
import { ExposedDropdownMenu } from './components/ExposedDropdownMenu'
import { Search } from './components/Search'
import tuneIcon from '../../../skills/cross-framework-ui-components/assets/icons/tune.svg'
import globeIcon from '../../../skills/cross-framework-ui-components/assets/icons/globe.svg'
import { Image } from './components/Image'
import { Switch } from './components/Switch'
import { TooltipButton } from './components/Tooltip'
import { TextField } from './components/TextField'
import { VerticalMenuButton } from './components/VerticalMenu'
import settingsIcon from '../../../skills/cross-framework-ui-components/assets/icons/settings.svg'
import checkIcon from '../../../skills/cross-framework-ui-components/assets/icons/check.svg'
import restoreIcon from '../../../skills/cross-framework-ui-components/assets/icons/restore.svg'
import personIcon from '../../../skills/cross-framework-ui-components/assets/icons/person.svg'
import { defaults, settings, type Settings } from './settings'
import styles from './SettingsPanel.module.css'

const searchPages = {
  profile: ['Profile name', 'Email', 'SMS'],
  audio: ['Audio mode', 'Volume', 'Balance', 'Range', 'Sleep timer'],
  home: ['Background Music', 'Sound Effects', 'Notifications', 'Auto Save', 'Cloud Sync', 'Developer Mode'],
}
const allSettings = Object.values(searchPages).flat()

type Channels = Pick<Settings, 'email' | 'sms'>
type Profile = Channels & Pick<Settings, 'profileName'>
const projectActions = [
  { id: 'save', label: 'Save changes', icon: checkIcon },
  { id: 'copy', label: 'Save a copy', icon: restoreIcon, disabled: true },
  { id: 'edit', label: 'Edit profile', icon: personIcon },
  { id: 'demos', label: 'Demos', icon: demosIcon },
  { id: 'reset', label: 'Reset settings', icon: settingsIcon, dividerBefore: true },
]

function ChannelChoices({ email, sms, disabled, onChange }: Channels & {
  disabled: boolean
  onChange: (channels: Channels) => void
}) {
  return (
    <div className={styles.channels}>
      <label>
        <Checkbox
          accessibleName="All channels"
          checked={email && sms}
          indeterminate={email !== sms}
          disabled={disabled}
          onCheckedChanged={({ checked }) => onChange({ email: checked, sms: checked })}
        />
        All
      </label>
      <label>
        <Checkbox accessibleName="Email" checked={email} disabled={disabled}
          onCheckedChanged={({ checked }) => onChange({ email: checked, sms })} />
        Email
      </label>
      <label>
        <Checkbox accessibleName="SMS" checked={sms} disabled={disabled}
          onCheckedChanged={({ checked }) => onChange({ email, sms: checked })} />
        SMS
      </label>
    </div>
  )
}

function DropdownDemo() {
  const [size, setSize] = useState('medium')
  const [city, setCity] = useState('taipei')
  const options = (labels: string[]) => labels.map(label => ({ id: label.toLowerCase().replaceAll(' ', '_'), label }))
  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <ExposedDropdownMenu label="Size" items={options(['Small', 'Medium', 'Large'])}
        selectedId={size} onSelectedIdChanged={({ selectedId }) => setSize(selectedId)} />
      <ExposedDropdownMenu label="City" mode="editable" items={options(['London', 'New York', 'Paris', 'Taipei', 'Tokyo'])}
        selectedId={city} onSelectedIdChanged={({ selectedId }) => setCity(selectedId)} />
    </div>
  )
}

const tracks = [
  ['Blue hour', 'Ambient', '3:42'],
  ['Daybreak', 'Acoustic', '2:54'],
  ['Far from home', 'Folk', '4:12'],
  ['First light', 'Ambient', '4:05'],
  ['Low tide', 'Piano', '3:20'],
  ['Night train', 'Jazz', '5:06'],
  ['Open sky', 'Acoustic', '3:48'],
  ['Rainfall', 'Piano', '2:56'],
  ['Still water', 'Ambient', '4:15'],
  ['The crossing', 'Folk', '3:31'],
].map(([headline, supportingText, trailingText]) => ({
  id: headline, headline, supportingText, trailingText, leadingIcon: musicNote,
  actionIcon: info, actionLabel: headline + ' details',
}))

function TimeDemo() {
  const [time, setTime] = useState({ hour: 9, minute: 30 })
  const [draft, setDraft] = useState<typeof time | null>(null)
  const [valid, setValid] = useState(true)
  const [day, setDay] = useState(false)
  const format = day ? 'twenty_four_hour' : 'twelve_hour'
  return (
    <section aria-label="Time pickers">
      <h2>Time pickers</h2>
      <div className={styles.row}>24-hour clock
        <Switch accessibleName="24-hour clock" checked={day} onCheckedChanged={({ checked }) => setDay(checked)} />
      </div>
      <TimePicker {...time} format={format} accessibleName="Start time" onTimeChanged={setTime} />
      <Button label="Open dial" onActivated={() => { setValid(true); setDraft(time) }} />
      <p>Numeric input · disabled</p>
      <TimePicker {...time} format={format} variant="input" disabled accessibleName="Disabled time" />
      {draft && <Dialog open title="Select time" confirmLabel="OK" confirmDisabled={!valid}
        onConfirmed={() => { setTime(draft); setDraft(null) }} onDismissed={() => setDraft(null)}>
        <TimePicker {...draft} variant="dial" format={format} orientation="horizontal"
          onTimeChanged={setDraft} onValidityChanged={setValid} />
      </Dialog>}
    </section>
  )
}

function ScrollDemo({ notify }: { notify: (message: string) => void }) {
  const [playlist, setPlaylist] = useState(tracks)
  const [segmented, setSegmented] = useState(false)
  const [selected, setSelected] = useState('')
  return (
    <>
      <div className={styles.row}>Segmented lists
        <Switch accessibleName="Segmented lists" checked={segmented}
          onCheckedChanged={({ checked }) => setSegmented(checked)} />
      </div>
      <ScrollView accessibleName="Playlist" scrollbarPlacement="reserved" className={styles.playlist}>
        <Lists items={playlist} reorderable variant={segmented ? 'segmented' : 'standard'} selectedId={selected}
          onItemReordered={({ fromIndex, toIndex }) => {
            const next = [...playlist]
            const [track] = next.splice(fromIndex, 1)
            next.splice(toIndex, 0, track)
            setPlaylist(next)
          }}
          onItemActivated={({ itemId }) => setSelected(itemId)}
          onActionActivated={({ itemId }) => {
            const track = tracks.find(item => item.id === itemId)!
            notify([track.headline, track.supportingText, track.trailingText].join(' · '))
          }} />
      </ScrollView>
      <p>Mixes</p>
      <ScrollView direction="horizontal" accessibleName="Mixes" scrollbarPlacement="reserved" style={{ height: 88 }}>
        <div className={styles.mixes}>
          {['Focus', 'Chill', 'Drive', 'Relax', 'Jazz', 'Piano', 'Sleep'].map(mix => <span key={mix}>{mix}</span>)}
        </div>
      </ScrollView>
      <p>Disabled</p>
      <Scrollbar orientation="horizontal" disabled position={.4} />
    </>
  )
}

function ProgressDemo() {
  const [percent, setPercent] = useState(65)
  const [indeterminate, setIndeterminate] = useState(false)
  const [wavy, setWavy] = useState(true)
  const options = { progress: percent / 100, indeterminate, wavy }
  return (
    <>
      <div className={styles.progressDemo}>
        <div>Downloading covers{!indeterminate && `   ${Math.round(percent)}%`}</div>
        <ProgressIndicator {...options} accessibleName="Downloading covers" />
        <div className={styles.sync}>
          <ProgressIndicator {...options} variant="circular" accessibleName="Syncing settings" />
          Syncing settings
        </div>
        <Slider accessibleName="Demo progress" value={percent} disabled={indeterminate}
          onValueChanged={({ value }) => setPercent(value)} />
        <div className={styles.row}>Indeterminate
          <Switch accessibleName="Indeterminate" checked={indeterminate}
            onCheckedChanged={({ checked }) => setIndeterminate(checked)} />
        </div>
        <div className={styles.row}>Wavy track
          <Switch accessibleName="Wavy track" checked={wavy}
            onCheckedChanged={({ checked }) => setWavy(checked)} />
        </div>
      </div>
    </>
  )
}

const narrowWindow = window.matchMedia('(width < 840px)')
function observeWidth(update: () => void) {
  narrowWindow.addEventListener('change', update)
  return () => narrowWindow.removeEventListener('change', update)
}

function Demos({ onEdit, onTimer, notify }: { onEdit: () => void, onTimer: () => void, notify: (message: string) => void }) {
  const Sheet = useSyncExternalStore(observeWidth, () => narrowWindow.matches) ? BottomSheet : SideSheet
  const [selected, setSelected] = useState<string[]>([])
  const [date, setDate] = useState('')
  const [open, setOpen] = useState(false)
  const [modal, setModal] = useState(false)
  const [details, setDetails] = useState(false)
  return (
    <div className={styles.demos}>
      <header className={styles.demoHeader}>
        <h1 className={styles.title}>Component demos</h1>
        <Button color="outlined" label="Edit profile" onActivated={onEdit} />
        <Button color="outlined" label="Sleep timer" onActivated={onTimer} />
      </header>
      <div className={styles.demoColumns}>
        <div>
          <section aria-label="Cover grid">
            <h2>Cover grid</h2>
            <CoverGrid selected={selected} onSelection={setSelected} />
          </section>
          <section aria-label="Dropdown menus">
            <h2>Dropdown menus</h2>
            <DropdownDemo />
          </section>
          <section aria-label="Sheets">
            <h2>Sheets</h2>
            <p>Review your cover selection in a side or bottom sheet.</p>
            <Button label="Open sheet" onActivated={() => {
              setModal(false)
              setDetails(false)
              setOpen(true)
            }} />
          </section>
          <section aria-label="Date pickers">
            <h2>Date pickers</h2>
            {(['docked', 'modal', 'modal_input'] as const).map((variant, index) =>
              <DatePicker key={variant} variant={variant} label={['Docked', 'Modal', 'Modal input'][index]}
                selectedDate={date} onSelectedDateChanged={({ selectedDate }) => setDate(selectedDate)} />)}
          </section>
        </div>
        <div>
          <section aria-label="Progress indicators">
            <h2>Progress indicators</h2>
            <ProgressDemo />
          </section>
          <section aria-label="Scroll views">
            <h2>Scroll views</h2>
            <ScrollDemo notify={notify} />
          </section>
          <TimeDemo />
        </div>
      </div>
      <Sheet open={open} variant={modal ? 'modal' : 'standard'}
        title={details ? 'Selected covers' : 'Cover selection'}
        showBack={details} onBackRequested={() => setDetails(false)}
        actionLabel={modal ? 'Show alongside' : 'Focus mode'}
        onActionActivated={() => setModal(!modal)} onDismissed={() => setOpen(false)}>
        {details ? (
          <p>{selected.length ? selected.map(id => 'Cover ' + (Number(id.slice(6)) + 1)).join(', ')
            : 'Select covers in the grid to see them here.'}</p>
        ) : (
          <>
            <p>{selected.length} selected</p>
            <Button label="View details" color="outlined" onActivated={() => setDetails(true)} />
          </>
        )}
      </Sheet>
    </div>
  )
}

export function SettingsPanel({ onSave }: { onSave: (values: Settings) => void }) {
  const [values, setValues] = useState(defaults)
  const [quickActions, setQuickActions] = useState(false)
  const [dialog, setDialog] = useState<'reset' | Profile | null>(null)
  function editProfile() {
    setDialog({ profileName: values.profileName, email: values.email, sms: values.sms })
  }
  const [bookmarked, setBookmarked] = useState(false)
  const [notice, setNotice] = useState({ id: 0, message: '', retry: false })
  function notify(message: string, retry = false) {
    setNotice(current => ({ id: current.id + 1, message, retry }))
  }
  function save() {
    onSave({ ...values })
    notify('Settings saved')
  }
  function activateProjectAction({ itemId }: { itemId: string }) {
    if (itemId === 'save') save()
    if (itemId === 'demos') navigate('demos')
    if (itemId === 'reset') setDialog('reset')
    if (itemId === 'edit') editProfile()
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText('https://m3.material.io/components/icon-buttons/overview')
      notify('Link copied')
    } catch {
      notify('Copy failed', true)
    }
  }
  const [page, setPage] = useState('home')
  const [query, setQuery] = useState('')
  const [globalSearch, setGlobalSearch] = useState(true)
  const suggestions = globalSearch ? allSettings : searchPages[page as keyof typeof searchPages]
  function navigate(next: string) {
    setPage(next)
    setQuickActions(false)
    setQuery('')
    setGlobalSearch(next === 'home')
  }
  const [expanded, setExpanded] = useState(false)
  const [theme, setTheme] = useState('System')

  return (
    <main className={styles.window} data-theme={theme} data-page={page}>
      <NavigationRail
        selectedId={page} onSelectedIdChanged={({ selectedId }) => navigate(selectedId)}
        expanded={expanded} onExpandedChanged={({ expanded }) => setExpanded(expanded)}
      />
      {page === 'demos' ? (
        <Demos onEdit={editProfile} onTimer={() => navigate('audio')} notify={notify} />
      ) : (
      <div className={styles.panel}>
        <Card cornerRadius={16} padding={24} gap={24}>
          <header className={styles.header}>
            <h1 className={styles.title}>
              <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
                <filter id="tint-settings">
                  <feFlood floodColor="currentColor" />
                  <feComposite in2="SourceAlpha" operator="in" />
                </filter>
              </svg>
              <Image source={settingsIcon} altText="" width={30} height={30} />
              Example Project
            </h1>
            <div className={styles.appearance}>
              <VerticalMenuButton items={projectActions} onItemActivated={activateProjectAction} />
              <TooltipButton className={styles.help} aria-label="About themes" tooltip={{
                variant: 'rich', title: 'Appearance', actionLabel: 'Got it',
                text: 'System follows your device. Choose Light or Dark to keep a fixed theme for this session.',
              }} />
              <div className={styles.themes}>
                {['System', 'Light', 'Dark'].map(mode => (
                  <TooltipButton key={mode} aria-label={mode + ' theme'}
                    tooltip={{ text: mode === 'System' ? 'Follow the system theme' : `Use ${mode.toLowerCase()} theme` }}
                    aria-pressed={theme === mode} onClick={() => setTheme(mode)}>{mode}</TooltipButton>
                ))}
              </div>
            </div>
          </header>
          <Search
            variant={globalSearch ? 'app_bar' : 'bar'}
            placeholder={globalSearch ? 'Search all settings' : 'Search this page'}
            trailingIcon={globalSearch ? tuneIcon : globeIcon}
            trailingLabel={globalSearch ? 'Search this page' : 'Search all settings'}
            onTrailingActivated={() => { setGlobalSearch(!globalSearch); setQuery('') }}
            suggestions={suggestions} query={query}
            onQueryChanged={({ query }) => setQuery(query)}
            onSubmitted={({ query }) => {
              const match = suggestions.find(label => label.toLowerCase().includes(query.toLowerCase()))
              if (!match) return
              setQuery(match)
              const target = Object.entries(searchPages).find(([, labels]) => labels.includes(match))
              if (target) setPage(target[0])
            }}
          />
          {page === 'profile' && <CoverGallery onRefreshed={ok => notify(ok ? 'Covers refreshed' : 'Could not refresh covers')} />}
          <div key={page} className={styles.columns}>
            {[false, true].map(disabled => {
              const title = disabled ? 'Disabled' : 'Enabled'
              const audio = disabled ? defaults : values
              return (
                <section key={title} aria-label={title} className={styles.column}>
                  <h2>{title}</h2>
                  {page !== 'audio' && <>
                    {(['filled', 'outlined'] as const).map(variant => (
                      <TextField
                        key={variant}
                        label={variant === 'filled' ? 'Profile name · Filled' : 'Profile name · Outlined'}
                        placeholder="Enter a name"
                        variant={variant}
                        disabled={disabled}
                        value={values.profileName}
                        onValueChanged={({ value }) => setValues(current => ({ ...current, profileName: value }))}
                      />
                    ))}
                    <ChannelChoices
                      email={disabled ? defaults.email : values.email}
                      sms={disabled ? defaults.sms : values.sms}
                      disabled={disabled}
                      onChange={channels => setValues(current => ({ ...current, ...channels }))}
                    />
                  </>}
                  {page === 'home' && settings.filter(item => item.disabled === disabled).map(item => (
                    <div className={styles.row} key={item.label}>
                      <span>{item.label}</span>
                      <Switch
                        accessibleName={item.label}
                        checked={'key' in item ? values[item.key] : item.checked}
                        disabled={disabled}
                        onCheckedChanged={'key' in item ? ({ checked }) =>
                          setValues(current => ({ ...current, [item.key]: checked })) : undefined}
                      />
                    </div>
                  ))}
                  {page !== 'profile' && <>
                    <div role="radiogroup" aria-label="Audio mode" className={styles.channels}>
                      {['Stereo', 'Mono'].map(mode => (
                        <label key={mode}>
                          <RadioButton
                            name={`audio-${title}`}
                            accessibleName={mode}
                            selected={audio.mono === (mode === 'Mono')}
                            disabled={disabled}
                            onSelectedChanged={() => setValues(current => ({ ...current, mono: mode === 'Mono' }))}
                          />
                          {mode}
                        </label>
                      ))}
                    </div>
                    <div className={styles.sliders}>
                      <div>
                        <span>Volume</span>
                        <Slider
                          width={164} steps={9} disabled={disabled} accessibleName="Volume"
                          value={audio.volume}
                          onValueChanged={({ value }) => setValues(current => ({ ...current, volume: value }))}
                        />
                        <span>{audio.volume}%</span>
                      </div>
                      <div>
                        <span>Balance</span>
                        <Slider
                          width={164} steps={9} disabled={disabled} accessibleName="Balance"
                          variant="centered" minimum={-50} maximum={50} value={audio.balance}
                          onValueChanged={({ value }) => setValues(current => ({ ...current, balance: value }))}
                        />
                        <span>{audio.balance}</span>
                      </div>
                      <div>
                        <span>Range</span>
                        <Slider
                          width={164} steps={9} disabled={disabled} accessibleName="Range"
                          variant="range" startValue={audio.rangeStart} endValue={audio.rangeEnd}
                          onRangeChanged={({ startValue, endValue }) =>
                            setValues(current => ({ ...current, rangeStart: startValue, rangeEnd: endValue }))}
                        />
                        <span>{audio.rangeStart}–{audio.rangeEnd}</span>
                      </div>
                    </div>
                  </>}
                  {page === 'audio' && <div className={styles.timer} role="group" aria-label="Sleep timer">
                    <span>Sleep timer</span>
                    <div>
                      <ScrollField accessibleName="Minutes" disabled={disabled} size="medium"
                        value={audio.timerMinutes} maximum={999}
                        onValueChanged={({ value }) => setValues(current => ({ ...current, timerMinutes: value }))} />
                      min
                    </div>
                    <div>
                      <ScrollField accessibleName="Seconds" disabled={disabled} looping minDigits={2}
                        value={audio.timerSeconds}
                        onValueChanged={({ value }) => setValues(current => ({ ...current, timerSeconds: value }))} />
                      sec
                    </div>
                  </div>}
                  <div className={styles.actions}>
                    {page === 'audio' ? (
                      <SplitButton disabled={disabled} onActivated={save} onItemActivated={({ itemId }) => {
                        save()
                        setPage(itemId)
                        setQuery('')
                        setGlobalSearch(itemId === 'home')
                      }} />
                    ) : page === 'home' && <Button label="Save Changes" disabled={disabled} onActivated={save} />}
                    <IconButton label="Copy link" icon={linkIcon} color="standard" disabled={disabled}
                      onActivated={copyLink} />
                    <IconButton label="Bookmark settings" variant="toggle" color="tonal" disabled={disabled}
                      selected={disabled || bookmarked} onSelectedChanged={({ selected }) => setBookmarked(selected)} />
                  </div>
                </section>
              )
            })}
          </div>
        </Card>
      </div>
      )}
      {page === 'home' && <FloatingActionButton label="Edit profile"
        className={notice.message ? styles.aboveNotice : undefined} onActivated={editProfile} />}
      {page === 'profile' && (
        <div className={styles.profileAction + (notice.message ? ' ' + styles.aboveNotice : '')}>
          <ExtendedFab label="Save changes" onActivated={save} />
        </div>
      )}
      {page === 'audio' && <FabMenu expanded={quickActions} bottomInset={notice.message ? 80 : 16}
        onExpandedChanged={({ expanded }) => setQuickActions(expanded)} onItemActivated={activateProjectAction} />}
      <Snackbar messageId={notice.id} className={styles.notice} open={!!notice.message} message={notice.message}
        durationMs={notice.retry ? 0 : undefined} actionLabel={notice.retry ? 'Retry' : ''}
        onActionActivated={copyLink} onDismissed={() => notify('')} />
      {dialog === 'reset' ? (
        <Dialog open title="Reset settings?" confirmLabel="Reset"
          text="All settings will return to their defaults. You’ll lose any unsaved changes."
          onDismissed={() => setDialog(null)}
          onConfirmed={() => { setValues(defaults); setDialog(null) }} />
      ) : dialog && (
        <Dialog open variant="full_screen" title="Edit profile" confirmLabel="Apply" dismissLabel="Close"
          text="Choose a display name and how you’d like to receive notifications."
          confirmDisabled={!dialog.profileName}
          onDismissed={() => setDialog(null)}
          onConfirmed={() => { setValues(current => ({ ...current, ...dialog })); setDialog(null) }}>
          <div className={styles.profileEditor}>
            <TextField variant="outlined" label="Profile name" value={dialog.profileName}
              onValueChanged={({ value }) => setDialog({ ...dialog, profileName: value })} />
            <ChannelChoices email={dialog.email} sms={dialog.sms} disabled={false}
              onChange={channels => setDialog({ ...dialog, ...channels })} />
          </div>
        </Dialog>
      )}
    </main>
  )
}
