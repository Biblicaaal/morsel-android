import { normalize, type Reference, round } from './food'

const quantities: Record<string, string> = {
  a: '1',
  an: '1',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  half: '0.5',
  quarter: '0.25',
}
const measures: Record<string, string> = {
  gram: 'g',
  grams: 'g',
  kilograms: 'kg',
  kilogram: 'kg',
  ounce: 'oz',
  ounces: 'oz',
  pound: 'lb',
  pounds: 'lb',
  lbs: 'lb',
  liter: 'l',
  litre: 'l',
  liters: 'l',
  litres: 'l',
  milliliters: 'ml',
  cups: 'cup',
  tbsp: 'tablespoon',
  tablespoons: 'tablespoon',
  teaspoons: 'teaspoon',
  tsp: 'teaspoon',
  slices: 'slice',
  pieces: 'piece',
  servings: 'serving',
  scoops: 'scoop',
}
export function parseRequest(input: string) {
  const clean = input
    .toLowerCase()
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/½/g, ' 1/2')
    .replace(/¼/g, ' 1/4')
    .replace(
      /(?:how (?:many|much)|what(?:'s| is| are)?|can you|show me|give me|tell me|estimate|please|calculate|i (?:had|ate|drank)|for (?:breakfast|lunch|dinner)|there (?:is|are)|(?:are|is) there)\b/g,
      ' ',
    )
    .replace(
      /(?:calories?|kcal|carbs?|macros?|protein|nutrition(?:al)?(?: values?| info(?:rmation)?| facts?)?)(?: and (?:macros|calories|protein))?\s+(?:are |is )?(?:in|of|for)\b/g,
      ' ',
    )
    .replace(/\b(?:the|my)\b/g, ' ')
    .replace(/\s+(?:calories|macros|nutrition facts|nutritional values)\s*[?!.]*$/g, ' ')
    .replace(/[?!]/g, ' ')
    .trim()
  return clean
    .replace(/mac(?:aroni)? and cheese/g, 'macaroni cheese')
    .replace(/fish and chips/g, 'fish & chips')
    .split(/\s*(?:[+,;\n]|\b(?:and|with|plus)\b)\s*/)
    .filter(Boolean)
    .map((p) => {
      const text = p
        .trim()
        .replace(/\b(a|an|one|two|three|four|five|six|half|quarter)\b/g, (m) => quantities[m])
        .replace(/(?:(\d+) )?(\d+)\/(\d+)/g, (_, a, b, c) =>
          String(Number(a || 0) + Number(b) / Number(c)),
        )
        .replace(/^(0\.5|0\.25) 1 /, '$1 ')
        .replace(/\s+/g, ' ')
      const match = text.match(
        /\b(\d+(?:\.\d+)?)\s*(kg|g|grams?|kilograms?|ml|milliliters|l|lit(?:er|re)s?|oz|ounces?|lbs?|pounds?|cups?|tbsp|tablespoons?|tsp|teaspoons?|slices?|pieces?|servings?|scoops?|small|medium|large|x)?\b\s*(?:of )?/,
      )
      const unit = match?.[2] ?? ''
      return {
        food: text.replace(match?.[0] ?? '', '').trim(),
        count: match ? Number(match[1]) : 1,
        unit: measures[unit] || unit,
      }
    })
    .filter((p) => p.food)
}
export type RequestPart = ReturnType<typeof parseRequest>[number]
export function portion(r: Reference, p: RequestPart) {
  const cup = Object.entries(r.units).find(([u]) => /^cup\b/.test(u))?.[1]
  const unit = Object.entries(r.units).find(
    ([u]) => u.split(',')[0] === p.unit || u.split(' ').includes(p.unit),
  )?.[1]
  const ml = (cup || 240) / 240
  const weight: Record<string, number> = {
    g: 1,
    kg: 1000,
    oz: 28.3495,
    lb: 453.59,
    ml,
    l: ml * 1000,
    cup: cup || 240,
    tablespoon: unit || ml * 15,
    teaspoon: unit || ml * 5,
    small: unit || r.grams * 0.75,
    large: unit || r.grams * 1.4,
  }
  const grams = round((weight[p.unit] || unit || r.grams) * p.count)
  return grams > 0 && grams < 100000 ? grams : r.grams
}

// Greedy WordPiece tokenization for MiniLM's uncased BERT vocabulary.
export function tokenize(text: string, vocab: Map<string, number>) {
  const tokens: number[] = [101]
  for (const word of normalize(text).split(' ')) {
    let start = 0
    const pieces: number[] = []
    while (start < word.length) {
      let end = word.length,
        id
      for (; end > start; end--) {
        id = vocab.get((start ? '##' : '') + word.slice(start, end))
        if (id !== undefined) break
      }
      if (id === undefined) {
        pieces.splice(0, pieces.length, 100)
        break
      }
      pieces.push(id)
      start = end
    }
    tokens.push(...pieces)
  }
  return [...tokens.slice(0, 63), 102]
}

export function similarities(vector: Float32Array, index: Int8Array) {
  const scores = []
  const norm = Math.sqrt(vector.reduce((s, v) => s + v * v, 0))
  for (let i = 0; i < index.length; i += vector.length) {
    let dot = 0,
      size = 0
    for (let j = 0; j < vector.length; j++) {
      const n = index[i + j]
      dot += n * vector[j]
      size += n * n
    }
    scores.push(dot / (norm * Math.sqrt(size) || 1))
  }
  return scores
}
export function ranked(query: string, scores: number[], db: Reference[]) {
  const key = normalize(query)
  const words = key.split(' ')
  return db
    .map((r, i) => {
      const labels = [r.name, ...r.other].map(normalize)
      const exact = labels.includes(key)
      const coverage = Math.max(
        ...labels.map(
          (label) => words.filter((w) => label.split(' ').includes(w)).length / words.length,
        ),
      )
      const score = exact ? 2 : scores[i] + coverage * 0.33 + (i < 50 ? 0.04 : 0)
      return { r, score }
    })
    .sort((a, b) => b.score - a.score)
}
