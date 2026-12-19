import test from 'node:test'
import assert from 'node:assert/strict'
import { letters, nextLetter, seedPrice, labor, perfectWidth } from '../src/friendship.js'
import { act, fresh, sleep } from '../src/model.js'
import { decode } from '../src/storage.js'

for (const [id, story] of Object.entries(letters))
  for (const [choice, path] of story.options.entries()) {
    test(id + ' • ' + path.label + ' • friendship, promised item, saved perk', () => {
      let s = fresh()
      const interact = () => act(s, { type: 'interact', id })
      const promise = () => act(s, { type: 'promise', id, choice })
      const fulfill = () => act(s, { type: 'fulfill', id })
      assert.equal(nextLetter(s, id), 'hello')
      assert(!promise().ok)
      interact()
      sleep(s)
      interact()
      assert.equal(nextLetter(s, id), 'choose')
      assert(promise().ok)
      assert(!promise().ok)
      assert.equal(nextLetter(s, id), 'chat')
      assert(!fulfill().ok)
      s = decode(JSON.stringify(s))
      for (let i = 0; i < 4; i++) {
        sleep(s)
        interact()
      }
      assert.equal(nextLetter(s, id), 'deliver')
      s.bag[path.item] = path.need - 1
      assert(!fulfill().ok)
      s.bag[path.item]++
      assert(fulfill().ok)
      assert(!s.bag[path.item])
      assert.equal(s.bonds[id], 8)
      assert.equal(nextLetter(s, id), 'done')
      assert(!fulfill().ok)
      assert.equal(s.totals.favors, 1)
      s = decode(JSON.stringify(s))
      assert.equal(s.favors[id].choice, choice)
      if (id === 'lina') {
        const gold = s.gold
        assert.equal(seedPrice(s, 'radish'), 6)
        assert(act(s, { type: 'buy', id: 'radish', n: 5 }).ok)
        assert.equal(s.gold, gold - 30)
      } else if (id === 'hai') assert.equal(perfectWidth(s), 0.148)
      else if (id === 'su') {
        assert.equal(labor(s, 'axe'), 3)
        act(s, { type: 'interact', id: 'lime-17-11' })
        act(s, { type: 'interact', id: 'rock-17-8' })
        assert.equal(s.energy, 95)
      } else if (id === 'mo') {
        act(s, { type: 'interact', id: 'berryBush-10-16' })
        assert.equal(s.bag.berry, 3)
      }
    })
  }
