import './style.css'
import { Board, WIN_LEVEL, SIZE, value } from './board.js'
import { LEVELS, planet } from './planets.js'
import { Scene } from './scene.js'
import { sound, wake, playSlide, playMerge, playGalaxy, playEnd } from './sound.js'

const $ = (id) => document.getElementById(id)
const KEY = 'pocket-universe'
const UNDO_STEPS = 60

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {} } catch { return {} } }
const saved = read()
const number = (n) => (Number.isFinite(n) ? n : 0)
const state = { best: number(saved.best), found: number(saved.found), won: saved.won === true, ending: null }
sound.on = saved.sound !== false

const board = new Board()
const history = []
if (!board.load(saved.game)) board.start()

await Promise.allSettled([document.fonts.load('600 62px Figtree'), document.fonts.load('40px Gloock')])
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const scene = new Scene($('sky'), $('board'), calm.matches)
calm.addEventListener('change', () => { scene.calm = calm.matches })

const rows = scene.portraits().map((picture, i) => {
  const row = document.createElement('li'), image = new Image()
  row.className = i < state.found ? '' : 'hidden'
  image.src = picture
  image.alt = ''
  row.append(image, Object.assign(document.createElement('span'), { textContent: LEVELS[i].short }), Object.assign(document.createElement('b'), { textContent: value(i + 1) }))
  $('found').append(row)
  return row
})

function keep() {
  const all = { game: board.save(), best: state.best, found: state.found, won: state.won, sound: sound.on }
  try { localStorage.setItem(KEY, JSON.stringify(all)) } catch { /* private window: play without saving */ }
}

function refresh() {
  state.best = Math.max(state.best, board.score)
  const before = state.found
  state.found = Math.max(before, board.best())
  $('score').textContent = board.score.toLocaleString('en')
  $('best').textContent = state.best.toLocaleString('en')
  $('undo').disabled = !history.length
  rows.forEach((row, i) => {
    row.classList.toggle('hidden', i >= state.found)
    row.classList.toggle('fresh', before > 0 && i >= before && i < state.found)
    row.setAttribute('aria-label', i < state.found ? `${value(i + 1)}, ${LEVELS[i].name}` : `${value(i + 1)}, not made yet`)
  })
  $('cells').textContent = Array.from({ length: SIZE }, (_, y) => `Row ${y + 1}: ` +
    Array.from({ length: SIZE }, (_, x) => { const t = board.at(x, y); return t ? value(t.level) : 'empty' }).join(', ')).join('. ')
  keep()
}

function slide(direction) {
  if (state.ending) return
  const before = { ...board.save(), won: state.won }
  const result = board.move(direction)
  if (!result) return
  history.push(before)
  if (history.length > UNDO_STEPS) history.shift()
  playSlide()
  scene.play(result, direction, (merges) => {
    merges.forEach((made, i) => playMerge(made.level, i))
    const top = merges.reduce((a, b) => (b.level > a.level ? b : a))
    $('news').textContent = `Made ${planet(top.level).name}, ${value(top.level)}. Score ${board.score}.`
  })
  refresh()
  const galaxy = !state.won && result.merges.find((made) => made.level >= WIN_LEVEL)
  if (galaxy) {
    state.won = true
    keep()
    end('won', 0.35, galaxy)
  } else if (board.stuck()) end('lost', 0.7)
}

const ENDINGS = {
  won: { title: 'You made a galaxy', text: () => `It took ${board.score.toLocaleString('en')} points and one small pebble at a time.`, main: ['Keep going', close], other: ['New game', fresh] },
  lost: { title: 'No room left in the sky', text: () => `You reached ${planet(board.best()).name} with ${board.score.toLocaleString('en')} points.`, main: ['Undo last move', undo], other: ['Try again', fresh] },
}

function end(kind, wait, tile) {
  state.ending = kind
  scene.after(wait, () => {
    if (state.ending !== kind) return
    const { title, text, main, other } = ENDINGS[kind]
    if (kind === 'won') { scene.celebrate(tile); playGalaxy() } else { scene.dim(); playEnd() }
    $('ending-title').textContent = title
    $('ending-text').textContent = text()
    for (const [id, [label, action]] of [['ending-main', main], ['ending-other', other]]) {
      $(id).textContent = label
      $(id).onclick = action
      $(id).hidden = action === undo && !history.length
    }
    $('ending').className = kind
    $('ending').hidden = false
    $('ending').querySelector('button:not([hidden])').focus({ preventScroll: true })
  })
}

function close() {
  state.ending = null
  $('ending').hidden = true
  scene.calmDown()
  document.activeElement?.blur()
  if (board.stuck()) end('lost', 0.5)
}

function undo() {
  const before = history.pop()
  if (!before) return
  board.load(before)
  state.won = before.won
  close()
  scene.show(board.tiles)
  refresh()
}

function fresh() {
  history.push({ ...board.save(), won: state.won }) // so a new game can be undone too
  board.start()
  state.won = false
  close()
  scene.show(board.tiles)
  refresh()
}

function showSound() {
  $('sound').setAttribute('aria-pressed', sound.on)
  $('sound').querySelector('span').textContent = sound.on ? 'Sound on' : 'Sound off'
}
$('undo').onclick = undo
$('again').onclick = fresh
$('sound').onclick = () => {
  sound.on = !sound.on
  wake()
  playMerge(3)
  showSound()
  keep()
}

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' }
addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  wake()
  if (KEYS[event.code]) {
    event.preventDefault()
    slide(KEYS[event.code])
  } else if (event.code === 'KeyZ' && !event.repeat && state.ending !== 'won') undo()
})

let touch = null
addEventListener('pointerdown', (event) => {
  wake()
  touch = event.isPrimary && !event.target.closest('button') ? { x: event.clientX, y: event.clientY } : null
})
addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' && !scene.calm) scene.leanTo.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2)
  if (!touch || !event.isPrimary) return
  const dx = event.clientX - touch.x, dy = event.clientY - touch.y
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return
  touch = null
  slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
})
for (const name of ['pointerup', 'pointercancel']) addEventListener(name, () => { touch = null })

new ResizeObserver(() => scene.resize()).observe($('board'))
addEventListener('resize', () => scene.resize())
scene.resize()
scene.show(board.tiles)
showSound()
refresh()
if (board.stuck()) end('lost', 0.4)

let last = performance.now(), frames = 0, spent = 0
scene.renderer.setAnimationLoop((now) => {
  const step = Math.max(0, (now - last) / 1000)
  last = now
  scene.tick(Math.min(0.1, step))
  // Slow device: draw fewer pixels so the slides stay smooth
  if (!document.hasFocus() || step > 0.2 || scene.sharp <= 1) return
  spent += step
  if (++frames < 60) return
  if (spent / frames > 0.026) { scene.sharp -= 0.5; scene.resize() }
  frames = spent = 0
})
