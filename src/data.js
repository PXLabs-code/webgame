// Content and economy. Prices and rewards use whole coins.
import { FLOWERS, gardenHint } from './flowers.js'
export const TITLE = '栗风农场'
export const OUTFITS = { '': '晴日草帽', poppy: '雏菊花裙', fern: '青芽工装' }
export const nameOK = value => typeof value === 'string' && /^[\p{L}\p{N}·]{1,6}$/u.test(value)
export const DAY_START = 7 * 60,
  DAY_END = 23 * 60,
  SEASON_DAYS = 14
export const SEASONS = ['春', '夏', '秋', '冬']
export const WEATHER = { sun: '晴天', rain: '小雨', snow: '小雪', cloud: '多云' }
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
export const cell = (x, y) => Math.floor(x) + ',' + Math.floor(y)
export const pos = key => {
  const [x, y] = key.split(',').map(Number)
  return { x: x + 0.5, y: y + 0.5 }
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const pad = n => ('0' + n).slice(-2)
export const timeText = t => pad(Math.floor(t / 60)) + ':' + pad(Math.floor((t % 60) / 10) * 10)
export const seasonOf = day => Math.floor((day - 1) / SEASON_DAYS) % 4
export const dayOf = day => ((day - 1) % SEASON_DAYS) + 1
export const dateText = d => SEASONS[seasonOf(d)] + ' ' + dayOf(d) + ' 日'
export const yearOf = d => Math.floor((d - 1) / (SEASON_DAYS * 4)) + 1
export const week = d => '周' + '一二三四五六日'[(d - 1) % 7]
export const weather = day => {
  const v = day % 14
  if ([3, 8, 12].includes(v)) return seasonOf(day) === 3 ? 'snow' : 'rain'
  return [5, 10].includes(v) ? 'cloud' : 'sun'
}
export const wetDay = d => ['rain', 'snow'].includes(weather(d))
export function seeded(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}
export function hash(x, y, k = 0) {
  let n = Math.imul(x, 932041) + Math.imul(y, 146957) + Math.imul(k, 24901789)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export const CROPS = {
  radish: { name: '红萝卜', days: 2, cost: 8, value: 24, food: 8, season: 0 },
  carrot: { name: '胡萝卜', days: 3, cost: 12, value: 42, food: 12, season: 3 },
  cabbage: { name: '甘蓝', days: 3, cost: 16, value: 52, food: 14, season: 3 },
  tomato: { name: '番茄', days: 4, cost: 32, value: 40, food: 10, season: 1, regrow: 2 },
  pumpkin: { name: '南瓜', days: 5, cost: 34, value: 119, food: 22, season: 2 },
  corn: { name: '甜玉米', days: 4, cost: 30, value: 46, food: 14, season: 1, regrow: 2 },
  strawberry: { name: '草莓', days: 4, cost: 36, value: 38, food: 10, season: 0, regrow: 2 },
  wheat: { name: '小麦', days: 2, cost: 6, value: 20, food: 0, season: 2 },
  sunflower: { name: '向日葵', days: 5, cost: 28, value: 104, food: 0, season: 1 },
}
export const CROP_IDS = Object.keys(CROPS)
export const FISH = ['carp', 'koi', 'perch', 'goldfish']
export const ITEMS = {
  ...CROPS,
  ...Object.fromEntries(Object.entries(FLOWERS).map(([k, v]) => [k, { ...v, hint: gardenHint(k) }])),
  apple: { name: '苹果', value: 18, food: 12, hint: '在果树上采摘，隔天会结出新果。' },
  berry: { name: '树莓', value: 12, food: 8, hint: '树莓丛里采来的野果，也能熬果酱。' },
  egg: { name: '鸡蛋', value: 28, food: 8, hint: '轻抚母鸡，每只每天收获一次。' },
  milk: { name: '鲜牛奶', value: 42, food: 18, hint: '去西牧场照料奶牛。' },
  wood: { name: '木材', value: 4, hint: '用斧头在林地砍树。可用于修缮和制作。' },
  stone: { name: '石料', value: 5, hint: '用镐子敲碎灰色岩石。' },
  ore: { name: '蓝晶矿', value: 25, hint: '从北山矿洞的矿脉里采集。' },
  gem: { name: '紫水晶', value: 110, hint: '敲开矿洞深处闪紫光的晶簇。' },
  carp: { name: '蓝鳞鲫', value: 35, hint: '白天常见，喜欢溪流。' },
  koi: { name: '绯锦鲤', value: 68, hint: '爱在夜晚或雨雪天出没。' },
  perch: { name: '月翅鲈', value: 55, hint: '常见于南面的湖湾。' },
  goldfish: { name: '金尾鱼', value: 128, hint: '罕见，完美收竿时更容易遇见。' },
  jam: { name: '树莓果酱', value: 72, food: 30, hint: '用两把树莓在家里熬制。' },
  bread: { name: '麦香面包', value: 92, food: 45, hint: '用小麦和鸡蛋烤制。' },
  cheese: { name: '牧场奶酪', value: 125, food: 50, hint: '用两瓶牛奶制作。' },
  soup: { name: '田园浓汤', value: 135, food: 60, hint: '用红萝卜、胡萝卜和牛奶烹制。' },
  honey: { name: '百花蜜', value: 68, food: 26, hint: '搭好蜂箱后，每隔两天可收蜜。', icon: 'hive' },
}
export const COOK = {
  jam: { berry: 2 },
  bread: { wheat: 2, egg: 1 },
  cheese: { milk: 2 },
  soup: { radish: 1, carrot: 1, milk: 1 },
}
export const PROJECTS = {
  sprinkler: {
    name: '洒水器',
    recipe: { wood: 3, stone: 3, ore: 1 },
    cost: 35,
    desc: '每天早上浇灌周围 8 格。安放后可搬动。',
  },
  hive: {
    name: '蜂箱',
    recipe: { wood: 8, sunflower: 1 },
    cost: 60,
    desc: '两天酿出一罐百花蜜，收蜜后可搬动。',
  },
  lamp: {
    name: '路灯',
    recipe: { wood: 2, stone: 1 },
    cost: 12,
    desc: '夜里自动点亮的木灯，照亮回家的小路。',
  },
  pot: { name: '花盆', recipe: { stone: 2 }, cost: 8, desc: '把粉色天竺葵摆在你喜欢的地方。' },
  can: {
    name: '宽口水壶',
    recipe: { ore: 3, stone: 4 },
    cost: 160,
    desc: '升级后一次浇灌 3 × 3 格农田。',
    upgrade: true,
  },
  bag: {
    name: '登山背包',
    recipe: { wood: 6, ore: 2 },
    cost: 120,
    desc: '轻便背带，永久提高 30 点体力上限。',
    upgrade: true,
  },
  rod: {
    name: '碧溪鱼竿',
    recipe: { wood: 4, ore: 3 },
    cost: 150,
    desc: '提竿时的命中区间扩大一半。',
    upgrade: true,
  },
}
export const TOOLS = [
  ['hoe', '锄头', '开垦草地，点田地可打理'],
  ['can', '水壶', '给新播的种子与幼苗浇水'],
  ['seeds', '种子', '种在空田里，再按 3 换种'],
  ['axe', '斧头', '在林地砍树，收集木材'],
  ['pick', '镐子', '从岩石与晶簇中采矿'],
  ['rod', '鱼竿', '在河面点一下，等鱼上钩'],
  ['apple', '点心', '点击自己或再按 7 恢复体力'],
]
export const NAMES = {
  home: '我的小屋',
  coop: '鸡舍',
  barn: '牛棚',
  shop: '芽芽杂货铺',
  mill: '溪畔磨坊',
  smith: '桐火工坊',
  mine: '北山矿洞',
  bell: '风铃架',
  well: '水井',
  mail: '信箱',
  crate: '出货箱',
  sign: '路牌',
  board: '布告栏',
  bed: '小床',
  hearth: '壁炉',
  stove: '厨房',
  shelf: '书架',
  table: '餐桌',
  chest: '收藏箱',
  clock: '座钟',
  exit: '出门',
  oak: '橡树',
  pine: '松树',
  fir: '冷杉',
  lime: '椴树',
  appleTree: '苹果树',
  berryBush: '树莓丛',
  rock: '岩石',
  vein: '蓝晶矿脉',
  crystal: '紫晶簇',
  hen: '母鸡',
  cow: '奶牛',
  cat: '橘猫',
  hedgehog: '栗团',
  cart: '花车',
  scarecrow: '稻草人',
  blossom: '花树',
  trail: '山道',
  vault: '矿工的木箱',
}
export const GUESTS = {
  lina: {
    name: '小穗',
    role: '杂货铺老板',
    loves: ['strawberry', 'jam', 'sunflower'],
    gift: 'strawberry',
    lines: [
      '我在货架上给你留了草莓种。摘了果子，记得把根留下。',
      '我的辫子总被小鸡当成麦穗。别笑，有次它追了我半条街。',
      '箱子里放不下的番茄，拿去做成晚饭吧。钱可没办法填饱肚子。',
    ],
    friend: '今早我把货架的第一层腾给了你。大家都想尝尝你种的菜。',
  },
  hai: {
    name: '阿渡',
    role: '摆渡人',
    loves: ['carp', 'koi', 'perch', 'goldfish'],
    gift: 'corn',
    lines: [
      '木桥下的鱼聪明得很。浮标沉下去后，等指针进绿条再提竿。',
      '下雨时，鱼会游到水面听雨。我也是。',
      '沿着河往南走，月翅鲈喜欢在那片宽水湾歇脚。',
    ],
    friend: '等村口的铃响了，我们带上一壶热汤，坐船去找那条金尾鱼。',
  },
  su: {
    name: '阿桐',
    role: '铁匠',
    loves: ['ore', 'gem', 'cheese'],
    gift: 'pumpkin',
    lines: [
      '我挑过的矿石，一敲就知道脾气。山洞在你家北边。',
      '洒水器放在田中间，明天清早，你就能多睡一会儿。',
      '做一盏路灯带回去吧。村子里每多一盏灯，回家的路就短一些。',
    ],
    friend: '新铃铛的内侧我留了个小小的栗子印记。你知道是为谁刻的。',
  },
  mo: {
    name: '柏叔',
    role: '植物学家',
    loves: ['sunflower', 'honey', 'apple', 'soup'],
    gift: 'sunflower',
    lines: [
      '一朵向日葵，一只蜂箱。剩下的事，交给春风。',
      '我小时候，隔着半片林子就能听见磨坊的水声。',
      '地里没浇水的苗会歇一天。别担心，给它补一壶水，又会长起来。',
    ],
    friend: '小树都长成了林子。要不在树下摆张长桌，叫大家一起来吃晚饭？',
  },
}
export const NPC_IDS = Object.keys(GUESTS)
export const FRIEND_MAX = 10
export const TASKS = [
  {
    title: '第一篮收获',
    short: '采收红萝卜',
    icon: 'radish',
    stat: 'radishes',
    goal: 3,
    coins: 40,
    note: '欢迎来到栗风溪！你外婆离开前种下的红萝卜已经熟了。摘三颗吧，我来帮你数。',
    tip: '点击小屋下方田里圆圆的红萝卜，或走近后按 E。',
  },
  {
    title: '寄往集市',
    short: '卖出农产',
    icon: 'crate',
    stat: 'sold',
    goal: 3,
    coins: 50,
    note: '每天都有顺流的小船来收货。只要把收成放进带金币牌子的木箱，货款马上就能到手。',
    tip: '小屋左侧有出货箱，东边杂货铺也能出售物品。',
  },
  {
    title: '给泥土的信',
    short: '播下种子',
    icon: 'seeds',
    stat: 'planted',
    goal: 4,
    coins: 45,
    note: '把种子埋进刚翻过的田里。就是这些小小的东西，撑起了整个春天。',
    tip: '选 3 号种子袋点空田。用锄头点农场草地也能开田。',
  },
  {
    title: '雨前的清晨',
    short: '浇灌田地',
    icon: 'can',
    stat: 'watered',
    goal: 4,
    coins: 50,
    note: '一壶清水，一场好觉，明天你就能看见新芽了。',
    tip: '选水壶浇田，雨雪天也会浇透。点击小屋进门，在床边睡觉。',
  },
  {
    title: '有鱼来信',
    short: '钓到一条鱼',
    icon: 'carp',
    stat: 'fish',
    goal: 1,
    coins: 65,
    note: '溪流从北边的山上出发，带来了一群爱追光的小鱼。',
    tip: '点东边的河面。等指针进入绿色区间再收竿。',
  },
  {
    title: '跨过木桥',
    short: '认识村民',
    icon: 'lina',
    stat: 'met',
    goal: 3,
    coins: 80,
    note: '河对岸的老朋友都在等你。好久没听到磨坊转起来的声音了，去问问大家吧。',
    tip: '打开地图就能找到四位村民。和三位不同的村民打招呼。',
  },
  {
    title: '山里的星星',
    short: '采集蓝晶矿',
    icon: 'ore',
    stat: 'mined',
    goal: 3,
    coins: 100,
    note: '水车的轴心早就锈了。阿桐说，北山的蓝矿石熔炼后，能打出最好的新轴。',
    tip: '去北山矿洞找闪着蓝光的石头。记得带点食物。',
  },
  {
    title: '让水车再转起来',
    short: '修好磨坊',
    icon: 'mill',
    stat: 'mill',
    goal: 1,
    coins: 150,
    note: '小穗把丢失的图纸找回来了。现在只差你带上修缮用的材料，去溪畔磨坊找她。',
    tip: '磨坊需要 10 木材、6 石料、3 蓝晶矿和 120 金币。',
  },
  {
    title: '风铃回响',
    short: '修复风铃',
    icon: 'bell',
    stat: 'bell',
    goal: 1,
    coins: 250,
    note: '水车转了，钟绳却还是静悄悄的。用一朵向日葵装点铃架，再把紫水晶安进铃心吧。',
    tip: '到镇上风铃架，交付 1 紫水晶、1 向日葵、3 木材。修好磨坊后即可完成。',
  },
]
export const FIXES = {
  glass: { recipe: { wood: 14, stone: 8, ore: 4, gem: 1 }, cost: 600 },
  mill: { recipe: { wood: 10, stone: 6, ore: 3 }, cost: 120 },
  bell: { recipe: { gem: 1, sunflower: 1, wood: 3 }, cost: 0 },
}
const orders = [
  ['lina', '春日沙拉', 'radish', 2, 90],
  ['mo', '森林早餐', 'egg', 2, 112],
  ['su', '新的木柄', 'wood', 5, 75],
  ['hai', '船上的点心', 'apple', 2, 90],
  ['lina', '甜味试验', 'jam', 1, 145],
  ['mo', '透明的花瓶', 'ore', 2, 112],
  ['su', '小鸡的晚餐', 'wheat', 3, 130],
  ['hai', '夜钓的干粮', 'bread', 1, 180],
  ['mo', '给花圃的礼物', 'stone', 5, 80],
  ['lina', '红色的餐桌', 'tomato', 2, 160],
  ['hai', '白帆出航', 'milk', 2, 155],
  ['su', '野莓汽水', 'berry', 3, 95],
  ['mo', '满园金黄', 'sunflower', 1, 194],
  ['lina', '来吃浓汤吧', 'soup', 1, 246],
]
export function order(day) {
  const [who, title, item, n, coins] = orders[(day - 1) % orders.length]
  return { who, title, item, n, coins }
}
export const ACHIEVEMENTS = [
  ['萌芽', '收获自己播下的第一株作物', 'homegrown', 1, 'seeds'],
  ['茶点时间', '累计烹饪 5 份料理', 'cooked', 5, 'bread'],
  ['调皮的橘猫', '在 5 个不同日子抚摸橘猫', 'pets', 5, 'cat0'],
  ['清晨牧歌', '收集 20 份鸡蛋和牛奶', 'animal', 20, 'cow0'],
  ['金光入网', '钓上一条金尾鱼', 'goldfish', 1, 'goldfish'],
  ['四时丰收', '收获全部 9 种作物', 'species', 9, 'pumpkin'],
  ['熟练匠人', '制作 5 件物品或升级工具', 'built', 5, 'smith'],
  ['往来的心意', '完成 7 份委托', 'orders', 7, 'scroll'],
  ['有朋自远方来', '和四位村民都成为挚友', 'friends', 4, 'hedgehog'],
  ['风铃回响', '修复磨坊和风铃架', 'bell', 1, 'bell'],
  ['满船星光', '在灯船集会上获得一次金穗奖', 'wins', 1, 'cup'],
  ['溪边的约定', '替四位朋友完成心愿', 'favors', 4, 'mail'],
  ['七色花房', '收集花房里的七种颜色', 'colors', 7, 'prism'],
]
export const SNACKS = [
  'apple',
  'berry',
  'milk',
  'egg',
  'radish',
  'carrot',
  'cabbage',
  'tomato',
  'corn',
  'strawberry',
  'pumpkin',
  'honey',
  'jam',
  'bread',
  'cheese',
  'soup',
]
export function price(id, day) {
  return Math.round(
    ITEMS[id].value *
      (CROPS[id]?.season === seasonOf(day) ? 1.25 : 1) *
      (dayOf(day) === SEASON_DAYS ? 1.25 : 1),
  )
}
