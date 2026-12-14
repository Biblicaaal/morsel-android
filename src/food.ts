// Nutrient numbers and order correspond to scripts/index_foods.py.
export const nutrients: [string, string, number][] = [
  ['Calories', 'kcal', 2000],
  ['Protein', 'g', 120],
  ['Carbs', 'g', 230],
  ['Fat', 'g', 67],
  ['Fiber', 'g', 28],
  ['Total sugars', 'g', 90],
  ['Saturated fat', 'g', 20],
  ['Sodium', 'mg', 2300],
  ['Cholesterol', 'mg', 300],
  ['Potassium', 'mg', 4700],
  ['Calcium', 'mg', 1300],
  ['Iron', 'mg', 18],
  ['Magnesium', 'mg', 420],
  ['Vitamin A', 'µg', 900],
  ['Vitamin C', 'mg', 90],
  ['Vitamin D', 'µg', 20],
  ['Vitamin E', 'mg', 15],
  ['Vitamin K', 'µg', 120],
  ['Vitamin B6', 'mg', 1.7],
  ['Vitamin B12', 'µg', 2.4],
  ['Folate', 'µg', 400],
  ['Zinc', 'mg', 11],
]
export const meals = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']
export type Values = (number | null)[]
export interface Food {
  id: string
  name: string
  base: number
  unit: 'g' | 'ml' | 'serving'
  n: Values
  source: 'Manual' | 'USDA' | 'Photo estimate' | 'AI estimate' | 'Label'
  info?: string
}
export interface Entry {
  id: string
  day: string
  meal: number
  food: Food
  amount: number
}
export interface Diary {
  foods: Food[]
  entries: Entry[]
  goals: number[]
  weights: Record<string, number>
  target?: number
}
export interface Reference {
  id: string
  name: string
  other: string[]
  desc: string
  grams: number
  units: Record<string, number>
  n: number[]
}
export function emptyDiary(): Diary {
  return { foods: [], entries: [], goals: nutrients.map((n) => n[2]), weights: {} }
}
export function today(date = new Date()) {
  return [
    date.getFullYear(),
    ...[date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')),
  ].join('-')
}
export const localDate = (day: string) => new Date(day + 'T12:00:00')
export function offset(day: string, d: number) {
  const date = localDate(day)
  date.setDate(date.getDate() + d)
  return today(date)
}
export function week(day: string) {
  const first = offset(day, -((localDate(day).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => offset(first, i))
}
export const prettyDay = (day: string, year = false) =>
  localDate(day).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: year ? 'numeric' : undefined,
  })
export const fmt = (n: number, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d })
export const uid = () => crypto.randomUUID()
export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d
export const number = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')))
export const valid = (s: string, allowZero = false) =>
  Number.isFinite(number(s)) && number(s) <= 1000000 && (allowZero ? number(s) >= 0 : number(s) > 0)
export function scale(n: Values, multiplier: number): Values {
  return n.map((v) => (v == null ? null : v * multiplier))
}
export function sum(values: Values[]): Values {
  return nutrients.map((_, i) => {
    const known = values.map((n) => n[i]).filter((v) => v != null)
    return known.length || !values.length ? known.reduce((a, b) => a + b, 0) : null
  })
}
export const eaten = (e: Entry) => scale(e.food.n, e.amount / e.food.base)
export const totals = (entries: Entry[]) => sum(entries.map(eaten))
export const serving = (amount: number, unit: Food['unit']) =>
  fmt(amount, 2) + ' ' + unit + (unit === 'serving' && amount !== 1 ? 's' : '')
export const newFood = (): Food => ({
  id: uid(),
  name: '',
  base: 100,
  unit: 'g',
  n: nutrients.map(() => null),
  source: 'Manual',
})
export function toFood(r: Reference, grams = r.grams): Food {
  return {
    id: uid(),
    name: r.name,
    base: grams,
    unit: 'g',
    n: scale(r.n, grams / 100),
    source: 'USDA',
    info: r.desc + ' · FDC ' + r.id,
  }
}
let data: Promise<Reference[]> | undefined
export function catalog() {
  return (data ??= fetch('/models/foods.json')
    .then((r) => r.json())
    .catch((e) => {
      data = undefined
      throw e
    }))
}
export function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\b(\w+)ies\b/g, '$1y')
    .replace(/\b(\w{2,}[^sui])s\b/g, '$1')
}
export function search(query: string, db: Reference[], max = 16) {
  const key = normalize(query)
  if (!key) return db.slice(0, max)
  const words = key.split(' ')
  return db
    .map((r) => {
      const name = normalize(r.name)
      const alt = r.other.map(normalize)
      const text = [name, ...alt].join(' ')
      const score =
        name === key || alt.includes(key)
          ? 0
          : name.startsWith(key)
            ? 1
            : words.every((w) => text.includes(w))
              ? 2
              : 3
      return { r, score }
    })
    .filter((x) => x.score < 3)
    .sort((a, b) => a.score - b.score || (a.score === 0 ? 0 : a.r.name.length - b.r.name.length))
    .slice(0, max)
    .map((x) => x.r)
}
