import { cell, dist, pos, PROJECTS, CROPS, ITEMS } from './data.js'
import { zones, spot, onWater, placeable, forestTypes, rocks, label, removed, sleeping } from './world.js'
import { nextSnack, actorList, plotAction, plotHint, ripe } from './model.js'
import { aim } from './navigation.js'
import { villager } from './fair.js'
import { labor } from './friendship.js'
import { FLOWERS, blooming, potIndex } from './flowers.js'

const specials = {
  festival: ['参展', '灯船集会 · 展示收成'],
  glass: ['花房', '进入琉璃花房'],
  bench: ['图谱', '阅读花房笔记'],
  home: ['进屋', '回家 · 休息或烹饪'],
  coop: ['鸡舍', '查看鸡舍'],
  barn: ['牛棚', '查看牛棚'],
  crate: ['出货', '出售物品'],
  mail: ['读信', '阅读来信'],
  hedgehog: ['交谈', '栗团 · 农场任务'],
  mine: ['进洞', '进入北山矿洞'],
  shop: ['买卖', '购买种子 · 出售物品'],
  smith: ['升级', '工坊 · 升级工具'],
  bell: ['风铃', '村口的风铃架'],
  mill: ['磨坊', '查看水车'],
  bed: ['睡觉', '睡到明天'],
  shelf: ['翻阅', '农场指南'],
  table: ['料理', '制作料理'],
  stove: ['料理', '制作料理'],
  chest: ['图鉴', '查看收藏'],
  clock: ['日历', '查看日历'],
  well: ['喝水', '喝井水 · 恢复 15 体力'],
  hearth: ['取暖', '恢复 30 体力'],
  board: ['委托', '查看每日委托'],
  sign: ['地图', '打开地图'],
  exit: ['出门', '回到户外'],
  scarecrow: ['指南', '农场指南'],
  cart: ['制作', '制作和摆放'],
  vault: ['打开', '打开矿工的木箱'],
}
export function objectTarget(s, o) {
  if (!o || o.fixed || removed(s, o)) return null
  const type = o.type
  let [verb, hint] = specials[type] || []
  let sprite = ''
  if (type === 'glass' && !s.repairs.glass) hint = '修复琉璃花房'
  if (type === 'planter') {
    const plant = s.garden.pots[potIndex(o.id)]
    verb = plant ? (blooming(s, plant) ? '采花' : '查看') : '栽花'
    hint = plant
      ? FLOWERS[plant.id].name + (blooming(s, plant) ? ' · 采收' : ' · 明天开花')
      : '选择花种或查看配色'
  }
  if (o.npc) {
    verb = '交谈'
    hint = '和' + label(o) + '聊聊'
  }
  if (o.animal) {
    verb = '抚摸'
    hint =
      '抚摸' +
      o.name +
      (type === 'cat' || s.treated[o.id] === s.day ? '' : type === 'hen' ? ' · 收鸡蛋' : ' · 挤牛奶')
  }
  if (forestTypes.includes(type)) {
    verb = '砍伐'
    hint = '砍伐' + label(o) + ' · ' + labor(s, 'axe') + ' 体力'
    sprite = 'axe'
  }
  if (rocks.includes(type)) {
    verb = '采矿'
    hint = '敲开' + label(o) + ' · ' + labor(s, 'pick') + ' 体力'
    sprite = 'pick'
  }
  if (type === 'appleTree' || type === 'berryBush') {
    verb = '采摘'
    hint = sleeping(s, o)
      ? '还要 ' + (s.nodes[o.id] - s.day) + ' 天'
      : type === 'appleTree'
        ? '采摘苹果'
        : '采摘树莓'
  }
  if (o.id?.startsWith('placed-')) {
    const honey = o.type === 'hive' && s.day - o.since >= 2
    verb = honey ? '收蜜' : '查看'
    hint = honey ? '采收百花蜜' : (PROJECTS[o.type] || FLOWERS[o.type]).name
  }
  if (!verb) return null
  return {
    obj: o,
    point: spot(o),
    range: o.building ? 0.84 : 1.48,
    verb,
    hint,
    sprite,
    cmd: { type: 'interact', id: o.id },
  }
}
function tileTarget(s, grid, point, forceMove = false) {
  const x = Math.floor(point.x),
    y = Math.floor(point.y)
  const key = cell(x, y),
    p = pos(key)
  if (!forceMove && s.map === 'valley') {
    if (s.plots[key]) {
      const plot = s.plots[key],
        action = plotAction(s, key)
      const info = {
        manage: ['打理', '打理田地 · ' + plotHint(plot), ''],
        harvest: ['采收', plotHint(plot), ''],
        till: ['开垦', '开垦草地', 'hoe'],
        plant: ['播种', '播种' + CROPS[s.seed].name, 'seeds'],
        water: ['浇水', (plot.wet ? '' : '浇水 · ') + plotHint(plot), 'can'],
      }[action]
      return {
        point: p,
        range: 1.51,
        verb: info[0],
        hint: info[1],
        sprite: info[2],
        cmd: { type: action, id: key },
      }
    }
    if (onWater(point.x, point.y)) {
      return {
        point,
        verb: '钓鱼',
        range: 2.57,
        hint: '在这里抛竿 · 3 体力',
        sprite: 'rod',
        cmd: { type: 'cast' },
      }
    }
    if (s.tool === 0 && placeable(s, grid, x, y)) {
      return {
        point: p,
        range: 1.51,
        verb: '开垦',
        hint: '开垦草地 · 2 体力',
        sprite: 'hoe',
        cmd: { type: 'till', id: key },
      }
    }
    if (s.tool === 6 && dist(s.player, point) < 0.68) {
      const snack = nextSnack(s)
      return {
        point: p,
        range: 1.5,
        verb: '吃',
        hint: '吃掉' + ITEMS[snack].name,
        cmd: { type: 'eat', id: snack },
      }
    }
  }
  return { walk: true, point }
}

export function pointerTarget(s, renderer, grid, point, placing, forceMove = false) {
  const x = Math.floor(point.x),
    y = Math.floor(point.y)
  const z = zones[s.map]
  if (x < 0 || y < 0 || x >= z.w || y >= z.h) return null
  if (placing) {
    const invalid = !placeable(s, grid, x, y, true)
    return {
      point: pos(cell(x, y)),
      invalid,
      range: 2.5,
      verb: '摆放',
      hint: invalid ? '请选择农场空地' : '放置' + (PROJECTS[placing.type] || FLOWERS[placing.type]).name,
      cmd: { type: placing.id ? 'relocate' : 'build', id: placing.id || placing.type, x, y },
    }
  }
  if (!forceMove) {
    const hit = renderer.objectAt(point)
    const obj = objectTarget(s, hit)
    if (obj) return obj
    // Feet and the approach tile are also valid targets, useful for touch.
    if (!s.plots[cell(x, y)] || s.map !== 'valley') {
      if (s.map !== 'valley' && z.ids.has('exit') && dist(point, z.ids.get('exit')) < 1.06)
        return objectTarget(s, z.ids.get('exit'))
      const o = z.objects.find(
        o =>
          !o.npc &&
          !o.fixed &&
          !removed(s, o) &&
          o.type !== 'pot' &&
          (cell(o.x, o.y) === cell(x, y) ||
            (o.building &&
              Math.abs(point.x - o.x) < o.w / 2 &&
              point.y < o.y + 0.35 &&
              point.y > o.y - o.h + 0.5)),
      )
      const target = objectTarget(s, o)
      if (target) return target
    }
  }
  return tileTarget(s, grid, point, forceMove)
}

// Sample in world space so a fast drag still includes each crossed square.
// A single stroke never mixes actions or counts a tile twice.
export function extendStroke(s, grid, stroke, end) {
  const a = stroke.last
  const steps = Math.max(1, Math.ceil(dist(a, end) * 3))
  for (let i = 1; i <= steps; i++) {
    const point = { x: a.x + ((end.x - a.x) * i) / steps, y: a.y + ((end.y - a.y) * i) / steps }
    const id = cell(point.x, point.y)
    if (stroke.seen.has(id)) continue
    stroke.seen.add(id)
    const t = tileTarget(s, grid, point)
    if (t.cmd?.type !== stroke.target.cmd.type) continue
    if (t.cmd.type === 'water' && s.plots[id]?.wet) continue
    stroke.batch.push(t)
  }
  stroke.last = end
}

export function nearestTarget(s, grid) {
  const [dx, dy] = aim[s.player.dir]
  const p = s.player,
    c = { x: p.x + dx, y: p.y + dy }
  let best = null,
    score = Infinity
  const consider = (t, bias = 0) => {
    if (!t?.cmd || dist(t.point, p) > t.range + 0.02) return
    const d = dist(c, t.point) + 0.22 * dist(p, t.point) + bias
    if (d < score) {
      best = t
      score = d
    }
  }
  const local = zones[s.map].objects
  for (const base of local) {
    const o = villager(s, base)
    if (Math.abs(p.y - o.y) > 2.9 || Math.abs(p.x - o.x) > 2) continue
    consider(objectTarget(s, o), o.building ? -0.38 : 0.06)
  }
  if (s.map === 'valley') {
    for (const o of [...actorList(s), ...s.installations]) consider(objectTarget(s, o))
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const a = pos(cell(p.x + i, p.y + j)),
          q = s.plots[cell(a.x, a.y)]
        if (q) consider(tileTarget(s, grid, a), ripe(q) ? -0.29 : q.wet && q.id ? 0.23 : 0)
      }
    if (s.tool === 5) {
      for (let d = 1; d <= 2.57; d += 0.5) {
        const a = { x: p.x + d * dx, y: p.y + d * dy }
        if (onWater(a.x, a.y)) {
          consider(tileTarget(s, grid, a), -0.55)
          break
        }
      }
    }
    const t = tileTarget(s, grid, c)
    if (!t.walk) consider(t)
    if (!best && s.tool === 6) return tileTarget(s, grid, p)
  }
  return best
}
