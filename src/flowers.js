// Each base petal carries one of three light colors. Empty glasshouse pots
// combine two neighboring colors overnight. No chained growth within a night.
export const FLOWERS = {
  ruby: { name: '绯红郁金香', value: 26, color: 1 },
  lemon: { name: '柠檬雏菊', value: 26, color: 2 },
  azure: { name: '蓝铃花', value: 26, color: 4 },
  flame: { name: '橙焰百合', value: 52, color: 3 },
  iris: { name: '暮紫鸢尾', value: 52, color: 5 },
  mint: { name: '薄荷蔷薇', value: 52, color: 6 },
  prism: { name: '星芒花', value: 138, color: 7 },
}
export const FLOWER_IDS = Object.keys(FLOWERS)
export const BASE_FLOWERS = FLOWER_IDS.slice(0, 3)
export const plantCost = 15
export const newGarden = () => ({ pots: Array(9).fill(null), known: [...BASE_FLOWERS] })
export const blooming = (s, pot) => pot && pot.since < s.day
export const potIndex = id => Number(id.slice(4))
export function mixPetals(a, b) {
  if (!a || !b || a === b) return null
  const color = FLOWERS[a].color | FLOWERS[b].color
  if (color === FLOWERS[a].color || color === FLOWERS[b].color) return null
  return FLOWER_IDS.find(id => FLOWERS[id].color === color)
}
export function neighborhood(i) {
  return [i - 3, i + 3, ...(i % 3 ? [i - 1] : []), ...(i % 3 < 2 ? [i + 1] : [])].filter(n => n >= 0 && n < 9)
}
export function previewCross(s, i) {
  const { pots, known } = s.garden
  if (pots[i]) return null
  const parents = neighborhood(i)
    .map(k => pots[k]?.id)
    .filter(Boolean)
  const choices = []
  for (let a = 0; a < parents.length; a++)
    for (let b = a + 1; b < parents.length; b++) {
      const child = mixPetals(parents[a], parents[b])
      if (child) choices.push({ id: child, a: parents[a], b: parents[b] })
    }
  return choices.find(c => !known.includes(c.id)) || choices[0] || null
}
export function restoreGarden(s) {
  s.garden = newGarden()
  s.garden.pots[0] = { id: 'ruby', since: s.day - 1 }
  s.garden.pots[2] = { id: 'lemon', since: s.day - 1 }
}
export function growGarden(s) {
  if (!s.repairs.glass) return []
  const { pots, known } = s.garden
  const next = pots.map((pot, i) => !pot && previewCross(s, i))
  const newColors = []
  for (const [i, cross] of next.entries()) {
    if (!cross) continue
    pots[i] = { id: cross.id, since: s.day - 1 }
    if (!known.includes(cross.id)) {
      known.push(cross.id)
      newColors.push(cross.id)
    }
  }
  return newColors
}
export function gardenHint(id) {
  const group = {
    ruby: '花房里的三种原色花之一。',
    lemon: '花房里的三种原色花之一。',
    azure: '花房里的三种原色花之一。',
    flame: '由绯红郁金香和柠檬雏菊合成。',
    iris: '由绯红郁金香和蓝铃花合成。',
    mint: '由柠檬雏菊和蓝铃花合成。',
    prism: '将三种原色集于一身的花。夜里会发光。',
  }
  return group[id] + '可放在农场，也可以赠予朋友。'
}
