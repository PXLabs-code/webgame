import { clamp, dist } from './data.js'
import { walkable } from './world.js'

// The player collider is centered on the feet, so the torso can overlap scenery.
export function clear(grid, x, y) {
  const r = 0.145
  return (
    walkable(grid, x - r, y - r) &&
    walkable(grid, x + r, y - r) &&
    walkable(grid, x - r, y + r) &&
    walkable(grid, x + r, y + r)
  )
}
function straight(grid, a, b) {
  const steps = Math.ceil(dist(a, b) * 9)
  for (let i = 1; i <= steps; i++)
    if (!clear(grid, a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false
  return true
}

const steps = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
]

// Breadth first distance field from the player's tile, respecting diagonal corners.
// Candidates are ranked by actual reach, then distance. A blocked destination can
// have several possible interaction tiles, including the near side of a river.
export function route(grid, from, target, range = 0, nearest = false) {
  if (!Number.isFinite(target.x + target.y)) return null
  if (range > 0 && dist(from, target) <= range) return []
  if (!range && straight(grid, from, target)) return [target]
  const { w, h, mask } = grid,
    start = Math.floor(from.y) * w + Math.floor(from.x)
  const prev = new Int32Array(w * h).fill(-1)
  const queue = new Int32Array(w * h)
  let head = 0,
    tail = 1,
    best = -1,
    smallest = Infinity
  queue[0] = start
  prev[start] = start
  while (head < tail) {
    const k = queue[head++],
      x = k % w,
      y = (k / w) | 0
    const d = Math.hypot(x + 0.5 - target.x, y + 0.5 - target.y)
    if (d < smallest) {
      best = k
      smallest = d
    }
    if (range > 0 ? d <= range : x === Math.floor(target.x) && y === Math.floor(target.y)) {
      best = k
      break
    }
    for (const [dx, dy] of steps) {
      const i = x + dx,
        j = y + dy,
        p = i + j * w
      if (i < 0 || j < 0 || i >= w || j >= h || prev[p] !== -1 || !mask[p]) continue
      if (dx && dy && (!mask[x + j * w] || !mask[i + y * w])) continue
      prev[p] = k
      queue[tail++] = p
    }
  }
  if (best < 0 || (!nearest && range > 0 && smallest > range)) return null
  const points = []
  for (let k = best; k !== start; k = prev[k]) points.push({ x: (k % w) + 0.5, y: Math.floor(k / w) + 0.5 })
  if (!range && clear(grid, target.x, target.y) && Math.floor(target.x) + Math.floor(target.y) * w === best) {
    if (points.length) points[0] = target
    else points.push(target)
  }
  if (
    !points.length &&
    best === start &&
    dist(from, { x: (best % w) + 0.5, y: Math.floor(best / w) + 0.5 }) > 0.04
  )
    points.push({ x: (best % w) + 0.5, y: Math.floor(best / w) + 0.5 })
  if (points.length && !straight(grid, from, points.at(-1)))
    points.push({ x: Math.floor(from.x) + 0.5, y: Math.floor(from.y) + 0.5 })
  // Collapse unobstructed segments. The final result is ordered from origin to target.
  const result = []
  let startAt = from
  while (points.length) {
    let i = 0
    while (i < points.length - 1 && !straight(grid, startAt, points[i])) i++
    startAt = points[i]
    result.push(startAt)
    points.length = i
  }
  return result
}

export function face(p, dx, dy) {
  if (Math.abs(dx) + Math.abs(dy) < 0.00001) return
  if (Math.abs(dx) > Math.abs(dy)) p.dir = dx < 0 ? 'left' : 'right'
  else p.dir = dy < 0 ? 'up' : 'down'
}
export function move(grid, p, dx, dy) {
  const ox = p.x,
    oy = p.y
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.1))
  for (let i = 0; i < n; i++) {
    if (clear(grid, p.x + dx / n, p.y)) p.x = clamp(p.x + dx / n, 0.15, grid.w - 0.15)
    if (clear(grid, p.x, p.y + dy / n)) p.y = clamp(p.y + dy / n, 0.15, grid.h - 0.15)
  }
  return Math.hypot(p.x - ox, p.y - oy)
}
export const aim = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
