import test from 'node:test'
import assert from 'node:assert/strict'
import { Board, SIZE } from '../src/board.js'

const make = (rows) => {
  const b = new Board(() => 0)
  rows.forEach((row, y) => row.forEach((level, x) => level && b.tiles.push({ id: b.nextId++, level, x, y })))
  return b
}
// The board as rows, without the tile that was just added
const rows = (b, skip) => Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (_, x) => {
  const t = b.at(x, y)
  return t && t.id !== skip?.id ? t.level : 0
}))
const O = [0, 0, 0, 0]

test('four equal tiles make two pairs, not one big tile', () => {
  const b = make([[1, 1, 1, 1], O, O, O])
  const r = b.move('left')
  assert.deepEqual(rows(b, r.spawned)[0], [2, 2, 0, 0])
  assert.equal(r.gained, 8)
  assert.equal(b.score, 8)
})
test('the pair nearest the wall merges first', () => {
  const b = make([[0, 1, 1, 1], O, O, O])
  assert.deepEqual(rows(b, b.move('right').spawned)[0], [0, 0, 1, 2])
})
test('a tile made this turn does not merge again', () => {
  const b = make([[2, 1, 1, 0], O, O, O])
  assert.deepEqual(rows(b, b.move('left').spawned)[0], [2, 2, 0, 0])
})
test('up and down work on columns', () => {
  const b = make([[1, 0, 0, 0], O, [1, 0, 0, 0], [3, 0, 0, 0]])
  assert.deepEqual(rows(b, b.move('down').spawned).map((r) => r[0]), [0, 0, 2, 3])
  const c = make([[1, 0, 0, 0], O, [1, 0, 0, 0], [3, 0, 0, 0]])
  assert.deepEqual(rows(c, c.move('up').spawned).map((r) => r[0]), [2, 3, 0, 0])
})
test('a move that changes nothing adds no tile', () => {
  const b = make([[1, 2, 0, 0], O, O, O])
  assert.equal(b.move('left'), null)
  assert.equal(b.tiles.length, 2)
})
test('knows when there is no move left', () => {
  const full = [[1, 2, 1, 2], [2, 1, 2, 1], [1, 2, 1, 2], [2, 1, 2, 1]]
  assert.equal(make(full).stuck(), true)
  full[3][3] = 2
  assert.equal(make(full).stuck(), false)
})
test('saving and loading keeps the game, and damaged saves are refused', () => {
  const b = make([[1, 2, 0, 0], O, O, [0, 0, 0, 5]])
  b.score = 40
  const c = new Board()
  assert.equal(c.load(JSON.parse(JSON.stringify(b.save()))), true)
  assert.deepEqual(rows(c), rows(b))
  assert.equal(c.score, 40)
  for (const bad of [null, {}, { score: 1, tiles: [] }, { score: 1, tiles: [{ level: 1, x: 9, y: 0 }] },
    { score: 1, tiles: [{ level: 1, x: 0, y: 0 }, { level: 1, x: 0, y: 0 }] }]) assert.equal(new Board().load(bad), false)
})
test('a thousand random games never lose or invent value', () => {
  for (let g = 0; g < 1000; g++) {
    const b = new Board(); b.start()
    for (let i = 0; i < 60 && !b.stuck(); i++) {
      const before = b.tiles.reduce((s, t) => s + 2 ** t.level, 0)
      const r = b.move(['left', 'right', 'up', 'down'][Math.floor(Math.random() * 4)])
      const after = b.tiles.reduce((s, t) => s + 2 ** t.level, 0)
      assert.equal(after, before + (r ? 2 ** r.spawned.level : 0))
      assert.equal(new Set(b.tiles.map((t) => t.x + ',' + t.y)).size, b.tiles.length)
    }
  }
})
