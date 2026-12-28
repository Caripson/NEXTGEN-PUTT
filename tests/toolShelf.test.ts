import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ToolShelf } from '../src/storage/toolShelf'
import { catalogue, sections } from '../src/editor/palette'
import { en } from '../src/lang/en'

test('Pinned tools move to the front without hiding any part or duplicating the catalogue', () => {
  let data = ''
  const store = {
    getItem: () => data,
    setItem: (_: string, value: string) => {
      data = value
    },
  }
  const a = new ToolShelf(store)
  a.toggle('cave')
  a.toggle('shutters')
  a.toggle('bamboo')
  a.toggle('shutters')
  for (const tool of catalogue.slice(0, 12)) a.used(tool)
  a.used('cup')
  const b = new ToolShelf(store)
  const shelf = sections(en, 'all', '', b.pins)
  assert.equal(b.recent.length, 8)
  assert.equal(b.recent[0], 'cup')
  assert.deepEqual(shelf[0].tools, ['bamboo', 'cave'])
  assert.deepEqual(shelf.flatMap((b) => b.tools).sort(), [...catalogue].sort())
  assert.equal(sections(en, 'all', 'cave', b.pins).length, 1)
})

test('Untrusted shelf entries are ignored and a full device retains tools in memory', () => {
  let errors = 0
  const shelf = new ToolShelf(
    {
      getItem: () => '{"pins":["cave",null,"unknown","cave",1],"recent":3}',
      setItem() {
        throw Error()
      },
    },
    () => errors++,
  )
  assert.deepEqual(shelf.pins, ['cave'])
  assert.deepEqual(shelf.recent, [])
  shelf.used('palm')
  shelf.toggle('tee')
  assert.equal(errors, 2)
  assert.deepEqual(shelf.pins, ['tee', 'cave'])
  assert.deepEqual(shelf.recent, ['palm'])
})
