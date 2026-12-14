import { newFood, type Food } from './food'

// The first quantity in a row is used. Percent Daily Value is never an absolute amount.
const labels = [
  'calories|energy|kcal',
  'protein',
  '(?:total )?carbohydrates?|(?:total )?carbs?',
  '(?:total )?fat',
  '(?:dietary )?fib(?:er|re)',
  '(?:total )?sugars?',
  'saturated fat|sat\\.? fat',
  'sodium',
  'cholesterol',
  'potassium',
  'calcium',
  'iron',
  'magnesium',
  'vit(?:amin|\\.)? a',
  'vit(?:amin|\\.)? c',
  'vit(?:amin|\\.)? d',
  'vit(?:amin|\\.)? e',
  'vit(?:amin|\\.)? k',
  'vit(?:amin|\\.)? b6',
  'vit(?:amin|\\.)? b12',
  'folate',
  'zinc',
]
export function parseLabel(text: string): Food {
  const food = newFood()
  food.source = 'Label'
  food.base = 1
  food.unit = 'serving'
  const portion = text.match(
    /(?:serving size|serving\s*:|per\s*(?=100))[^\n]*?(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i,
  )
  if (portion) {
    food.base = Number(portion[1].replace(',', '.'))
    food.unit = portion[2].toLowerCase() as 'g' | 'ml'
  }
  const rows = text
    .toLowerCase()
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/[μµ]/g, 'u')
    .replace(/\bmcg\b/g, 'ug')
    .split('\n')
  for (let i = 0; i < labels.length; i++) {
    const pattern = new RegExp(
      '(?:^|\\b)(?:' + labels[i] + ')\\s*[:|.-]?\\s*(\\d+(?:\\.\\d+)?)\\s*(kcal|kj|ug|mg|g|%|iu)?',
    )
    for (const row of rows) {
      if (i === 3 && /(saturated|trans|sat\.?) fat|calories from fat/.test(row)) continue
      if (i === 5 && /added sugars?/.test(row) && !row.includes('total sugars')) continue
      const m = row.match(pattern)
      if (!m || ['%', 'kj', 'iu'].includes(m[2])) continue
      const factor: Record<string, number> = { g: 1, mg: 0.001, ug: 0.000001 }
      const expected = [13, 15, 17, 19, 20].includes(i) ? 'ug' : i >= 7 ? 'mg' : 'g'
      const value = (Number(m[1]) * (factor[m[2]] || factor[expected])) / factor[expected]
      if (value <= 100000) food.n[i] = Math.round(value * 1000) / 1000
      break
    }
  }
  const kcal = text.match(/(\d+(?:[.,]\d+)?)\s*kcal/i)
  if (kcal) food.n[0] = Number(kcal[1].replace(',', '.'))
  return food
}

export async function readLabel(src: string, progress: (n: number) => void) {
  const { createWorker, PSM } = await import('tesseract.js')
  const worker = await createWorker('eng', 1, {
    workerPath: location.origin + '/runtime/worker.js',
    workerBlobURL: false,
    gzip: false,
    corePath: location.origin + '/runtime',
    langPath: location.origin + '/runtime',
    logger: ({ status, progress: p }) => {
      if (status === 'recognizing text') progress(Math.round(100 * p))
    },
  })
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK })
    const { data } = await worker.recognize(src)
    return { food: parseLabel(data.text), text: data.text }
  } finally {
    await worker.terminate()
  }
}
