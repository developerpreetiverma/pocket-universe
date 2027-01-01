// The rules of the game. No drawing in here, so it can be tested on its own.
// A tile is { id, level, x, y }. Level 1 is worth 2, level 2 is worth 4, level 11 is worth 2048.
export const SIZE = 4
export const WIN_LEVEL = 11
export const value = (level) => 2 ** level

const STEP = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }

export class Board {
  constructor(random = Math.random) {
    this.random = random
    this.nextId = 1
    this.tiles = []
    this.score = 0
  }

  start() {
    this.tiles = []
    this.score = 0
    return [this.spawn(), this.spawn()]
  }

  at(x, y) {
    return this.tiles.find((t) => t.x === x && t.y === y)
  }

  spawn() {
    const free = []
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (!this.at(x, y)) free.push([x, y])
    if (!free.length) return null
    const [x, y] = free[Math.floor(this.random() * free.length)]
    const tile = { id: this.nextId++, level: this.random() < 0.9 ? 1 : 2, x, y }
    this.tiles.push(tile)
    return tile
  }

  // Slides everything one way. Returns null when nothing can move that way.
  move(direction) {
    const [dx, dy] = STEP[direction]
    const slides = []
    const merges = []
    const kept = []
    let gained = 0
    for (let line = 0; line < SIZE; line++) {
      // Walk each line starting from the wall the tiles are pushed against
      const cells = Array.from({ length: SIZE }, (_, i) => {
        const along = dx + dy > 0 ? SIZE - 1 - i : i
        return dx ? [along, line] : [line, along]
      })
      let slot = 0
      let last = null
      for (const tile of cells.map(([x, y]) => this.at(x, y)).filter(Boolean)) {
        if (last && !last.from && last.level === tile.level) {
          const made = { id: this.nextId++, level: tile.level + 1, x: last.x, y: last.y, from: [last.id, tile.id] }
          slides.push({ id: tile.id, x: last.x, y: last.y, moved: true })
          kept[kept.indexOf(last)] = made
          merges.push(made)
          gained += value(made.level)
          last = made
          continue
        }
        const [x, y] = cells[slot++]
        slides.push({ id: tile.id, x, y, moved: x !== tile.x || y !== tile.y })
        last = { id: tile.id, level: tile.level, x, y }
        kept.push(last)
      }
    }
    if (!slides.some((s) => s.moved)) return null
    this.tiles = kept.map(({ id, level, x, y }) => ({ id, level, x, y }))
    this.score += gained
    return { slides, merges, gained, spawned: this.spawn() }
  }

  stuck() {
    if (this.tiles.length < SIZE * SIZE) return false
    return !this.tiles.some((t) =>
      [[1, 0], [0, 1]].some(([dx, dy]) => this.at(t.x + dx, t.y + dy)?.level === t.level))
  }

  best() {
    return Math.max(0, ...this.tiles.map((t) => t.level))
  }

  save() {
    return { score: this.score, tiles: this.tiles.map(({ level, x, y }) => ({ level, x, y })) }
  }

  // Returns false when the saved game is missing or damaged
  load(saved) {
    const ok = Number.isFinite(saved?.score) && Array.isArray(saved.tiles) && saved.tiles.length > 0 &&
      saved.tiles.every((t) => [t.x, t.y].every((n) => Number.isInteger(n) && n >= 0 && n < SIZE) &&
        Number.isInteger(t.level) && t.level > 0 && t.level < 18) &&
      new Set(saved.tiles.map((t) => t.y * SIZE + t.x)).size === saved.tiles.length
    if (!ok) return false
    this.score = saved.score
    this.tiles = saved.tiles.map((t) => ({ id: this.nextId++, level: t.level, x: t.x, y: t.y }))
    return true
  }
}
