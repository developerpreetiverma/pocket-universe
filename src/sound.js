// A small thumb piano, made of sine waves. Bigger planets play higher notes.
const SCALE = [0, 2, 4, 7, 9]
const note = (step) => 261.63 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12)

let audio, out
export const sound = { on: true }

// Browsers only allow sound after a key press or a touch
export function wake() {
  if (!sound.on) return
  if (!audio) {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    audio = new Context()
    out = audio.createGain()
    out.gain.value = 0.5
    const echo = audio.createDelay(1), back = audio.createGain(), wet = audio.createGain(), soft = audio.createBiquadFilter()
    echo.delayTime.value = 0.27
    back.gain.value = 0.34
    wet.gain.value = 0.3
    soft.frequency.value = 1900
    out.connect(audio.destination)
    out.connect(echo).connect(soft).connect(wet).connect(audio.destination)
    soft.connect(back).connect(echo)
  }
  if (audio.state === 'suspended') audio.resume()
}

function pluck(frequency, loud, wait = 0, long = 1.3) {
  if (!sound.on || !audio) return
  const start = audio.currentTime + wait
  for (const [times, level, length] of [[1, 1, long], [2, 0.16, long * 0.5], [5.4, 0.1, 0.09]]) {
    const wave = audio.createOscillator(), gain = audio.createGain()
    wave.frequency.value = frequency * times
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(loud * level, start + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    wave.connect(gain).connect(out)
    wave.start(start)
    wave.stop(start + length + 0.02)
  }
}

export const playSlide = () => pluck(130.8, 0.1, 0, 0.16)
export const playMerge = (level, order = 0) => {
  pluck(note(level - 1), 0.34, order * 0.07)
  if (level > 5) pluck(note(level - 1) / 2, 0.2, order * 0.07, 2)
}
export const playGalaxy = () => [0, 2, 4, 5, 7, 9, 10].forEach((step, i) => pluck(note(step), 0.3, i * 0.13, 2.4))
export const playEnd = () => [7, 5, 3, 0].forEach((step, i) => pluck(note(step) / 2, 0.3, i * 0.2, 1.8))
