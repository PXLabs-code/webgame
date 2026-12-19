import { ITEMS, COOK, CROPS, FISH, dayOf, seasonOf } from './data.js'
import { FLOWERS } from './flowers.js'

export const fairDays = [7, 14]
export const lanternNames = ['樱花灯', '青莲灯', '枫叶灯', '雪花灯']
export const fairTitles = ['春樱集', '夏荷集', '秋枫集', '冬雪集']
export const fairToday = day => fairDays.includes(dayOf(day))
export const fairIn = day => (7 - (day % 7)) % 7
export const fairSite = {
  id: 'festival',
  type: 'festival',
  x: 45.5,
  y: 14.5,
  building: true,
  w: 3,
  h: 2,
  scale: 1,
}
export function produceGroup(k) {
  if (FLOWERS[k]) return '花房'
  if (CROPS[k]) return '田园'
  if (FISH.includes(k)) return '溪鱼'
  if (COOK[k]) return '料理'
  if (['milk', 'egg', 'honey'].includes(k)) return '牧场'
  if (['apple', 'berry'].includes(k)) return '野果'
  return ''
}
export const exhibits = Object.keys(ITEMS).filter(produceGroup)
export const grade = score => (score >= 90 ? '金穗奖' : score >= 70 ? '银穗奖' : '铜穗奖')
export function judge(s, ids) {
  const valid =
    Array.isArray(ids) &&
    ids.length <= 3 &&
    new Set(ids).size === ids.length &&
    ids.every(id => exhibits.includes(id) && s.bag[id] > 0)
  if (!valid) return null
  const groups = new Set(ids.map(produceGroup))
  const seasonal = ids.some(k => CROPS[k]?.season === seasonOf(s.day))
  const value = ids.reduce((sum, k) => sum + ITEMS[k].value, 0)
  const quality = Math.min(30, Math.floor(value / 5))
  const score = groups.size * 15 + (seasonal ? 25 : 0) + quality
  const reward = value + score * 2
  return { groups: groups.size, seasonal, quality, value, score, reward }
}

export const eveningRoutes = {
  lina: [
    [39.5, 16.5],
    [40.5, 17.5],
    [42.5, 17.5],
    [44.5, 19.5],
  ],
  hai: [
    [35.5, 19.5],
    [36.5, 18.5],
    [37.5, 17.5],
    [38.5, 18.5],
    [39.5, 19.4],
  ],
  su: [
    [51.5, 15.5],
    [50.5, 17.5],
    [48.5, 17.5],
    [47.5, 18.5],
    [46.5, 19.5],
  ],
  mo: [
    [43.5, 19.5],
    [42.5, 19.5],
    [41.7, 20.25],
  ],
}
// Time-based paths keep the same NPC positions after a reload. There is no
// second simulation clock to reconcile with the journal or the path finder.
export function villager(s, o) {
  if (!o.npc) return o
  const path = eveningRoutes[o.id]
  const t = Math.max(0, Math.min(1, (s.minute - (fairToday(s.day) ? 840 : 1030)) / 18))
  const u = t * (path.length - 1),
    a = path[Math.floor(u)],
    b = path[Math.ceil(u)],
    f = u % 1
  return { ...o, x: a[0] * (1 - f) + b[0] * f, y: a[1] * (1 - f) + b[1] * f, walking: t > 0 && t < 1 }
}
