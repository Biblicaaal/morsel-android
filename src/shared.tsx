import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, ScanLine, Sparkles, X } from 'lucide-react'
import { fmt, localDate, meals, nutrients, offset, today, week, type Values } from './food'

export type Method = 'photo' | 'describe' | 'label'
export function Shortcuts({ open }: { open: (method: Method) => void }) {
  return (
    <div className="shortcuts">
      <button onClick={() => open('photo')}>
        <Camera />
        <span>Snap meal</span>
      </button>
      <button onClick={() => open('describe')}>
        <Sparkles />
        <span>Ask AI</span>
      </button>
      <button onClick={() => open('label')}>
        <ScanLine />
        <span>Scan label</span>
      </button>
    </div>
  )
}
export function Meter({ value, goal, color }: { value: number; goal: number; color?: string }) {
  return (
    <div className="meter">
      <div style={{ width: Math.min(100, (value * 100) / goal) + '%', backgroundColor: color }} />
    </div>
  )
}
export function Breakdown({
  values,
  goals,
  missing = [],
}: {
  values: Values
  goals?: number[]
  missing?: boolean[]
}) {
  return (
    <div className="breakdown">
      {nutrients.map(([label, unit], i) => {
        const n = values[i]
        return (
          <div key={label}>
            <div className="row">
              <span>
                {label}
                {missing[i] ? ' *' : ''}
              </span>
              <span>
                <b>{n === null ? '—' : fmt(n, i ? 2 : 0)}</b>
                {goals ? ' / ' + fmt(goals[i], 2) : ''} {unit}
              </span>
            </div>
            {goals && <Meter goal={goals[i]} value={n ?? 0} />}
          </div>
        )
      })}
    </div>
  )
}
export function Numeric({
  label,
  value,
  set,
  unit,
  invalid = false,
  placeholder = '—',
  required = false,
}: {
  label: string
  value: string
  set: (value: string) => void
  unit?: string
  invalid?: boolean
  placeholder?: string
  required?: boolean
}) {
  return (
    <label className="field">
      {label}
      <span className={'input-wrap' + (invalid ? ' invalid' : '')}>
        <input
          type="text"
          aria-label={label}
          value={value}
          placeholder={placeholder}
          inputMode="decimal"
          required={required}
          maxLength={12}
          onFocus={(e) => e.target.select()}
          onChange={(e) => set(e.target.value)}
        />
        {unit && <small>{unit}</small>}
      </span>
    </label>
  )
}
export function MealPicker({ index, select }: { index: number; select: (i: number) => void }) {
  return (
    <div className="segments">
      {meals.map((m, i) => (
        <button key={m} aria-pressed={index === i} onClick={() => select(i)}>
          {m}
        </button>
      ))}
    </div>
  )
}
export function Sheet({
  title,
  close,
  back,
  children,
  step,
}: {
  title: string
  close: () => void
  back?: () => void
  children: ReactNode
  step?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const current = ref.current!
    current.showModal()
    document.body.classList.add('locked')
    return () => {
      current.close()
      document.body.classList.remove('locked')
    }
  }, [])
  useEffect(() => {
    ref.current?.scrollTo(0, 0)
  }, [step, title])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        ;(back ?? close)()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="sheet-box">
        <div className="sheet-head">
          {back && (
            <button className="icon" onClick={back} aria-label="Back">
              <ArrowLeft />
            </button>
          )}
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </dialog>
  )
}
export function Calendar({
  day,
  select,
  dates,
}: {
  day: string
  select: (d: string) => void
  dates: Set<string>
}) {
  const [month, change] = useState(day.slice(0, 7) + '-01')
  const d = localDate(month)
  const start = week(month)[0]
  function next(delta: number) {
    const n = localDate(month)
    n.setMonth(n.getMonth() + delta)
    change(today(n))
  }
  return (
    <>
      <div className="row">
        <button className="icon" aria-label="Previous month" onClick={() => next(-1)}>
          <ChevronLeft />
        </button>
        <h3>{d.toLocaleString('en-US', { month: 'long', year: 'numeric' })}</h3>
        <button className="icon" aria-label="Next month" onClick={() => next(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="calendar">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => (
          <small key={x}>{x}</small>
        ))}
        {Array.from({ length: 42 }, (_, i) => {
          const date = offset(start, i)
          return (
            <button
              key={date}
              aria-label={date}
              aria-pressed={date === day}
              onClick={() => select(date)}
              className={
                (dates.has(date) ? 'marked ' : '') +
                (date.slice(0, 7) !== month.slice(0, 7) ? 'muted' : '')
              }
            >
              {Number(date.slice(-2))}
            </button>
          )
        })}
      </div>
      <button className="secondary" onClick={() => select(today())}>
        Go to today
      </button>
    </>
  )
}
