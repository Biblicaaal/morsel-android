import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App as Android } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { BookOpen, ChartNoAxesColumn, Cherry, Plus, Target } from 'lucide-react'
import { emptyDiary, today, prettyDay, type Diary } from './food'
import { Log, type Start } from './log'
import { Dashboard, DatePicker, Goals, Library, NutrientView, Progress, Week, Weigh } from './pages'
import { Calendar, Sheet } from './shared'
import './style.css'

const pages = ['Diary', 'Progress', 'My foods', 'Goals']
const icons = [BookOpen, ChartNoAxesColumn, Cherry, Target]
const key = 'morsel-diary-v1'
function App({ initial }: { initial: Diary }) {
  const [diary, set] = useState(initial)
  const [page, go] = useState(0)
  const [day, select] = useState(today)
  const [modal, show] = useState<Start | 'calendar' | 'nutrients' | 'weight' | null>(null)
  const [message, notify] = useState('')
  const lastDay = useRef(today())
  const timer = useRef<number>(undefined)
  const entries = diary.entries.filter((e) => e.day === day)
  const dates = new Set(diary.entries.map((e) => e.day))
  const close = () => show(null)
  function navigate(i: number) {
    close()
    go(i)
    window.scrollTo(0, 0)
  }
  function openCalendar() {
    show('calendar')
  }
  async function save(changes: Partial<Diary>, text: string) {
    const updated = { ...diary, ...changes }
    try {
      await Preferences.set({ key, value: JSON.stringify(updated) })
      set(updated)
      close()
      if (changes.entries) navigate(0)
      notify(text)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => notify(''), 2400)
    } catch {
      window.alert('Could not save to device storage. Check the available space and try again.')
    }
  }
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = today()
      if (lastDay.current !== now) {
        const old = lastDay.current
        if (!document.querySelector('dialog[open]')) {
          select((d) => (d === old ? now : d))
          lastDay.current = now
        }
      }
    }, 20000)
    return () => clearInterval(interval)
  }, [])
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listener = Android.addListener('backButton', () => {
      const dialog = document.querySelector('dialog[open]')
      if (dialog) dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
      else if (page) navigate(0)
      else Android.minimizeApp()
    })
    return () => {
      listener.then((l) => l.remove())
    }
  }, [page])
  const dateButton = <DatePicker day={day} calendar={openCalendar} />
  return (
    <div className="shell">
      <header>
        <button
          className="brand"
          onClick={() => {
            navigate(0)
            select(today())
          }}
          aria-label="Morsel home"
        >
          <img src="/morsel.svg" alt="" />
          morsel
        </button>
        <div className="mobile">{page < 2 && dateButton}</div>
        <nav>
          {pages.map((name, i) => {
            const Icon = icons[i]
            return (
              <button
                key={name}
                className={'nav-tab nav-' + i}
                aria-current={page === i ? 'page' : undefined}
                onClick={() => navigate(i)}
              >
                <Icon />
                {name}
              </button>
            )
          })}
          <button className="add" aria-label="Add food" onClick={() => show({ step: 'add' })}>
            <Plus />
            <span>Add food</span>
          </button>
        </nav>
      </header>
      {!page && (
        <main className="home">
          <div className="date-row">
            <div className="desktop">
              {dateButton}
              <span>{day === today() ? prettyDay(day, true) : day.slice(0, 4)}</span>
            </div>
            <Week day={day} select={select} dates={dates} />
          </div>
          <Dashboard entries={entries} goals={diary.goals} open={show} all={() => show('nutrients')} />
        </main>
      )}
      {page === 1 && (
        <Progress diary={diary} day={day} select={select} openWeight={() => show('weight')} />
      )}
      {page === 2 && <Library diary={diary} open={show} />}
      {page === 3 && <Goals diary={diary} save={save} />}
      {modal === 'calendar' && (
        <Sheet title="Choose date" close={close}>
          <Calendar
            day={day}
            dates={dates}
            select={(date) => {
              select(date)
              close()
            }}
          />
        </Sheet>
      )}
      {modal === 'nutrients' && (
        <Sheet title={'Nutrients · ' + prettyDay(day)} close={close}>
          <NutrientView entries={entries} goals={diary.goals} edit={() => navigate(3)} />
        </Sheet>
      )}
      {modal === 'weight' && (
        <Sheet title="Log weight" close={close}>
          <Weigh day={day} diary={diary} save={save} />
        </Sheet>
      )}
      {modal && typeof modal === 'object' && (
        <Log day={day} diary={diary} start={modal} close={close} save={save} />
      )}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </div>
  )
}

async function start() {
  const root = createRoot(document.getElementById('root')!)
  try {
    const { value } = await Preferences.get({ key })
    const diary: Diary = value ? JSON.parse(value) : emptyDiary()
    root.render(<App initial={diary} />)
  } catch {
    root.render(
      <main className="page">
        <h1>Couldn’t open your diary</h1>
        <p>Your stored diary hasn’t been changed. Check device storage and reopen Morsel.</p>
        <button className="primary" onClick={() => location.reload()}>
          Try again
        </button>
      </main>,
    )
  }
}
start()
