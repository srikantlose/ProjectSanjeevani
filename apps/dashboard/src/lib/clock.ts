// The dashboard's notion of "now". Live, it is real time. The replay demo can
// run faster than real time, so everything that measures elapsed time (the
// golden-hour dial, ETAs, the IST clock) reads this instead of Date.now().

let speed = 1
let anchorReal = Date.now()
let anchorVirtual = anchorReal
const listeners = new Set<() => void>()

export const clock = {
  now(): number {
    return anchorVirtual + (Date.now() - anchorReal) * speed
  },

  speed(): number {
    return speed
  },

  // How often a ticking display should refresh: faster while time is sped up,
  // so a 10x replay doesn't jump ten seconds per tick.
  tickMs(): number {
    return speed > 1 ? 250 : 1000
  },

  setSpeed(next: number) {
    anchorVirtual = clock.now()
    anchorReal = Date.now()
    speed = next
    listeners.forEach((fn) => fn())
  },

  subscribe(fn: () => void): () => void {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}
