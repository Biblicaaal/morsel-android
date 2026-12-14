import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  eaten,
  emptyDiary,
  offset,
  search,
  sum,
  toFood,
  totals,
  week,
  type Reference,
} from '../src/food'
import { parseRequest, portion } from '../src/estimate'
import { parseLabel } from '../src/label'

const db: Reference[] = JSON.parse(readFileSync('public/models/foods.json', 'utf8'))
test('portion math, dates and empty days', () => {
  assert.equal(offset('2024-02-28', 1), '2024-02-29')
  assert.deepEqual(week('2026-01-01').slice(2, 4), ['2025-12-31', '2026-01-01'])
  assert.ok(totals(emptyDiary().entries).every((n) => n === 0))
  const apple = toFood(db[0], 100)
  const half = eaten({ id: '1', day: '2026-01-01', meal: 1, food: apple, amount: 50 })
  assert.equal(half[0], 30.5)
  assert.equal(sum([half, half])[1], apple.n[1])
  assert.deepEqual(
    sum([
      [5, null, 0],
      [null, null, 3],
    ]).slice(0, 3),
    [5, null, 3],
  )
})
test('servings and text requests', () => {
  for (const [q, name, g] of [
    ['What are the calories in 2 eggs?', 'Boiled egg', 100],
    ['half an apple', 'Apple', 100],
    ['1/2 cup of milk', 'Whole milk', 122],
    ['1.5 kg chicken breast', 'Grilled chicken breast', 1500],
    ['8 oz steak', 'Beef steak', 226.8],
    ['2 tbsp peanut butter', 'Peanut butter', 32],
    ['150g rice', 'White rice', 150],
  ] as const) {
    const p = parseRequest(q)[0]
    const r = search(p.food, db)[0]
    assert.equal(r?.name, name, q)
    assert.equal(portion(r, p), g, q)
  }
  assert.equal(parseRequest('an egg, a banana and a milkshake').length, 3)
})
test('read absolute nutrients and leave unknown quantities blank', () => {
  const label = parseLabel(
    'Serving size 1 scoop (36 g)\nCalories 180\nTotal Fat 9g 12%\nSaturated Fat 2g 10%\nDietary Fiber 4.5 g 12%\nTotal Carbohydrate 20g\nTotal Sugars 7 g\nProtein 10g\nVitamin D 10%\nCalcium 120 mg\nIron 1,2mg\nVitamin A 0.3 mg',
  )
  assert.equal(label.base, 36)
  assert.deepEqual(label.n.slice(0, 7), [180, 10, 20, 9, 4.5, 7, 2])
  assert.deepEqual(label.n.slice(10, 16), [120, 1.2, null, 300, null, null])
  assert.equal(parseLabel('per 100ml\nEnergy 620 kJ / 148 kcal').n[0], 148)
  assert.equal(parseLabel('Saturated Fat 8g').n[3], null)
})
test('model indexes match packaged food data', () => {
  const labels: number[] = JSON.parse(readFileSync('public/models/photos.json', 'utf8'))
  assert.equal(readFileSync('public/models/mini.bin').length, db.length * 384)
  assert.equal(readFileSync('public/models/clip.bin').length, labels.length * 512)
  assert.ok(labels.every((i) => i === -1 || !!db[i]))
  assert.ok(db.every((r) => r.grams > 0 && r.n.length === 22 && r.n.every((n) => n >= 0)))
})
