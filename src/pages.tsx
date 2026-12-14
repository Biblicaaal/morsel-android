import { useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BookMarked,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Camera,
  Flame,
  Pencil,
  Plus,
  Scale,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { Art } from './art'
import {
  eaten,
  fmt,
  localDate,
  meals,
  normalize,
  number,
  nutrients,
  offset,
  prettyDay,
  serving,
  today,
  totals,
  valid,
  week,
  type Diary,
  type Entry,
} from './food'
import { SearchBox, useFoods, type Start } from './log'
import { Breakdown, Meter, Numeric, Shortcuts } from './shared'

export type Open = (s: Start) => void
export function DatePicker({ day, calendar }: { day: string; calendar: () => void }) {
  return (
    <button className="date-btn" onClick={calendar}>
      <CalendarDays size={18} />
      {day === today() ? 'Today' : prettyDay(day)}
      <ChevronDown size={16} />
    </button>
  )
}
export function Week({
  day,
  select,
  dates,
}: {
  day: string
  select: (d: string) => void
  dates: Set<string>
}) {
  return (
    <div className="week">
      <button className="icon" onClick={() => select(offset(day, -7))} aria-label="Previous week">
        <ChevronLeft />
      </button>
      {week(day).map((d) => (
        <button
          key={d}
          aria-label={prettyDay(d, true)}
          className={'day ' + (dates.has(d) ? 'marked ' : '') + (d === today() ? 'current' : '')}
          aria-pressed={day === d}
          onClick={() => select(d)}
        >
          <small>{localDate(d).toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3)}</small>
          <b>{Number(d.slice(-2))}</b>
        </button>
      ))}
      <button className="icon" onClick={() => select(offset(day, 7))} aria-label="Next week">
        <ChevronRight />
      </button>
    </div>
  )
}
const colors = ['', '#ff7a64', '#efb344', '#73b579']
export function Dashboard({
  entries,
  goals,
  open,
  all,
}: {
  entries: Entry[]
  goals: number[]
  open: Open
  all: () => void
}) {
  const n = totals(entries)
  const consumed = Math.round(n[0] ?? 0)
  const left = goals[0] - consumed
  const missing = nutrients.map((_, i) => entries.some((entry) => entry.food.n[i] == null))
  return (
    <div className="dashboard">
      <div className="overview">
        <div className="hero">
          <img src="/bowl.svg" alt="" draggable={false} />
          <div className="hero-copy">
            <div className="hero-top">
              <Flame size={19} strokeWidth={1.9} fill="#ffae66" color="#ffae66" />
              {left < 0 ? 'Over goal' : 'Calories left'}
            </div>
            <div className="big">
              {fmt(Math.abs(left))}
              <span>kcal</span>
            </div>
            <Meter value={consumed} goal={goals[0]} color={left < 0 ? '#ff8776' : '#ffab72'} />
            <div className="goal-line">
              <b>{fmt(consumed)}</b> eaten <i /> <b>{fmt(goals[0])}</b> goal
            </div>
          </div>
        </div>
        <div className="macro-box panel">
          <div className="macros">
            {[1, 2, 3].map((i) => (
              <div key={i}>
                <div className="macro-name">
                  <Art name={nutrients[i][0]} />
                  {nutrients[i][0]}
                </div>
                <div className="macro-value">
                  <b>
                    {n[i] === null ? '—' : fmt(n[i]!, 1)}
                    {missing[i] && n[i] !== null ? '*' : ''}
                  </b>{' '}
                  / {fmt(goals[i], 1)} g
                </div>
                <Meter value={n[i] ?? 0} goal={goals[i]} color={colors[i]} />
              </div>
            ))}
          </div>
          <button className="row all" onClick={all}>
            <SlidersHorizontal size={16} />
            All nutrients & vitamins
            <ChevronRight size={17} />
          </button>
        </div>
        {missing.slice(1, 4).some(Boolean) && (
          <p className="hint">* Some entries have incomplete macros.</p>
        )}
      </div>
      <div className="journal">
        <div className="heading">
          <h2>Food diary</h2>
          <div className="mobile quick">
            <button className="snap" aria-label="Snap meal" onClick={() => open({ step: 'photo' })}>
              <Camera size={19} />
            </button>
            <button className="ask" onClick={() => open({ step: 'describe' })}>
              <Sparkles size={17} />
              Ask AI
            </button>
          </div>
        </div>
        <div className="desktop">
          <Shortcuts open={(step) => open({ step })} />
        </div>
        <div className="meals">
          {meals.map((meal, i) => {
            const list = entries.filter((e) => e.meal === i)
            const kcal = totals(list)[0] ?? 0
            return (
              <section className="meal panel" key={meal}>
                <button
                  className="meal-add"
                  onClick={() => open({ step: 'add', meal: i })}
                  aria-label={'Add to ' + meal}
                >
                  <span className={'meal-art art-' + i}>
                    <Art name={meal} />
                  </span>
                  <div>
                    <h3>{meal}</h3>
                    <p>{fmt(kcal)} kcal</p>
                  </div>
                  <span className="round-add">
                    <Plus size={20} />
                  </span>
                </button>
                {!!list.length && (
                  <div className="logged">
                    {list.map((entry) => (
                      <button
                        className="row"
                        key={entry.id}
                        onClick={() => open({ step: 'portion', entry })}
                      >
                        <div>
                          <b>{entry.food.name}</b>
                          <small>
                            {serving(entry.amount, entry.food.unit)}
                            {entry.food.source.includes('estimate') ? ' · AI' : ''}
                          </small>
                        </div>
                        <span>{fmt(eaten(entry)[0]!)} kcal</span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export function NutrientView({
  entries,
  goals,
  edit,
}: {
  entries: Entry[]
  goals: number[]
  edit: () => void
}) {
  const missing = nutrients.map((_, i) => entries.some((e) => e.food.n[i] == null))
  return (
    <>
      <div className="row">
        <p>Daily totals / goals</p>
        <button className="text-btn" onClick={edit}>
          Edit goals
        </button>
      </div>
      {missing.some(Boolean) && (
        <p className="notice">* Some values are missing. Totals include known amounts only.</p>
      )}
      <Breakdown values={totals(entries)} goals={goals} missing={missing} />
    </>
  )
}

export function Library({ diary, open }: { diary: Diary; open: Open }) {
  const [query, set] = useState('')
  const db = useFoods()
  const list = diary.foods.filter((f) => normalize(f.name).includes(normalize(query)))
  return (
    <main className="page">
      <div className="heading">
        <h1>My foods</h1>
        <button className="primary compact" onClick={() => open({ step: 'create', library: true })}>
          <Plus size={18} />
          Create food
        </button>
      </div>
      <SearchBox value={query} set={set} placeholder="Search my foods" />
      <div className="panel padded">
        {list.length ? (
          list.map((food) => (
            <div className="row saved" key={food.id}>
              <button className="option" onClick={() => open({ step: 'portion', food })}>
                <div>
                  <b>{food.name}</b>
                  <small>
                    {serving(food.base, food.unit)} · {fmt(food.n[0]!)} kcal · {food.source}
                  </small>
                </div>
                <span className="round-add">
                  <Plus size={19} />
                </span>
              </button>
              <button
                className="icon"
                aria-label={'Edit ' + food.name}
                onClick={() => open({ step: 'form', food, library: true })}
              >
                <Pencil size={17} />
              </button>
            </div>
          ))
        ) : (
          <div className="empty">
            <BookMarked />
            <h2>{query ? 'No saved matches' : 'Save your go-to foods'}</h2>
            <p>
              {query
                ? 'Try a shorter search.'
                : 'Create a food or save one when you log it. Tap a saved food to add it to your diary.'}
            </p>
            {!query && <Shortcuts open={(step) => open({ step, library: true })} />}
          </div>
        )}
      </div>
      <button className="secondary" onClick={() => open({ step: 'add' })}>
        <CirclePlus size={18} />
        Browse {db.length ? fmt(db.length) + ' ' : ''}USDA foods
      </button>
    </main>
  )
}
export function Goals({
  diary,
  save,
}: {
  diary: Diary
  save: (data: Partial<Diary>, message: string) => void
}) {
  const [goals, set] = useState(diary.goals.map(String))
  const [target, weight] = useState(diary.target?.toString() || '')
  const invalid = goals.some((s) => !valid(s)) || (!!target && !valid(target))
  function fields(start: number, stop: number) {
    return nutrients.slice(start, stop).map(([name, unit], j) => {
      const i = j + start
      return (
        <Numeric
          key={name}
          label={name}
          value={goals[i]}
          set={(s) => set(goals.map((value, k) => (k === i ? s : value)))}
          unit={unit}
          invalid={!valid(goals[i])}
        />
      )
    })
  }
  return (
    <main className="page">
      <h1>Daily goals</h1>
      <p>
        These starting values are examples. Set your own daily targets and limits to suit your needs.
      </p>
      <div className="panel padded">
        <h3>Calories & macros</h3>
        <div className="pair">{fields(0, 4)}</div>
      </div>
      <details className="panel padded">
        <summary>Fiber, sugars & other nutrients</summary>
        <div className="pair">
          {fields(4, 13)}
          {fields(21, 22)}
        </div>
      </details>
      <details className="panel padded">
        <summary>Vitamins</summary>
        <div className="pair">{fields(13, 21)}</div>
      </details>
      <div className="panel padded">
        <Numeric
          label="Goal weight (optional)"
          unit="kg"
          value={target}
          set={weight}
          invalid={!!target && !valid(target)}
        />
      </div>
      {invalid && <p role="alert">Goals must be positive numbers.</p>}
      <button
        disabled={invalid}
        className="primary"
        onClick={() =>
          save({ goals: goals.map(number), target: target ? number(target) : undefined }, 'Goals saved')
        }
      >
        Save goals
      </button>
      <p className="hint">
        Changes apply across all dates. Sugar, saturated fat and sodium are limits. Estimates can be
        inaccurate, especially for mixed dishes.
      </p>
      <details>
        <summary>About Morsel & privacy</summary>
        <p>
          Your diary is stored locally. Uninstalling clears it. Food photos are processed on your device
          and are not saved in your diary.
        </p>
        <p>
          Nutrition references come from USDA FoodData Central, FNDDS. Morsel uses MiniLM for text, CLIP
          for photos and Tesseract for English labels. Always verify amounts, especially for medical or
          dietary restrictions.
        </p>
        <Notices />
      </details>
    </main>
  )
}
export function Progress({
  diary,
  day,
  select,
  openWeight,
}: {
  diary: Diary
  day: string
  select: (d: string) => void
  openWeight: () => void
}) {
  const days = week(day)
  const data = days.map((date) => {
    const entries = diary.entries.filter((e) => e.day === date)
    return { date, has: !!entries.length, kcal: totals(entries)[0] ?? 0 }
  })
  const goal = diary.goals[0]
  const max = Math.max(goal, ...data.map((d) => d.kcal)) * 1.18
  const count = data.filter((d) => d.has).length
  const weights = Object.entries(diary.weights).sort(([a], [b]) => b.localeCompare(a))
  const latest = weights[0]?.[1]
  const diff = latest - weights[weights.length - 1]?.[1]
  return (
    <main className="page">
      <h1>Progress</h1>
      <div className="panel padded">
        <div className="row">
          <button className="icon" onClick={() => select(offset(day, -7))} aria-label="Previous week">
            <ChevronLeft />
          </button>
          <h3>
            {prettyDay(days[0])} – {prettyDay(days[6], true)}
          </h3>
          <button className="icon" onClick={() => select(offset(day, 7))} aria-label="Next week">
            <ChevronRight />
          </button>
        </div>
        <div className="stat">
          <b>{count ? fmt(data.reduce((a, b) => a + b.kcal, 0) / count) : '—'}</b> kcal / logged day
        </div>
        <p>
          {count} of 7 days logged · {fmt(goal)} kcal goal
        </p>
        <div className="chart">
          <div className="goal-mark" style={{ bottom: (goal * 100) / max + '%' }} />
          {data.map(({ date, has, kcal }) => (
            <button key={date} onClick={() => select(date)} aria-pressed={day === date}>
              <span>{has ? fmt(kcal) : '–'}</span>
              <div className={kcal > goal ? 'over' : ''} style={{ height: (100 * kcal) / max + '%' }} />
              <small>{localDate(date).toLocaleString('en-US', { weekday: 'short' })}</small>
            </button>
          ))}
        </div>
        <p>
          {prettyDay(day)} ·{' '}
          {data.find((d) => d.date === day)?.has
            ? fmt(data.find((d) => d.date === day)!.kcal) + ' kcal'
            : 'No entries'}
        </p>
      </div>
      <div className="panel padded">
        <div className="row">
          <h2>Weight</h2>
          <button className="text-btn" onClick={openWeight}>
            <Scale size={17} />
            Log weight
          </button>
        </div>
        <div className="stat">
          <b>{latest ? fmt(latest, 2) : '—'}</b> kg{' '}
          {diary.target ? ' · Goal ' + fmt(diary.target, 2) + ' kg' : ''}
        </div>
        {weights.length > 1 && diff !== 0 && (
          <p className="delta">
            {diff < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
            {fmt(Math.abs(diff), 2)} kg {diff < 0 ? 'down' : 'up'} since{' '}
            {prettyDay(weights[weights.length - 1][0])}
          </p>
        )}
        {!weights.length && <p>Record your first weigh-in to see changes over time.</p>}
        {weights.map(([date, value]) => (
          <button
            key={date}
            className="option"
            onClick={() => {
              select(date)
              openWeight()
            }}
          >
            {prettyDay(date, true)}
            <b>{fmt(value, 2)} kg</b>
          </button>
        ))}
      </div>
    </main>
  )
}
export function Weigh({
  day,
  diary,
  save,
}: {
  day: string
  diary: Diary
  save: (data: Partial<Diary>, message: string) => void
}) {
  const [date, set] = useState(day)
  const [value, change] = useState(String(diary.weights[day] ?? ''))
  const weights = { ...diary.weights }
  return (
    <>
      <label className="field">
        Date
        <input
          type="date"
          value={date}
          onChange={(e) => {
            set(e.target.value)
            change(String(diary.weights[e.target.value] ?? ''))
          }}
        />
      </label>
      <Numeric label="Weight" unit="kg" value={value} set={change} placeholder="0.0" />
      <button
        className="primary"
        disabled={!valid(value) || !date}
        onClick={() => save({ weights: { ...weights, [date]: number(value) } }, 'Weight saved')}
      >
        {weights[date] ? 'Update weight' : 'Save weight'}
      </button>
      {!!weights[date] && (
        <button
          className="danger"
          onClick={() => {
            delete weights[date]
            save({ weights }, 'Weigh-in removed')
          }}
        >
          Remove weigh-in
        </button>
      )}
    </>
  )
}
function Notices() {
  const [text, set] = useState('')
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !text)
          fetch('/notices.txt')
            .then((r) => r.text())
            .then(set)
      }}
    >
      <summary>Open source notices</summary>
      <pre>{text}</pre>
    </details>
  )
}
