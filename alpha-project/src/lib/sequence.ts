import { FRAME_COUNT, frameUrl } from '../config'

/** One rendered frame of the cave and its depth map. */
export interface Frame {
  color: HTMLImageElement
  depth: HTMLImageElement
}

const FIRST_BATCH_END = 9 // frames 1–8 load together once frame 0 is in
const BATCH = 4
const BATCH_GAP_MS = 20

/**
 * Loads the 120 frames (image + depth map) in priority order: frame 0, then
 * 1–8, then four at a time. A failed frame is logged once and never retried.
 */
export class Sequence {
  private frames: Array<Frame | null> = new Array<Frame | null>(FRAME_COUNT).fill(null)
  private started = new Set<number>()
  private next = FIRST_BATCH_END
  private timer = 0
  private disposed = false

  /** Settles when frame 0 is in (true) or has failed (false). */
  readonly first: Promise<boolean>

  constructor() {
    this.first = this.load(0)
    void this.first.then(() => {
      if (this.disposed) return
      const first = []
      for (let index = 1; index < FIRST_BATCH_END; index++) first.push(this.load(index))
      void Promise.all(first).then(() => this.pump())
    })
  }

  /** Loads four frames, then the next four 20 ms later, to the end. */
  private pump() {
    if (this.disposed || this.next >= FRAME_COUNT) return
    const end = Math.min(this.next + BATCH, FRAME_COUNT)
    for (let index = this.next; index < end; index++) void this.load(index)
    this.next = end
    this.timer = window.setTimeout(() => this.pump(), BATCH_GAP_MS)
  }

  /** Loads a frame's two images together. Resolves false when either fails. */
  private load(index: number): Promise<boolean> {
    if (this.started.has(index)) return Promise.resolve(false)
    this.started.add(index)
    const urls = frameUrl(index)
    const image = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image()
        element.crossOrigin = 'anonymous'
        element.onload = () => resolve(element)
        element.onerror = () => reject(new Error(`Could not load ${src}`))
        element.src = src
      })
    return Promise.all([image(urls.color), image(urls.depth)]).then(
      ([color, depth]) => {
        if (!this.disposed) this.frames[index] = { color, depth }
        return true
      },
      (error: unknown) => {
        console.warn(error)
        return false
      },
    )
  }

  /** The frame the scroll asks for: loads it at once if needed and returns the nearest loaded one. */
  request(index: number): Frame | null {
    if (!this.started.has(index)) void this.load(index)
    return this.nearest(index)
  }

  /** Searches index, then index − 1, index + 1, index − 2, … */
  private nearest(index: number) {
    for (let step = 0; step < FRAME_COUNT; step++) {
      for (const at of step === 0 ? [index] : [index - step, index + step]) {
        const frame = at >= 0 && at < FRAME_COUNT ? this.frames[at] : null
        if (frame) return frame
      }
    }
    return null
  }

  dispose() {
    this.disposed = true
    window.clearTimeout(this.timer)
  }
}
