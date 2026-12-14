import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Camera as DeviceCamera, CameraResultType, CameraSource } from '@capacitor/camera'
import {
  BookMarked,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import {
  catalog,
  fmt,
  meals,
  newFood,
  normalize,
  number,
  nutrients,
  prettyDay,
  round,
  scale,
  search,
  serving,
  sum,
  toFood,
  today,
  uid,
  valid,
  type Diary,
  type Entry,
  type Food,
  type Reference,
} from './food'
import { Breakdown, MealPicker, Numeric, Sheet, Shortcuts, type Method } from './shared'
import type { Match } from './models'
import { readLabel } from './label'

export type Step = Method | 'add' | 'create' | 'form' | 'portion' | 'estimate'
export interface Start {
  step: Step
  meal?: number
  food?: Food
  entry?: Entry
  library?: boolean
}
interface Props {
  start: Start
  day: string
  diary: Diary
  close: () => void
  save: (changes: Partial<Diary>, message: string) => void
}
export function Log({ start, day, diary, close, save }: Props) {
  const [stack, steps] = useState<Step[]>([start.step])
  const step = stack[stack.length - 1]
  const [meal, setMeal] = useState(start.meal ?? start.entry?.meal ?? suggestedMeal())
  const [food, pick] = useState(start.food ?? start.entry?.food ?? newFood)
  const [label, setLabel] = useState('')
  const [photo, image] = useState('')
  const [prompt, write] = useState('')
  const [matches, results] = useState<Match[]>([])
  const [saveCopy, keep] = useState(false)
  const [busy, working] = useState('')
  const [error, fail] = useState('')
  const task = useRef(0)
  const library = start.library
  const entry = start.entry
  const saved = diary.foods.some((f) => f.id === food.id)
  const date = day === today() ? 'today' : prettyDay(day)
  const titles: Record<Step, string> = {
    add: 'Add food',
    create: 'Create food',
    photo: 'Snap a meal',
    describe: 'Ask AI',
    label: 'Scan a label',
    estimate: 'Review estimate',
    form: saved ? 'Edit food' : food.source === 'Label' ? 'Review label' : 'Food details',
    portion: entry ? 'Edit entry' : 'Log food',
  }
  function push(next: Step) {
    fail('')
    steps((s) => [...s, next])
  }
  function back() {
    task.current++
    working('')
    fail('')
    steps(stack.slice(0, -1))
  }
  function open(next: Step) {
    image('')
    write('')
    setLabel('')
    pick(newFood())
    keep(false)
    push(next)
  }
  const saveFood = (f: Food) => [f, ...diary.foods.filter((item) => item.id !== f.id)]
  function choose(f: Food, asNew = false) {
    pick(f)
    keep(asNew)
    push('portion')
  }
  function log(amount: number, copy: boolean) {
    const item: Entry = { id: entry?.id ?? uid(), meal, food, amount, day }
    save(
      {
        entries: entry
          ? diary.entries.map((e) => (e.id === item.id ? item : e))
          : [...diary.entries, item],
        ...(copy ? { foods: saveFood(food) } : {}),
      },
      entry ? 'Entry updated' : meals[meal] + ' logged for ' + date,
    )
  }
  async function run() {
    if (busy) return
    const ticket = ++task.current
    fail('')
    working(
      step === 'label'
        ? 'Reading label…'
        : step === 'photo'
          ? 'Identifying dish…'
          : 'Estimating nutrients…',
    )
    try {
      if (step === 'label') {
        const result = await readLabel(photo, (n) => {
          if (ticket === task.current) working('Reading label · ' + n + '%')
        })
        if (ticket !== task.current) return
        pick(result.food)
        setLabel(result.text)
        push('form')
      } else {
        const api = await import('./models')
        const found = step === 'photo' ? await api.recognize(photo) : await api.describe(prompt)
        if (ticket !== task.current) return
        results(found)
        push('estimate')
      }
    } catch (e) {
      if (ticket === task.current) {
        const reason = e instanceof Error ? e.message : ''
        fail(
          /^(No clear|Enter a food|Try up to)/.test(reason)
            ? reason
            : 'Could not process this locally. Try a shorter description, a clearer photo or manual entry.',
        )
      }
    } finally {
      if (ticket === task.current) working('')
    }
  }
  const isPhoto = step === 'photo' || step === 'label'
  return (
    <Sheet
      title={titles[step]}
      step={step}
      close={() => {
        task.current++
        close()
      }}
      back={stack.length > 1 ? back : undefined}
    >
      {(step === 'add' || step === 'create') && (
        <>
          {step === 'add' && (
            <>
              <p>Logging for {date}</p>
              <MealPicker index={meal} select={setMeal} />
            </>
          )}
          <Shortcuts open={open} />
          <button className="manual" onClick={() => open('form')}>
            <Pencil size={18} />
            Create food manually
            <ChevronRight size={18} />
          </button>
          {step === 'add' && <Lookup foods={diary.foods} select={choose} />}
        </>
      )}
      {step === 'describe' && (
        <>
          <p>Describe your food and include portions if you know them. Separate foods with commas.</p>
          <textarea
            rows={4}
            maxLength={450}
            aria-label="Food description"
            value={prompt}
            disabled={!!busy}
            onChange={(e) => write(e.target.value)}
            placeholder="How many calories in 2 scrambled eggs and a slice of toast?"
          />
          <div className="chips">
            {['200 g grilled chicken', '1 banana, 1 cup of milk', 'A chocolate milkshake'].map((s) => (
              <button key={s} disabled={!!busy} onClick={() => write(s)}>
                {s}
              </button>
            ))}
          </div>
        </>
      )}
      {isPhoto && (
        <>
          <p>
            {step === 'label'
              ? 'Fill the frame with a clear English nutrition label. Include the serving size and one column of values.'
              : 'Center one dish in good light. AI suggests a match and a typical serving. You can correct both before logging.'}
          </p>
          <PhotoPicker
            photo={photo}
            set={(src) => {
              image(src)
              fail('')
            }}
            error={fail}
            disabled={!!busy}
            label={step === 'label'}
          />
        </>
      )}
      {(isPhoto || step === 'describe') && (
        <>
          <p className="hint">
            {step === 'label'
              ? 'Text recognition runs on this device.'
              : 'On-device AI · Nutrition data from USDA.'}{' '}
            {isPhoto ? 'Your photo stays on this device.' : ''}
          </p>
          {error && <p role="alert">{error}</p>}
          <button
            className="primary"
            disabled={!!busy || !(isPhoto ? photo : prompt.trim())}
            onClick={run}
          >
            {busy ? (
              <>
                <LoaderCircle className="spin" />
                {busy}
              </>
            ) : step === 'label' ? (
              <>
                <ScanLine />
                Read label
              </>
            ) : (
              <>
                <Sparkles />
                Estimate nutrition
              </>
            )}
          </button>
          {error && (
            <button className="secondary" onClick={() => open('form')}>
              Enter manually
            </button>
          )}
        </>
      )}
      {step === 'estimate' && (
        <Estimate
          matches={matches}
          photo={photo}
          accept={(f) => {
            pick(f)
            push('form')
          }}
        />
      )}
      {step === 'form' && (
        <FoodForm
          food={food}
          recognized={label}
          photo={photo}
          library={!!library}
          done={(f) =>
            library
              ? save({ foods: saveFood(f) }, saved ? 'Food updated' : 'Saved to My foods')
              : choose(f, true)
          }
          remove={
            saved && library
              ? () => save({ foods: diary.foods.filter((item) => item.id !== food.id) }, 'Food removed')
              : undefined
          }
        />
      )}
      {step === 'portion' && (
        <Portion
          food={food}
          meal={meal}
          setMeal={setMeal}
          date={date}
          copy={saveCopy}
          saved={saved}
          log={log}
          entry={entry}
          remove={() =>
            save({ entries: diary.entries.filter((e) => e.id !== entry?.id) }, 'Entry removed')
          }
        />
      )}
    </Sheet>
  )
}

function suggestedMeal() {
  const h = new Date().getHours()
  return h < 11 ? 0 : h < 16 ? 1 : h < 21 ? 2 : 3
}
export function useFoods() {
  const [db, set] = useState<Reference[]>([])
  useEffect(() => {
    catalog()
      .then(set)
      .catch(() => set([]))
  }, [])
  return db
}
export function SearchBox({
  value,
  set,
  placeholder = 'Search foods',
}: {
  value: string
  set: (s: string) => void
  placeholder?: string
}) {
  return (
    <label className="search">
      <Search size={19} />
      <input
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}
function Lookup({ foods, select }: { foods: Food[]; select: (food: Food) => void }) {
  const [query, searchFor] = useState('')
  const db = useFoods()
  const mine = foods.filter((f) => normalize(f.name).includes(normalize(query)))
  const options = search(query, db)
  return (
    <>
      <SearchBox value={query} set={searchFor} />
      {!!mine.length && (
        <>
          <h3>My foods</h3>
          {mine.map((f) => (
            <button className="option" key={f.id} onClick={() => select(f)}>
              <div>
                <b>{f.name}</b>
                <small>
                  {serving(f.base, f.unit)} · {fmt(f.n[0]!)} kcal
                </small>
              </div>
              <BookMarked size={18} />
            </button>
          ))}
        </>
      )}
      <h3>{query ? 'USDA matches' : 'Common foods'}</h3>
      {options.map((r) => (
        <button key={r.id} className="option" onClick={() => select(toFood(r))}>
          <div>
            <b>{r.name}</b>
            <small>
              {r.grams} g · {fmt((r.n[0] * r.grams) / 100)} kcal
            </small>
          </div>
          <Plus size={19} />
        </button>
      ))}
      {!options.length && <p>No matches. Try another name or create your own food.</p>}
    </>
  )
}

function PhotoPicker({
  photo,
  set,
  error,
  disabled,
  label,
}: {
  photo: string
  set: (src: string) => void
  error: (s: string) => void
  disabled: boolean
  label: boolean
}) {
  const camera = useRef<HTMLInputElement>(null),
    file = useRef<HTMLInputElement>(null)
  async function pick(take: boolean) {
    if (!Capacitor.isNativePlatform()) {
      ;(take ? camera : file).current?.click()
      return
    }
    try {
      const result = await DeviceCamera.getPhoto({
        source: take ? CameraSource.Camera : CameraSource.Photos,
        quality: 92,
        width: 1800,
        height: 1800,
        correctOrientation: true,
        resultType: CameraResultType.Uri,
        saveToGallery: false,
      })
      if (result.webPath) await resize(result.webPath)
    } catch (e) {
      if (!String(e).toLowerCase().includes('cancel'))
        error('Could not open the image. Try a different photo or choose from the gallery.')
    }
  }
  async function resize(src: string) {
    const img = new Image()
    img.src = src
    await img.decode()
    const factor = Math.min(1, 1800 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * factor)
    c.height = Math.round(img.height * factor)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    set(c.toDataURL('image/jpeg', 0.95))
  }
  async function load(input: HTMLInputElement) {
    const item = input.files?.[0]
    if (!item) return
    const url = URL.createObjectURL(item)
    try {
      await resize(url)
    } catch {
      error('Choose a JPG, PNG or WebP photo.')
    } finally {
      URL.revokeObjectURL(url)
      input.value = ''
    }
  }
  return (
    <>
      {photo ? (
        <img className="photo" src={photo} alt="Selected food" />
      ) : (
        <div className="viewfinder">{label ? <ScanLine /> : <Camera />}</div>
      )}
      <input
        type="file"
        hidden
        ref={camera}
        accept="image/*"
        capture="environment"
        onChange={(e) => load(e.target)}
      />
      <input type="file" hidden ref={file} accept="image/*" onChange={(e) => load(e.target)} />
      <div className="pair">
        <button className="secondary" disabled={disabled} onClick={() => pick(true)}>
          <Camera size={18} />
          Take photo
        </button>
        <button className="secondary" disabled={disabled} onClick={() => pick(false)}>
          <ImagePlus size={18} />
          Gallery
        </button>
      </div>
    </>
  )
}

interface Item {
  match: Match
  ref: Reference
  grams: string
}
function Estimate({
  matches,
  photo,
  accept,
}: {
  matches: Match[]
  photo: string
  accept: (f: Food) => void
}) {
  const [items, set] = useState<Item[]>(() =>
    matches.map((match) => ({
      match,
      ref: match.options[0].ref,
      grams: String(match.options[0].grams),
    })),
  )
  const [change, choose] = useState(-1)
  const [adding, toggle] = useState(false)
  const [query, write] = useState('')
  const db = useFoods()
  function update(i: number, patch: Partial<Item>) {
    set(items.map((it, j) => (i === j ? { ...it, ...patch } : it)))
  }
  const n = sum(items.map((item) => scale(item.ref.n, valid(item.grams) ? number(item.grams) / 100 : 0)))
  const total = round(items.reduce((g, it) => g + number(it.grams), 0))
  function finish() {
    accept({
      id: uid(),
      name: items.map((it) => it.ref.name).join(' + '),
      unit: 'g',
      base: total,
      n,
      source: photo ? 'Photo estimate' : 'AI estimate',
      info: items.map((it) => it.grams + ' g ' + it.ref.desc + ' (FDC ' + it.ref.id + ')').join(' · '),
    })
  }
  return (
    <>
      {photo && <img className="photo small" src={photo} alt="Dish" />}
      <p>
        {photo
          ? 'AI cannot measure weight or see hidden ingredients. Check the dish and estimated portion.'
          : 'Check each USDA match and portion. Tap a food name to change it.'}
      </p>
      {items.map(({ match, ref, grams }, i) => (
        <div className="match" key={i}>
          <div className="row">
            <small>
              {match.weak ? 'Uncertain match · ' : ''}
              {match.query}
            </small>
            {items.length > 1 && (
              <button
                className="icon"
                aria-label="Remove ingredient"
                onClick={() => {
                  choose(-1)
                  set(items.filter((_, j) => j !== i))
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>
          <button
            className="row match-name"
            onClick={() => {
              toggle(false)
              choose(change === i ? -1 : i)
              write('')
            }}
          >
            {ref.name}
            <ChevronDown size={18} />
          </button>
          {change === i ? (
            <div className="alternatives">
              <SearchBox value={query} set={write} placeholder="Find another match" />
              {(query
                ? search(query, db, 7).map((r) => ({ ref: r, grams: r.grams }))
                : match.options
              ).map((o) => (
                <button
                  key={o.ref.id}
                  className="option"
                  onClick={() => {
                    update(i, { ref: o.ref, grams: String(o.grams) })
                    choose(-1)
                  }}
                >
                  {o.ref.name}
                  {o.ref.id === ref.id && <Check size={17} />}
                </button>
              ))}
            </div>
          ) : (
            <>
              <small>{ref.desc.replace(/\bNFS\b/g, 'unspecified type')}</small>
              <div className="row">
                <Numeric
                  label="Portion"
                  value={grams}
                  unit="g"
                  set={(s) => update(i, { grams: s })}
                  invalid={!valid(grams)}
                />
                <b>{valid(grams) ? fmt((ref.n[0] * number(grams)) / 100) : '—'} kcal</b>
              </div>
            </>
          )}
        </div>
      ))}
      {adding ? (
        <div className="match">
          <div className="row">
            <h3>Add an ingredient</h3>
            <button className="icon" aria-label="Cancel ingredient" onClick={() => toggle(false)}>
              <X size={18} />
            </button>
          </div>
          <SearchBox value={query} set={write} placeholder="Search for sides, oils or sauces" />
          <div className="alternatives">
            {search(query, db, 8).map((r) => (
              <button
                className="option"
                key={r.id}
                onClick={() => {
                  set([
                    ...items,
                    {
                      ref: r,
                      grams: String(r.grams),
                      match: { query: 'Added food', options: [{ ref: r, grams: r.grams }], weak: false },
                    },
                  ])
                  toggle(false)
                  write('')
                }}
              >
                {r.name}
                <Plus size={17} />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button
          className="text-btn"
          onClick={() => {
            write('')
            choose(-1)
            toggle(true)
          }}
        >
          <Plus size={17} />
          Add an ingredient
        </button>
      )}
      <div className="estimate-total">
        <h3>{fmt(n[0]!)} kcal</h3>
        <p>
          {[1, 2, 3, 4].map((i) => fmt(n[i]!, 1) + ' g ' + nutrients[i][0].toLowerCase()).join(' · ')}
        </p>
      </div>
      <button
        className="primary"
        disabled={items.some((it) => !valid(it.grams)) || total <= 0}
        onClick={finish}
      >
        Review all nutrients <ChevronRight />
      </button>
    </>
  )
}

function DeleteButton({ action, what }: { action: () => void; what: string }) {
  const [ask, toggle] = useState(false)
  return ask ? (
    <div className="pair">
      <button className="secondary" onClick={() => toggle(false)}>
        Cancel
      </button>
      <button className="danger" onClick={action}>
        Confirm delete
      </button>
    </div>
  ) : (
    <button className="danger" onClick={() => toggle(true)}>
      <Trash2 size={17} />
      Delete {what}
    </button>
  )
}

function FoodForm({
  food,
  recognized,
  photo,
  library,
  done,
  remove,
}: {
  food: Food
  recognized: string
  photo: string
  library: boolean
  done: (f: Food) => void
  remove?: () => void
}) {
  const [name, rename] = useState(food.name)
  const [base, amount] = useState(String(food.base))
  const [unit, select] = useState(food.unit)
  const [values, set] = useState(food.n.map((v) => (v == null ? '' : String(round(v, 3)))))
  const invalid = values.some((v, i) => (i === 0 || v !== '') && !valid(v, true))
  const [attempt, submit] = useState(false)
  const ok = name.trim() && valid(base) && !invalid
  function finish() {
    if (!ok) {
      submit(true)
      return
    }
    done({
      ...food,
      name: name.trim(),
      base: number(base),
      unit,
      n: values.map((s) => (s === '' ? null : number(s))),
    })
  }
  const fields = (start: number, end: number) =>
    nutrients.slice(start, end).map(([label, unit], j) => {
      const i = j + start
      return (
        <Numeric
          key={i}
          label={label}
          value={values[i]}
          set={(s) => set(values.map((v, k) => (k === i ? s : v)))}
          unit={unit}
          invalid={
            (attempt || values[i] !== '') && (i === 0 || values[i] !== '') && !valid(values[i], true)
          }
          required={i === 0}
        />
      )
    })
  return (
    <>
      {food.source === 'Label' && (
        <>
          <p className="notice">
            {food.unit === 'serving' ? 'Serving weight wasn’t detected. ' : ''}Check the serving size,
            units and every value against your label. Leave missing values blank.
          </p>
          <details>
            <summary>Compare with label</summary>
            {photo && <img className="photo" src={photo} alt="Nutrition label" />}
            <pre>{recognized || 'No text detected. Please enter the values below.'}</pre>
          </details>
        </>
      )}
      {food.info && (
        <details>
          <summary>USDA estimate details</summary>
          <p>{food.info}</p>
        </details>
      )}
      <label className="field">
        Food name
        <input value={name} placeholder="e.g. Apple" onChange={(e) => rename(e.target.value)} required />
      </label>
      <div className="pair">
        <Numeric label="Serving size" value={base} set={amount} invalid={!valid(base)} required />
        <label className="field">
          Unit
          <select value={unit} onChange={(e) => select(e.target.value as Food['unit'])}>
            <option value="g">Grams (g)</option>
            <option value="ml">Milliliters (ml)</option>
            <option value="serving">Servings</option>
          </select>
        </label>
      </div>
      <h3>Nutrition per serving</h3>
      <p className="hint">
        Enter calories and any other values you know for the serving above. Leave unknowns blank.
      </p>
      <div className="pair">{fields(0, 6)}</div>
      <details
        open={
          (attempt && invalid) ||
          food.source === 'Label' ||
          food.source.includes('estimate') ||
          undefined
        }
      >
        <summary>More nutrients & vitamins</summary>
        <div className="pair">{fields(6, nutrients.length)}</div>
      </details>
      {attempt && !ok && (
        <p role="alert">
          Enter a name, serving size above zero and calories. Check that all values are nonnegative
          numbers.
        </p>
      )}
      <button className="primary" onClick={finish}>
        {library ? 'Save food' : 'Continue to log'}
        <ChevronRight size={18} />
      </button>
      {remove && (
        <>
          <p className="hint">Changes to your library won’t affect past entries.</p>
          <DeleteButton action={remove} what="food" />
        </>
      )}
    </>
  )
}

function Portion({
  food,
  meal,
  setMeal,
  date,
  copy,
  saved,
  log,
  entry,
  remove,
}: {
  food: Food
  meal: number
  setMeal: (i: number) => void
  date: string
  copy: boolean
  saved: boolean
  log: (amount: number, copy: boolean) => void
  entry?: Entry
  remove: () => void
}) {
  const [amount, set] = useState(String(entry?.amount ?? food.base))
  const [remember, toggle] = useState(copy)
  const values = scale(food.n, valid(amount) ? number(amount) / food.base : 0)
  return (
    <>
      <div>
        <h2>{food.name}</h2>
        <p>
          {food.source} · {serving(food.base, food.unit)} per serving
        </p>
      </div>
      <MealPicker index={meal} select={setMeal} />
      <Numeric label="Amount eaten" value={amount} set={set} unit={food.unit} invalid={!valid(amount)} />
      <div className="chips">
        {[0.5, 1, 1.5, 2].map((n) => (
          <button
            key={n}
            aria-pressed={number(amount) === round(n * food.base)}
            onClick={() => set(String(round(n * food.base)))}
          >
            {n}×
          </button>
        ))}
      </div>
      <div className="estimate-total">
        <h2>{valid(amount) ? fmt(values[0]!) : '—'} kcal</h2>
        <p>
          {[1, 2, 3]
            .map(
              (i) =>
                (values[i] == null ? '—' : fmt(values[i]!, 1)) + ' g ' + nutrients[i][0].toLowerCase(),
            )
            .join(' · ')}
        </p>
      </div>
      <details>
        <summary>All nutrients</summary>
        <Breakdown values={values} />
        {food.info && <p className="hint">USDA · {food.info}</p>}
      </details>
      {!saved && !entry && (
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => toggle(e.target.checked)} />
          Save to My foods
        </label>
      )}
      <button
        className="primary"
        disabled={!valid(amount)}
        onClick={() => log(number(amount), remember)}
      >
        {entry ? 'Update entry' : 'Log ' + meals[meal].toLowerCase() + ' · ' + date}
      </button>
      {entry && <DeleteButton action={remove} what="entry" />}
    </>
  )
}
