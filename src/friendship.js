import { CROPS } from './data.js'

export const letters = {
  lina: {
    title: '留给晚归的人',
    token: 'basket',
    start: '每晚收摊时，总有人刚好从矿山回来。想在门边留一盏小灯和一份夜宵。你觉得，晚归的人最想吃什么？',
    options: [
      {
        label: '一片抹果酱的面包',
        item: 'jam',
        need: 1,
        finish: '第一晚，果酱罐空了，旁边多了一颗蓝晶石。现在路过的人总会放点东西。',
      },
      {
        label: '烤一篮热乎的红萝卜',
        item: 'radish',
        need: 3,
        finish: '有人在门口放了个小烤炉。天冷的时候，卖菜的、摆渡的都围在火边，连回家都忘了。',
      },
    ],
    perk: '杂货铺的种子永久八折。',
  },
  hai: {
    title: '船头的小乘客',
    token: 'duckling',
    start: '有只小鸭每天都来搭船，到了对岸又不肯下去。我猜，它是在找什么。今天要试试带点什么上船？',
    options: [
      {
        label: '给它带一把麦粒',
        item: 'wheat',
        need: 2,
        finish: '它把麦子一路啄到了湖心，后面竟跟了一串更小的鸭子。你猜得对，它是来找晚饭的。',
      },
      {
        label: '编一只向日葵花环',
        item: 'sunflower',
        need: 1,
        finish: '它领着花环往芦苇荡游，最后把花环套在一截木桩上。木桩后面藏着一窝小鸭。',
      },
    ],
    perk: '阿渡教的提竿技巧让完美区间扩大一倍。',
  },
  su: {
    title: '一件安静的礼物',
    token: 'lamp',
    start: '柏叔的眼睛大不如从前了，可他还在用那盏漏油的灯看书。我想送件礼物，先别告诉他。',
    options: [
      {
        label: '镶一颗会发光的晶石',
        item: 'gem',
        need: 1,
        finish: '我把晶石磨成了小夜灯。他看到半夜才肯睡。礼物的事成了，说服他早点睡又是另一回事。',
      },
      {
        label: '打一个稳当的新灯座',
        item: 'ore',
        need: 3,
        finish: '灯座做成了橡树的模样。柏叔把最厚的树木图鉴摊在灯下，说今年又能多认几种树了。',
      },
    ],
    perk: '阿桐磨利了斧头和镐子，每次使用少消耗 1 点体力。',
  },
  mo: {
    title: '谁来替种子搬家',
    token: 'bluebird',
    start: '去年我在果园外头捡到一颗苹果籽，今年旁边又多了几株树莓。我想在树下留点吃的，看看这位小园丁是谁。',
    options: [
      {
        label: '摆几颗红苹果',
        item: 'apple',
        need: 3,
        finish: '我在树下找到了蓝色的羽毛。你看，连小鸟也有自己的果园。',
      },
      {
        label: '留一小碗鲜树莓',
        item: 'berry',
        need: 4,
        finish: '等我取回碗的时候，栗团正把最后一颗树莓塞进口袋。它坚持说这是替来年的春天保管。',
      },
    ],
    perk: '柏叔教你辨认成熟果实，采苹果和树莓时多收 1 份。',
  },
}
export function nextLetter(s, id) {
  const progress = s.favors[id]
  if (progress?.done) return 'done'
  if ((s.bonds[id] || 0) < 2) return 'hello'
  if (!progress) return 'choose'
  if (s.bonds[id] < 6) return 'chat'
  return 'deliver'
}
export const seedPrice = (s, id) => (s.favors.lina?.done ? Math.round(CROPS[id].cost * 0.8) : CROPS[id].cost)
export const labor = (s, type) => (type === 'axe' ? 4 : 3) - (s.favors.su?.done ? 1 : 0)
export const perfectWidth = s => (s.favors.hai?.done ? 0.148 : 0.074)
